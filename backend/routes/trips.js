const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

const router = express.Router();
const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

// GET /api/trip/search-city — City autocomplete proxy
router.get('/search-city', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json({ results: [] });
    const response = await axios.get(`${AI_URL}/search_city?q=${encodeURIComponent(q)}`);
    res.json(response.data);
  } catch (err) {
    res.json({ results: [] });
  }
});

// POST /api/trip/generate — Generate a trip using AI (Streaming version)
router.post('/generate', authMiddleware, async (req, res) => {
  const { 
    destination, budget, days, interests, travelers, source, 
    departure_date, return_date, theme, preferences, selected_places 
  } = req.body;

  if (!destination || !days) {
    return res.status(400).json({ error: 'Destination and days are required.' });
  }

  // Set headers for streaming
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Transfer-Encoding', 'chunked');

  let aiInterests = [...(interests || [])];
  if (selected_places && selected_places.length > 0) {
    aiInterests.push(`Must include these exact attractions: ${selected_places.map(p => p.name).join(', ')}`);
  }

  try {
    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/generate_itinerary`, {
      destination, days, budget: budget || 1000,
      interests: aiInterests, travelers: travelers || 1,
      theme, preferences, departure_date, selected_places
    }, { responseType: 'stream', timeout: 300000 });

    let fullOutput = "";
    let buffer = "";
    
    let streamError = null;
    
    aiResponse.data.on('data', (chunk) => {
      const text = chunk.toString();
      fullOutput += text;
      buffer += text;

      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep the last incomplete line in the buffer

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.log) {
            res.write(JSON.stringify({ log: parsed.log }) + "\n");
          }
          if (parsed.error) {
            streamError = parsed.error;
          }
        } catch (e) {
          // If we can't parse it, it might be the start of a large result block
        }
      }
    });

    aiResponse.data.on('end', async () => {
      // Process anything remaining in the buffer
      if (buffer.trim()) {
        try {
           const parsed = JSON.parse(buffer);
           if (parsed.log) res.write(JSON.stringify({ log: parsed.log }) + "\n");
        } catch (e) {}
      }
      try {
        // Find the final result in the accumulated stream
        // Since it's NDJSON, we split by lines
        const allLines = fullOutput.split('\n').filter(l => l.trim());
        let aiItinerary = null;

        for (const line of allLines) {
          try {
            const data = JSON.parse(line);
            if (data.result) {
              aiItinerary = data.result;
              break;
            }
          } catch (e) {}
        }

        if (!aiItinerary) {
          throw new Error(streamError || "AI service did not return a valid result.");
        }

        // --- Process and Save Result ---
        const startDate = departure_date || new Date().toISOString().split('T')[0];
        const endDate = return_date || new Date(new Date(startDate).getTime() + days * 86400000).toISOString().split('T')[0];
        const finalCost = budget || (aiItinerary.budget_suggestion ? aiItinerary.budget_suggestion.total : 0);

        // Fetch hero image
        let cityImages = [];
        try {
          const cleanDest = destination.split(',')[0].trim();
          const imgRes = await axios.get(`${process.env.AI_SERVICE_URL}/city-image?city=${encodeURIComponent(cleanDest)}`, { timeout: 15000 });
          cityImages = imgRes.data.images || [];
        } catch (e) {
          console.warn("City image fetch failed:", e.message);
        }

        // Save to DB
        const [tripResult] = await pool.query(
          'INSERT INTO trips (user_id, destination, source_city, start_date, end_date, actual_cost, vibe, itinerary_json, cover_image, lat, lon) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [req.user.user_id, destination, source || null, startDate, endDate, finalCost, theme || 'general', JSON.stringify(aiItinerary), JSON.stringify(cityImages), aiItinerary.lat || null, aiItinerary.lon || null]
        );



        const tripId = tripResult.insertId;

        // Save selected places
        if (selected_places && Array.isArray(selected_places)) {
          for (const place of selected_places) {
            try {
              await pool.query('INSERT INTO trip_selected_places (trip_id, place_name, category, lat, lon) VALUES (?, ?, ?, ?, ?)',
                [tripId, place.name, place.category || '', place.lat || 0, place.lon || 0]);
            } catch (e) {}
          }
        }

        // Save itinerary table rows
        if (aiItinerary.itinerary) {
          for (const day of aiItinerary.itinerary) {
            for (const act of day.activities) {
              await pool.query('INSERT INTO itinerary (trip_id, day_number, activity, location, cost, time, notes, completed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [tripId, day.day, act.name, act.location || destination, act.cost || 0, act.time || '09:00', act.notes, 0]);
            }
          }
        }

        // Send final success message with trip_id
        res.write(JSON.stringify({ trip_id: tripId, status: 'complete' }) + "\n");
        res.end();

      } catch (err) {
        console.error("End stream error:", err);
        res.write(JSON.stringify({ error: err.message }) + "\n");
        res.end();
      }
    });

  } catch (err) {
    console.error('Trip generation startup error:', err);
    res.write(JSON.stringify({ error: 'Failed to start AI generation.' }) + "\n");
    res.end();
  }
});

// GET /api/trip/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    // Check if user owns the trip OR is part of the trip's group
    const [trips] = await pool.query(
      `SELECT t.*,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id AND completed = 1), 0)
        ) as actual_spent,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = t.trip_id), 0)
        ) as actual_cost,
        (
          SELECT 
            CASE 
              WHEN COUNT(*) = 0 THEN 0 
              ELSE ROUND(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 0)
            END
          FROM itinerary 
          WHERE trip_id = t.trip_id
        ) as progress_percent,
        (SELECT COUNT(*) FROM reviews WHERE trip_id = t.trip_id AND user_id = ?) as has_reviewed
       FROM trips t
       LEFT JOIN trip_groups tg ON t.trip_id = tg.trip_id
       LEFT JOIN group_members gm ON tg.group_id = gm.group_id AND gm.user_id = ?
       WHERE t.trip_id = ? AND (t.user_id = ? OR gm.user_id IS NOT NULL)`, [req.user.user_id, req.user.user_id, req.params.id, req.user.user_id]
    );

    if (trips.length === 0) {
      return res.status(404).json({ error: 'Trip not found or access denied.' });
    }
    const trip = trips[0];

    // Compute UI-accurate progress_percent from itinerary_json
    try {
      if (trip.itinerary_json) {
        const ij = typeof trip.itinerary_json === 'string' ? JSON.parse(trip.itinerary_json) : trip.itinerary_json;
        if (ij?.itinerary) {
          let tot = 0, comp = 0;
          ij.itinerary.forEach(d => {
            if (d.activities) d.activities.forEach(a => { 
              // Skip passive slots like rest or meals in progress calculation
              const cat = (a.category || '').toLowerCase();
              if (cat === 'rest' || cat === 'meal' || cat === 'break') return;
              tot++; 
              if (a.completed) comp++; 
            });
          });
          trip.progress_percent = tot > 0 ? Math.round((comp / tot) * 100) : 0;
        }
      }
    } catch(e) {}
    
    // Use the stored JSON if it exists, otherwise fall back to the old itinerary table (for legacy support)
    let itineraryFull = null;
    if (trip.itinerary_json) {
      itineraryFull = typeof trip.itinerary_json === 'string' ? JSON.parse(trip.itinerary_json) : trip.itinerary_json;
    } else {
      // Fallback for older trips that don't have itinerary_json
      const [legacyItinerary] = await pool.query('SELECT * FROM itinerary WHERE trip_id = ? ORDER BY day_number, time', [
        req.params.id,
      ]);
      // Reconstruct a basic itinerary structure from legacy data
      const daysMap = new Map();
      for (const activity of legacyItinerary) {
        if (!daysMap.has(activity.day_number)) {
          daysMap.set(activity.day_number, { day: activity.day_number, activities: [] });
        }
        daysMap.get(activity.day_number).activities.push({
          name: activity.activity,
          location: activity.location,
          cost: activity.cost,
          time: activity.time
        });
      }
      itineraryFull = {
        destination: trip.destination,
        total_days: daysMap.size,
        estimated_budget: trip.budget,
        itinerary: Array.from(daysMap.values()).sort((a, b) => a.day - b.day)
      };
    }

    // Still fetch from other tables if needed, but prioritize JSON
    const [bookings] = await pool.query('SELECT * FROM bookings WHERE trip_id = ?', [req.params.id]);
    const [expenses] = await pool.query('SELECT * FROM expenses WHERE trip_id = ?', [req.params.id]);
    const [selectedPlaces] = await pool.query('SELECT * FROM trip_selected_places WHERE trip_id = ?', [req.params.id]);
    const [proPlans] = await pool.query('SELECT day_number, professional_text FROM professional_day_plans WHERE trip_id = ?', [req.params.id]);

    res.json({
      trip,
      bookings,
      expenses,
      selected_places: selectedPlaces,
      itinerary_full: itineraryFull,
      professional_plans: proPlans
    });

  } catch (err) {
    console.error('Trip fetch error:', err);
    res.status(500).json({ error: 'Server error fetching trip.' });
  }
});

// PUT /api/trip/:id/update-itinerary — Update stored JSON & sync per-row table
router.put('/:id/update-itinerary', authMiddleware, async (req, res) => {
  try {
    const { itinerary_json, budget } = req.body;
    if (!itinerary_json) {
      return res.status(400).json({ error: 'Itinerary JSON is required.' });
    }
    
    // 1. Update main trips JSON BLOB (Budget is handled automatically by triggers after step 2)
    await pool.query('UPDATE trips SET itinerary_json = ? WHERE trip_id = ? AND user_id = ?', [
      JSON.stringify(itinerary_json),
      req.params.id,
      req.user.user_id
    ]);

    // 2. Sync per-row itinerary table for detailed tracking (Legacy support)
    if (itinerary_json && itinerary_json.itinerary) {
      // Delete existing rows first to handle renames and new activities correctly
      await pool.query('DELETE FROM itinerary WHERE trip_id = ?', [req.params.id]);
      
      for (const day of itinerary_json.itinerary) {
        if (!day.activities) continue;
        for (const act of day.activities) {
          await pool.query(
            `INSERT INTO itinerary (trip_id, day_number, activity, location, cost, time, notes, completed) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              req.params.id,
              day.day,
              act.name,
              act.location || '',
              act.cost || 0,
              act.time || '09:00',
              act.notes || null,
              act.completed ? 1 : 0
            ]
          );
        }
      }
    }

    // 3. RECALCULATE ACTUAL_COST (The trip target total) based on ALL components
    await pool.query(
      `UPDATE trips SET actual_cost = (
        COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = ?), 0)
      ) WHERE trip_id = ?`,
      [req.params.id, req.params.id, req.params.id, req.params.id, req.params.id]
    );


    // 4. Return updated trip stats for frontend sync
    const [updatedTrips] = await pool.query(
      `SELECT t.*,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id AND completed = 1), 0)
        ) as actual_spent,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = t.trip_id), 0)
        ) as actual_cost,
        (
          SELECT 
            CASE 
              WHEN COUNT(*) = 0 THEN 0 
              ELSE ROUND(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 0)
            END
          FROM itinerary 
          WHERE trip_id = t.trip_id
        ) as progress_percent
       FROM trips t WHERE t.trip_id = ?`, [req.params.id]
    );

    const tripResult = updatedTrips[0];
    
    // Override progress percent with json truth
    try {
      if (tripResult.itinerary_json) {
        const ij = typeof tripResult.itinerary_json === 'string' ? JSON.parse(tripResult.itinerary_json) : tripResult.itinerary_json;
        if (ij?.itinerary) {
          let tot = 0, comp = 0;
          ij.itinerary.forEach(d => {
            if (d.activities) d.activities.forEach(a => { 
              const cat = (a.category || '').toLowerCase();
              if (cat === 'rest' || cat === 'meal' || cat === 'break') return;
              tot++; 
              if (a.completed) comp++; 
            });
          });
          tripResult.progress_percent = tot > 0 ? Math.round((comp / tot) * 100) : 0;
        }
      }
    } catch(e) {}

    res.json({ message: 'Itinerary updated successfully.', trip: tripResult });

  } catch (err) {
    console.error('Update itinerary error:', err);
    res.status(500).json({ error: 'Failed to update itinerary.' });
  }
});

// GET /api/trip/user/all — Get all trips for the user
router.get('/user/all', authMiddleware, async (req, res) => {
  try {
    const [trips] = await pool.query(
      `SELECT DISTINCT t.*,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id AND completed = 1), 0)
        ) as actual_spent,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = t.trip_id), 0)
        ) as actual_cost,
        (
          SELECT 
            CASE 
              WHEN COUNT(*) = 0 THEN 0 
              ELSE ROUND(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 0)
            END
          FROM itinerary 
          WHERE trip_id = t.trip_id
        ) as progress_percent
       FROM trips t
       LEFT JOIN trip_groups tg ON t.trip_id = tg.trip_id
       LEFT JOIN group_members gm ON tg.group_id = gm.group_id AND gm.user_id = ?
       WHERE t.user_id = ? OR gm.user_id IS NOT NULL
       ORDER BY t.created_at DESC`,
      [req.user.user_id, req.user.user_id]
    );

    // Override progress_percent with json truth
    for (const t of trips) {
      try {
        if (t.itinerary_json) {
          const ij = typeof t.itinerary_json === 'string' ? JSON.parse(t.itinerary_json) : t.itinerary_json;
          if (ij?.itinerary) {
            let tot = 0, comp = 0;
            ij.itinerary.forEach(d => {
              if (d.activities) d.activities.forEach(a => { 
                const cat = (a.category || '').toLowerCase();
                if (cat === 'rest' || cat === 'meal' || cat === 'break') return;
                tot++; 
                if (a.completed) comp++; 
              });
            });
            t.progress_percent = tot > 0 ? Math.round((comp / tot) * 100) : 0;
          }
        }
      } catch(e) {}
    }

    res.json({ trips });
  } catch (err) {
    console.error('Trips fetch error:', err);
    res.status(500).json({ error: 'Server error fetching trips.' });
  }
});

// Fallback itinerary generator when AI service is unavailable
function generateFallbackItinerary(destination, days, budget, interests) {
  let selected_places = [];
  if (interests && Array.isArray(interests)) {
    const interestStr = interests.find(i => typeof i === "string" && i.includes("Must include these exact attractions:"));
    if (interestStr) {
      selected_places = interestStr.replace("Must include these exact attractions:", "").split(",").map(s => s.trim());
    }
  }

  const defaultActivityPool = [
    { name: "City Exploration", icon: "🏙️", cost: 50, time: "09:00" },
    { name: "Local Cuisine Tour", icon: "🍲", cost: 30, time: "12:00" },
    { name: "Cultural Museum visit", icon: "🏛️", cost: 40, time: "14:30" },
    { name: "Afternoon Park Stroll", icon: "🌳", cost: 0, time: "16:30" },
    { name: "Night Market & Dinner", icon: "🌙", cost: 60, time: "19:30" },
    { name: "Morning Heritage Walk", icon: "🚶", cost: 20, time: "08:30" },
    { name: "Scenic Viewpoint Hike", icon: "⛰️", cost: 0, time: "11:00" },
    { name: "Local Artisan Workshop", icon: "🎨", cost: 45, time: "15:00" },
    { name: "Evening Rooftop Lounge", icon: "🍹", cost: 70, time: "21:00" },
    { name: "Botanical Garden Visit", icon: "🌺", cost: 25, time: "10:00" },
  ];

  const itinerary = [];
  let usedSelectedIdx = 0;

  for (let i = 1; i <= days; i++) {
    const dayActivities = [];
    const numActs = 3;
    
    for (let j = 0; j < numActs; j++) {
      let actName = "";
      let actDetails = {};

      if (usedSelectedIdx < selected_places.length) {
        actName = selected_places[usedSelectedIdx];
        actDetails = { cost: 50, time: j === 0 ? "09:00" : j === 1 ? "13:00" : "17:00" };
        usedSelectedIdx++;
      } else {
        const poolIdx = (i * 3 + j) % defaultActivityPool.length;
        const template = defaultActivityPool[poolIdx];
        actName = template.name;
        actDetails = { cost: template.cost, time: template.time };
      }

      dayActivities.push({
        name: actName,
        location: destination,
        cost: actDetails.cost,
        time: actDetails.time,
        completed: 0,
        notes: `Explore ${actName} in ${destination}`
      });
    }
    
    itinerary.push({ 
      day: i, 
      date: new Date(Date.now() + (i-1) * 86400000).toISOString().split("T")[0],
      activities: dayActivities,
      description: "Partly Cloudy",
      icon: "⛅"
    });
  }

  return {
    destination,
    total_days: days,
    estimated_budget: budget || days * 120,
    itinerary,
  };
}

// POST /api/trip/explore-places
router.post('/explore-places', authMiddleware, async (req, res) => {
  try {
    const { location, limit } = req.body;
    if (!location) {
      return res.status(400).json({ error: 'Location is required.' });
    }
    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/explore_places`, {
      location, limit: limit || 20
    });
    
    res.json(aiResponse.data);
  } catch (err) {
    console.error('Explore places fetch error:', err.message);
    res.status(500).json({ error: 'Server error exploring places.', details: err.message, stack: err.stack });
  }
});

// POST /api/trip/reorganize
router.post('/reorganize', authMiddleware, async (req, res) => {
  try {
    const { destination, places, days, budget } = req.body;
    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/reorganize_itinerary`, {
      destination, places, days, budget
    });
    res.json(aiResponse.data);
  } catch (err) {
    console.error('Reorganize error:', err.message);
    res.status(500).json({ error: 'Failed to reorganize itinerary.' });
  }
});

// POST /api/trip/selected-place — Save a pick
router.post('/selected-place', authMiddleware, async (req, res) => {
  try {
    const { trip_id, place_name, category, lat, lon, cost } = req.body;
    await pool.query(
      'INSERT INTO trip_selected_places (trip_id, place_name, category, lat, lon, cost) VALUES (?, ?, ?, ?, ?, ?)',
      [trip_id, place_name, category, lat, lon, cost || 0]
    );

    // Sync trip cost
    await pool.query(
      `UPDATE trips SET actual_cost = (
        COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = ?), 0)
      ) WHERE trip_id = ?`,
      [trip_id, trip_id, trip_id, trip_id, trip_id]
    );

    res.status(201).json({ message: 'Place added to picks.' });

  } catch (err) {
    console.error('Save pick error:', err);
    res.status(500).json({ error: 'Failed to save place.' });
  }
});

// POST /api/trip/place-details
router.post('/place-details', authMiddleware, async (req, res) => {
  try {
    const { place_name } = req.body;
    if (!place_name) {
      return res.status(400).json({ error: 'Place name is required.' });
    }
    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/place_details`, {
      place_name
    });
    
    res.json(aiResponse.data);
  } catch (err) {
    console.error('Place details fetch error:', err.message);
    res.status(500).json({ error: 'Server error exploring place details.' });
  }
});

// POST /api/trip/add-activity
router.post('/add-activity', authMiddleware, async (req, res) => {
  try {
    const { trip_id, day_number, activity, location, cost, time } = req.body;
    if (!trip_id || !day_number || !activity) {
      return res.status(400).json({ error: 'Trip ID, day number, and activity are required.' });
    }
    
    // Verify ownership
    const [trips] = await pool.query('SELECT * FROM trips WHERE trip_id = ? AND user_id = ?', [trip_id, req.user.user_id]);
    if (trips.length === 0) return res.status(404).json({ error: 'Trip not found.' });

    await pool.query(
      'INSERT INTO itinerary (trip_id, day_number, activity, location, cost, time, notes, completed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        trip_id, 
        day_number, 
        activity, 
        location || trips[0].destination, 
        cost || 0, 
        time || '12:00:00',
        req.body.notes || null,
        req.body.completed ? 1 : 0
      ]
    );

    // Sync trip cost
    await pool.query(
      `UPDATE trips SET actual_cost = (
        COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = ?), 0)
      ) WHERE trip_id = ?`,
      [trip_id, trip_id, trip_id, trip_id, trip_id]
    );

    res.status(201).json({ message: 'Activity added successfully.' });

  } catch (err) {
    console.error('Error adding activity:', err);
    res.status(500).json({ error: 'Server error adding activity.' });
  }
});

// PATCH /api/trip/activity/:id — Update activity progress/notes
router.patch('/activity/:id', authMiddleware, async (req, res) => {
  try {
    const { completed, notes } = req.body;
    await pool.query(
      'UPDATE itinerary SET completed = ?, notes = ? WHERE id = ?',
      [completed ? 1 : 0, notes || null, req.params.id]
    );
    res.json({ message: 'Activity updated.' });
  } catch (err) {
    console.error('Update activity error:', err);
    res.status(500).json({ error: 'Failed to update activity.' });
  }
});

// DELETE /api/trip/:id/selected-place/:placeName — Remove from picks
router.delete('/:id/selected-place/:placeName', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM trip_selected_places WHERE trip_id = ? AND place_name = ?', [
      req.params.id,
      req.params.placeName
    ]);

    // Sync trip cost
    const tid = req.params.id;
    await pool.query(
      `UPDATE trips SET actual_cost = (
        COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = ?), 0) +
        COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = ?), 0)
      ) WHERE trip_id = ?`,
      [tid, tid, tid, tid, tid]
    );

    res.json({ message: 'Place removed from picks.' });

  } catch (err) {
    console.error('Delete pick error:', err);
    res.status(500).json({ error: 'Failed to remove place.' });
  }
});

// [REDUNDANT ROUTE REMOVED]

module.exports = router;
