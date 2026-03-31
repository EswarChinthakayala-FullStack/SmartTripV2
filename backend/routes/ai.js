const express = require('express');
const axios = require('axios');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

// GET /api/ai/chat/sidebar - Get all trips and active chat sessions
router.get('/chat/sidebar', authMiddleware, async (req, res) => {
  try {
    // 1. Get all trips for the user
    const [trips] = await pool.query(
      'SELECT trip_id, destination, cover_image, created_at FROM trips WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.user_id]
    );

    // 2. Get recent chat sessions (not tied to specific trips if any)
    const [sessions] = await pool.query(
      'SELECT * FROM chat_sessions WHERE user_id = ? AND trip_id IS NULL ORDER BY updated_at DESC LIMIT 20',
      [req.user.user_id]
    );

    res.json({ trips, sessions });
  } catch (err) {
    console.error('Sidebar fetch error:', err);
    res.status(500).json({ error: 'Server error fetching sidebar data.' });
  }
});

// GET /api/ai/chat/:id - Get chat history (either by tripId or sessionId)
router.get('/chat/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const isSession = req.query.type === 'session';
  
  try {
    const query = isSession
      ? 'SELECT id, role, message_text as text, message_data as data, created_at FROM chat_messages WHERE session_id = ? AND user_id = ? ORDER BY created_at ASC'
      : 'SELECT id, role, message_text as text, message_data as data, created_at FROM chat_messages WHERE trip_id = ? AND user_id = ? ORDER BY created_at ASC';
    
    const [messages] = await pool.query(query, [id, req.user.user_id]);
    res.json(messages);
  } catch (err) {
    console.error('Fetch chat history error:', err);
    res.status(500).json({ error: 'Server error fetching chat history.' });
  }
});

// DELETE /api/ai/chat/message/:id - Delete a message (and its response if user message)
router.delete('/chat/message/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  try {
    const [messages] = await pool.query('SELECT role, session_id, trip_id, created_at FROM chat_messages WHERE id = ? AND user_id = ?', [id, req.user.user_id]);
    if (messages.length === 0) return res.status(404).json({ error: 'Message not found.' });
    
    const msg = messages[0];
    await pool.query('DELETE FROM chat_messages WHERE id = ?', [id]);
    
    if (msg.role === 'user') {
        const contextFilter = msg.session_id ? 'session_id = ?' : 'trip_id = ?';
        const contextValue = msg.session_id || msg.trip_id;
        const [responses] = await pool.query(
            `SELECT id FROM chat_messages WHERE ${contextFilter} AND role = 'assistant' AND created_at >= ? AND id > ? ORDER BY id ASC LIMIT 1`,
            [contextValue, msg.created_at, id]
        );
        if (responses.length > 0) {
            await pool.query('DELETE FROM chat_messages WHERE id = ?', [responses[0].id]);
        }
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Delete message error:', err);
    res.status(500).json({ error: 'Server error deleting message.' });
  }
});

// PATCH /api/ai/chat/message/:id - Update a message
router.patch('/chat/message/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const { text } = req.body;
  try {
    const [result] = await pool.query('UPDATE chat_messages SET message_text = ? WHERE id = ? AND user_id = ?', [text, id, req.user.user_id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Message not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('Update message error:', err);
    res.status(500).json({ error: 'Server error updating message.' });
  }
});

// DELETE /api/ai/chat/session/:id - Delete a chat session and all its messages
router.delete('/chat/session/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  try {
    // 1. Delete messages first
    await pool.query('DELETE FROM chat_messages WHERE session_id = ? AND user_id = ?', [id, req.user.user_id]);
    // 2. Delete session
    const [result] = await pool.query('DELETE FROM chat_sessions WHERE session_id = ? AND user_id = ?', [id, req.user.user_id]);
    
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Session not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('Delete session error:', err);
    res.status(500).json({ error: 'Server error deleting session.' });
  }
});

// POST /api/ai/chat - Universal Chat (Legacy)
router.post('/chat', authMiddleware, async (req, res) => {
  const { message, location: userLocation, tripId } = req.body;
  console.log(`[AI Chat] Request for trip ${tripId}: "${message}" at "${userLocation}"`);
  
  try {
    if (!message) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    let search_location = userLocation || '';
    
    // If we have a tripId but no location, get it from the DB
    if (tripId && !search_location) {
        const [trips] = await pool.query('SELECT destination FROM trips WHERE trip_id = ?', [tripId]);
        if (trips.length > 0) search_location = trips[0].destination;
    }

    let aiReply;
    try {
      const response = await axios.post(`${AI_URL}/chat`, {
        user_question: message,
        location: search_location,
        preferences: [],
        history: req.body.history || []
      }, { timeout: 600000 });
      aiReply = response.data;
    } catch (aiErr) {
      aiReply = { response: getFallbackResponse(message, search_location), source: 'fallback' };
    }

    // --- Persistence ---
    // Either tripId or sessionId can be used to persist the chat
    let activeSessionId = req.body.sessionId || null;
    const activeTripId = tripId || null;

    // 1. If we have a tripId but no session, try to find/create a trip session
    if (activeTripId && !activeSessionId) {
        const [existing] = await pool.query('SELECT session_id FROM chat_sessions WHERE trip_id = ? AND user_id = ? LIMIT 1', [activeTripId, req.user.user_id]);
        if (existing.length > 0) {
            activeSessionId = existing[0].session_id;
        } else {
            const [trip] = await pool.query('SELECT destination FROM trips WHERE trip_id = ?', [activeTripId]);
            const title = trip.length > 0 ? `Trip to ${trip[0].destination}` : 'Trip Chat';
            const [newSession] = await pool.query(
                'INSERT INTO chat_sessions (user_id, trip_id, title) VALUES (?, ?, ?)',
                [req.user.user_id, activeTripId, title]
            );
            activeSessionId = newSession.insertId;
        }
    }

    // 2. If no tripId and no session, create a general chat session
    if (!activeTripId && !activeSessionId) {
        const title = message.substring(0, 30) + (message.length > 30 ? '...' : '');
        const [newSession] = await pool.query(
            'INSERT INTO chat_sessions (user_id, trip_id, title) VALUES (?, ?, ?)',
            [req.user.user_id, null, title]
        );
        activeSessionId = newSession.insertId;
    }

    // 3. Save User Message
    await pool.query(
        'INSERT INTO chat_messages (trip_id, user_id, session_id, role, message_text) VALUES (?, ?, ?, ?, ?)',
        [activeTripId, req.user.user_id, activeSessionId, 'user', message]
    );

    // 4. Save AI Response
    await pool.query(
        'INSERT INTO chat_messages (trip_id, user_id, session_id, role, message_text, message_data) VALUES (?, ?, ?, ?, ?, ?)',
        [activeTripId, req.user.user_id, activeSessionId, 'assistant', aiReply.response, JSON.stringify(aiReply.data || null)]
    );

    // 5. Update session last message for sidebar
    if (activeSessionId) {
        await pool.query('UPDATE chat_sessions SET last_message = ?, updated_at = NOW() WHERE session_id = ?', [message, activeSessionId]);
    }

    res.json({ ...aiReply, sessionId: activeSessionId });
  } catch (err) {
    console.error('AI chat error:', err);
    res.status(500).json({ error: 'Server error in AI chat.' });
  }
});

// POST /api/ai/itinerary
router.post('/itinerary', authMiddleware, async (req, res) => {
  try {
    const { destination, days, budget, interests } = req.body;

    let response;
    try {
      const aiRes = await axios.post(`${AI_URL}/generate_itinerary`, {
        destination,
        days,
        budget,
        interests,
      }, { timeout: 600000 });
      response = aiRes.data;
    } catch (aiErr) {
      console.warn('AI service unavailable for itinerary generation');
      response = {
        error: 'AI service is currently unavailable. Please try again later.',
        source: 'fallback',
      };
    }

    res.json(response);
  } catch (err) {
    console.error('AI itinerary error:', err);
    res.status(500).json({ error: 'Server error in AI itinerary.' });
  }
});

// POST /api/ai/expense/analyze
router.post('/expense/analyze', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;
    const response = await axios.post(`${AI_URL}/analyze/expense`, {
      user_question: message,
    }, { timeout: 10000 });
    res.json(response.data);
  } catch (err) {
    console.error('Expense analysis error:', err.message);
    res.status(500).json({ error: 'Server error analyzing expense.' });
  }
});

// GET /api/ai/city-image/:city
router.get('/city-image/:city', async (req, res) => {
  try {
    const { city } = req.params;
    const response = await axios.get(`${AI_URL}/city-image?city=${encodeURIComponent(city)}`);
    res.json(response.data);
  } catch (err) {
    res.json({ image_url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?q=80&w=800&auto=format&fit=crop' });
  }
});

// GET /api/ai/location/search - Search for places/cities using Nominatim
router.get('/location/search', async (req, res) => {
  const { query } = req.query;
  if (!query || query.length < 2) return res.json([]);
  
  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: query,
        format: 'json',
        limit: 5,
        addressdetails: 1,
        'accept-language': 'en'
      },
      headers: {
        'User-Agent': 'SmartTripAI/1.0'
      }
    });

    const suggestions = response.data.map(item => ({
      name:    item.display_name.split(',')[0],
      city:    item.address.city || item.address.town || item.address.village || item.address.state || '',
      country: item.address.country || '',
      lat:     item.lat,
      lon:     item.lon,
      code:    '', // Nominatim doesn't provide airport codes
      type:    item.type,
      display: item.display_name
    }));

    res.json(suggestions);
  } catch (err) {
    console.error('Location search error:', err.message);
    res.status(500).json({ error: 'Location search failed.' });
  }
});

// POST /api/ai/places
router.post('/places', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required.' });
    }
    const response = await axios.post(`${AI_URL}/scrape/places`, { query }, { timeout: 120000 });
    res.json(response.data);
  } catch (err) {
    console.error('places scraping error:', err.message);
    res.status(500).json({ error: 'Server error fetching structured places.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: Advanced Orchestrator Plan
// ══════════════════════════════════════════════════════════════════════════

router.post('/advanced-plan', authMiddleware, async (req, res) => {
  try {
    const { source, destination, from_date, to_date, days, vibe, budget, travelers, interests } = req.body;
    
    if (!destination || !days) {
      return res.status(400).json({ error: 'Destination and days are required.' });
    }

    const response = await axios.post(`${AI_URL}/advanced_plan`, {
      source, destination, from_date, to_date, days, vibe, budget, travelers, interests
    }, { timeout: 600000 });

    res.json(response.data);
  } catch (err) {
    console.error('Advanced plan error:', err.message);
    res.status(500).json({ error: 'Server error creating advanced plan.', details: err.message });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: Flight Explorer Sub-Features (9 endpoints)
// ══════════════════════════════════════════════════════════════════════════

// [1] Search flights (live ADS-B + booking links)
router.post('/flight/search', authMiddleware, async (req, res) => {
  try {
    const { origin, destination, date } = req.body;
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and Destination are required.' });
    }
    const response = await axios.post(`${AI_URL}/flight/search`, req.body,{ timeout: 120000 });
    const resultData = response.data;

    // Save search history
    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, origin, destination, search_date, feature_used, result_data) VALUES (?, ?, ?, ?, ?, ?)',
        [req.user.user_id, origin || '', destination || '', date || null, 'search', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save flight search history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    console.error('Flight search error:', err.message);
    res.status(500).json({ error: 'Flight search failed.' });
  }
});

// [2] Live aircraft near airport
router.post('/flight/live-near', authMiddleware, async (req, res) => {
  try {
    const { query, radius } = req.body;
    if (!query) return res.status(400).json({ error: 'Airport query is required.' });
    const response = await axios.post(`${AI_URL}/flight/live-near`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, origin, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, query || '', 'live_radar', JSON.stringify({ radius, ...resultData })]
      );
    } catch (dbErr) {
      console.error('Failed to save live radar history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Live aircraft tracking failed.' });
  }
});

// [3] Find airport
router.post('/flight/find-airport', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Search query is required.' });
    const response = await axios.post(`${AI_URL}/flight/find-airport`, req.body, { timeout: 120000 });
    const resultData = response.data;

    // Save if it's a direct find (not just autocomplete)
    if (query && query.length > 2 && !req.body.is_suggestion) {
      try {
        await pool.query(
          'INSERT INTO flight_searches (user_id, feature_used, result_data) VALUES (?, ?, ?)',
          [req.user.user_id, 'find_airport', JSON.stringify({ query, results: resultData })]
        );
      } catch (dbErr) {
        console.error('Failed to save airport find history:', dbErr.message);
      }
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Airport search failed.' });
  }
});

// [4] Airports by country
router.post('/flight/airports-by-country', authMiddleware, async (req, res) => {
  try {
    const { country } = req.body;
    if (!country) return res.status(400).json({ error: 'Country is required.' });
    const response = await axios.post(`${AI_URL}/flight/airports-by-country`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, destination, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, country || '', 'airports_by_country', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save country airport history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Country airport search failed.' });
  }
});

// [5] Airports by city
router.post('/flight/airports-by-city', authMiddleware, async (req, res) => {
  try {
    const { city } = req.body;
    if (!city) return res.status(400).json({ error: 'City is required.' });
    const response = await axios.post(`${AI_URL}/flight/airports-by-city`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, destination, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, city || '', 'airports_by_city', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save city airport history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'City airport search failed.' });
  }
});

// [6] Route info
router.post('/flight/route-info', authMiddleware, async (req, res) => {
  try {
    const { origin, destination } = req.body;
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and Destination are required.' });
    }
    const response = await axios.post(`${AI_URL}/flight/route-info`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, origin, destination, feature_used, result_data) VALUES (?, ?, ?, ?, ?)',
        [req.user.user_id, origin || '', destination || '', 'route_info', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save route info history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Route info failed.' });
  }
});

// [7] Nearest airports
router.post('/flight/nearest', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/flight/nearest`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      const { lat, lon } = req.body;
      await pool.query(
        'INSERT INTO flight_searches (user_id, feature_used, result_data) VALUES (?, ?, ?)',
        [req.user.user_id, 'nearest_airports', JSON.stringify({ lat, lon, results: resultData })]
      );
    } catch (dbErr) {
      console.error('Failed to save nearest airport history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Nearest airport search failed.' });
  }
});

// [8] Booking links only
router.post('/flight/booking-links', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/flight/booking-links`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO flight_searches (user_id, origin, destination, feature_used, result_data) VALUES (?, ?, ?, ?, ?)',
        [req.user.user_id, req.body.origin || '', req.body.destination || '', 'booking_links', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save booking links history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Booking links failed.' });
  }
});

// [9] DB stats
router.get('/flight/db-stats', authMiddleware, async (req, res) => {
  try {
    const response = await axios.get(`${AI_URL}/flight/db-stats`, { timeout: 120000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'DB stats failed.' });
  }
});

// [10] Get search history
router.get('/flight/history', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT search_id, origin, destination, search_date, feature_used, created_at FROM flight_searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Failed to fetch flight history:', err.message);
    res.status(500).json({ error: 'History retrieval failed.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: Train Explorer (4 endpoints)
// ══════════════════════════════════════════════════════════════════════════

// [1] Search trains between stations
router.post('/train/search', authMiddleware, async (req, res) => {
  try {
    const { origin, destination, date } = req.body;
    const response = await axios.post(`${AI_URL}/train/search`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO train_searches (user_id, origin, destination, search_date, feature_used, result_data) VALUES (?, ?, ?, ?, ?, ?)',
        [req.user.user_id, origin || '', destination || '', date || null, 'search', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save train search history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    console.error('Train search error:', err.message);
    res.status(500).json({ error: 'Train search failed.' });
  }
});

// [2] Find train by name or number
router.post('/train/find', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;
    const response = await axios.post(`${AI_URL}/train/find`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO train_searches (user_id, train_number, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, query || '', 'find', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save train find history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Train identification failed.' });
  }
});

// [3] Live status
router.post('/train/live-status', authMiddleware, async (req, res) => {
  try {
    const { train_number } = req.body;
    const response = await axios.post(`${AI_URL}/train/live-status`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO train_searches (user_id, train_number, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, train_number || '', 'live_status', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save train live history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Live train tracking failed.' });
  }
});

// [4] PNR status
router.post('/train/pnr-status', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/train/pnr-status`, req.body, { timeout: 120000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'PNR status check failed.' });
  }
});

// [5] Train Route Map
router.post('/train/route', authMiddleware, async (req, res) => {
  try {
    const { train_number } = req.body;
    const response = await axios.post(`${AI_URL}/train/route`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO train_searches (user_id, train_number, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, train_number || '', 'route', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save train route history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch train route.' });
  }
});

// [6] Train Service info
router.post('/train/service', authMiddleware, async (req, res) => {
  try {
    const { train_number } = req.body;
    const response = await axios.post(`${AI_URL}/train/service`, req.body, { timeout: 120000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO train_searches (user_id, train_number, feature_used, result_data) VALUES (?, ?, ?, ?)',
        [req.user.user_id, train_number || '', 'service_info', JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save train service history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch train service info.' });
  }
});

// [7] Station Suggestions
router.get('/train/stations', authMiddleware, async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.json({ stations: [] });
    const response = await axios.post(`${AI_URL}/train/stations`, { station_query: query }, { timeout: 10000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Station search failed.' });
  }
});

// [8] Get train search history
router.get('/train/history', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT search_id, train_number, origin, destination, search_date, feature_used, created_at FROM train_searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Failed to fetch train history:', err.message);
    res.status(500).json({ error: 'Failed to fetch history.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: Hotel Explorer (2 endpoints)
// ══════════════════════════════════════════════════════════════════════════

// [1] Search hotels
router.post('/hotel/search', authMiddleware, async (req, res) => {
  try {
    const { destination, check_in, check_out, guests } = req.body;
    const response = await axios.post(`${AI_URL}/hotel/search`, req.body, { timeout: 90000 });
    const resultData = response.data;

    try {
      await pool.query(
        'INSERT INTO hotel_searches (user_id, destination, check_in, check_out, guests, result_data) VALUES (?, ?, ?, ?, ?, ?)',
        [req.user.user_id, destination || '', check_in || null, check_out || null, guests || 2, JSON.stringify(resultData)]
      );
    } catch (dbErr) {
      console.error('Failed to save hotel search history:', dbErr.message);
    }

    res.json(resultData);
  } catch (err) {
    console.error('Hotel search error:', err.message);
    res.status(500).json({ error: 'Hotel search failed.' });
  }
});

// [2] Hotel details
router.post('/hotel/details', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/hotel/details`, req.body, { timeout: 120000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hotel details.' });
  }
});

// [4] Hotel History
router.get('/hotel/history', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT destination, check_in, check_out, guests, created_at FROM hotel_searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hotel history.' });
  }
});

// [5] Location Search (Geocoding)
router.post('/location/search', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.json([]);
    const response = await axios.post(`${AI_URL}/location/search`, { query }, { timeout: 10000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Location search failed.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: Shopping Explorer (2 endpoints)
// ══════════════════════════════════════════════════════════════════════════

// [1] Search shopping
router.post('/shopping/search', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/shopping/search`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Shopping search failed.' });
  }
});

// [2] Shopping recommendations
router.post('/shopping/recommendations', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/shopping/recommendations`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch shopping recommendations.' });
  }
});

// [3] City specialties
router.post('/shopping/city-items', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/shopping/city-items`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch city specialties.' });
  }
});

// [4] Deep details
router.post('/shopping/detail', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/shopping/detail`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch deep product details.' });
  }
});
 
// ══════════════════════════════════════════════════════════════════════════
//  NEW: Hospital Explorer (2 endpoints)
// ══════════════════════════════════════════════════════════════════════════

// [1] Search hospitals
router.post('/hospital/search', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/hospital/search`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Hospital search failed.' });
  }
});

// [2] Emergency helplines & hospitals
router.post('/hospital/emergency', authMiddleware, async (req, res) => {
  try {
    const response = await axios.post(`${AI_URL}/hospital/emergency`, req.body);
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch emergency data.' });
  }
});



// ══════════════════════════════════════════════════════════════════════════
//  NEW: Professional Day Planner (TinyLlama polishing)
// ══════════════════════════════════════════════════════════════════════════

router.post('/professional-day-plan', authMiddleware, async (req, res) => {
  try {
    const { destination, day_data, vibe, trip_id, history } = req.body;
    
    if (!destination || !day_data) {
      return res.status(400).json({ error: 'Destination and day_data are required.' });
    }

    const response = await axios.post(`${AI_URL}/professional_day_plan`, {
      destination, day_data, vibe: vibe || 'general', history: history || []
    });

    const proPlanText = response.data?.professional_plan;

    // Persist to DB if trip_id is present
    if (trip_id && proPlanText) {
      try {
        const [existing] = await pool.query(
          'SELECT plan_id FROM professional_day_plans WHERE trip_id = ? AND day_number = ?',
          [trip_id, day_data.day]
        );

        if (existing.length > 0) {
          await pool.query(
            'UPDATE professional_day_plans SET professional_text = ?, destination = ?, vibe = ? WHERE trip_id = ? AND day_number = ?',
            [proPlanText, destination, vibe || 'general', trip_id, day_data.day]
          );
        } else {
          await pool.query(
            'INSERT INTO professional_day_plans (trip_id, day_number, destination, vibe, professional_text) VALUES (?, ?, ?, ?, ?)',
            [trip_id, day_data.day, destination, vibe || 'general', proPlanText]
          );
        }
      } catch (dbErr) {
        console.error('Failed to store professional plan:', dbErr.message);
      }
    }

    res.json(response.data);
  } catch (err) {
    console.error('Professional plan error:', err.message);
    res.status(500).json({ error: 'Professional planning failed.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  NEW: AI Explore Details
// ══════════════════════════════════════════════════════════════════════════

// POST /api/ai/explore-details
router.post('/explore-details', authMiddleware, async (req, res) => {
  try {
    const { question, location, place_name, save_to_db, category } = req.body;
    let aiData;
    if (req.body.override_response) {
      aiData = { response: req.body.override_response, source: 'cached_chat' };
    } else {
      const response = await axios.post(`${AI_URL}/ai_explore_details`, {
        user_question: question,
        location: location || '',
        category: category || 'general'
      }, { timeout: 120000 });
      aiData = response.data;
    }
    
    // Auto-save if requested or if it's a deep analysis
    if ((save_to_db || place_name) && aiData.response) {
      try {
        const saveName = place_name || question.substring(0, 50);
        const saveLocation = location || 'Unknown';
        const saveCategory = category || 'general';
        const saveText = aiData.response;

        console.log(`[Explore] 💾 Saving: "${saveName}" | Loc: ${saveLocation} | User: ${req.user.user_id}`);
        
        const [insertResult] = await pool.query(
          'INSERT INTO explore_analyses (user_id, place_name, location, category, analysis_text) VALUES (?, ?, ?, ?, ?)',
          [req.user.user_id, saveName, saveLocation, saveCategory, saveText]
        );
        
        console.log(`[Explore] ✅ Analysis saved successfully! ID: ${insertResult.insertId}`);
      } catch (dbErr) {
        console.error('[Explore] ❌ Database Save Error:', dbErr.message);
        console.error('[Explore] Payload:', { 
          user_id: req.user.user_id, 
          place: place_name, 
          loc: location,
          cat: category 
        });
      }
    }

    res.json(aiData);
  } catch (err) {
    console.error('[Explore] Error:', err.message);
    res.status(500).json({ error: 'AI explore details failed.' });
  }
});

// DELETE /api/ai/explore/recent/:id
router.delete('/explore/recent/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query(
      'DELETE FROM explore_analyses WHERE id = ? AND user_id = ?',
      [id, req.user.user_id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('[Explore] Delete recent error:', err.message);
    res.status(500).json({ error: 'Failed to delete analysis.' });
  }
});

// GET /api/ai/explore/recent
router.get('/explore/recent', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, place_name, location, category, 
       SUBSTRING(analysis_text, 1, 200) as snippet, 
       analysis_text, created_at 
       FROM explore_analyses 
       WHERE user_id = ? 
       ORDER BY created_at DESC LIMIT 30`,
      [req.user.user_id]
    );
    console.log(`[Explore] Fetched ${rows.length} recent analyses for user ${req.user.user_id}`);
    res.json(rows);
  } catch (err) {
    console.error('[Explore] Recent fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch recent analyses.' });
  }
});

// POST /api/ai/explore/checklist/toggle — Single item toggle
router.post('/explore/checklist/toggle', authMiddleware, async (req, res) => {
  try {
    const { place_name, location, category, is_checked } = req.body;
    console.log(`[Checklist] Toggle: "${place_name}" in ${location} | Checked: ${is_checked}`);
    
    const [existing] = await pool.query(
      'SELECT id FROM explore_checklists WHERE user_id = ? AND TRIM(place_name) = ? AND TRIM(location) = ?',
      [req.user.user_id, place_name.trim(), location.trim()]
    );

    if (existing.length > 0) {
      await pool.query(
        'UPDATE explore_checklists SET is_checked = ?, category = ? WHERE id = ?',
        [is_checked ? 1 : 0, category, existing[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO explore_checklists (user_id, place_name, location, category, is_checked) VALUES (?, ?, ?, ?, ?)',
        [req.user.user_id, place_name.trim(), location.trim(), category, is_checked ? 1 : 0]
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error('[Checklist] Toggle error:', err.message);
    res.status(500).json({ error: 'Failed to toggle checklist.' });
  }
});

// POST /api/ai/explore/checklist/batch — Save multiple items from AI response
router.post('/explore/checklist/batch', authMiddleware, async (req, res) => {
  try {
    const { items, location, category } = req.body;
    if (!items || !Array.isArray(items)) return res.status(400).json({ error: 'Items array required.' });

    console.log(`[Checklist] Batch Save: ${items.length} items for ${location}`);

    for (let place_name of items) {
      place_name = place_name.trim();
      const [existing] = await pool.query(
        'SELECT id FROM explore_checklists WHERE user_id = ? AND TRIM(place_name) = ? AND TRIM(location) = ?',
        [req.user.user_id, place_name, location.trim()]
      );
      if (existing.length === 0) {
        await pool.query(
          'INSERT INTO explore_checklists (user_id, place_name, location, category, is_checked) VALUES (?, ?, ?, ?, 0)',
          [req.user.user_id, place_name, location.trim(), category]
        );
      }
    }
    res.json({ success: true, count: items.length });
  } catch (err) {
    console.error('[Checklist] Batch error:', err.message);
    res.status(500).json({ error: 'Failed to save batch checklist.' });
  }
});

// GET /api/ai/explore/checklist
// ══════════════════════════════════════════════════════════════════════════
//  NEW: Explore Chat Persistence
// ══════════════════════════════════════════════════════════════════════════

// POST /api/ai/explore/chat — Save a message
router.post('/explore/chat', authMiddleware, async (req, res) => {
  try {
    const { location, role, message, suggestions } = req.body;
    console.log(`[ExploreChat] Saving ${role} message for ${location}`);
    
    await pool.query(
      'INSERT INTO explore_chats (user_id, location, role, message, suggestions) VALUES (?, ?, ?, ?, ?)',
      [req.user.user_id, location || 'Unknown', role, message, suggestions ? JSON.stringify(suggestions) : null]
    );
    
    res.json({ success: true });
  } catch (err) {
    console.error('[ExploreChat] Save error:', err.message);
    res.status(500).json({ error: 'Failed to save chat message.' });
  }
});

// GET /api/ai/explore/chat — Get history for a location
router.get('/explore/chat', authMiddleware, async (req, res) => {
  try {
    const { location } = req.query;
    console.log(`[ExploreChat] Fetching history for user ${req.user.user_id} @ ${location}`);
    
    const [rows] = await pool.query(
      'SELECT role, message as text, suggestions FROM explore_chats WHERE user_id = ? AND location LIKE ? ORDER BY created_at ASC',
      [req.user.user_id, `%${location || ''}%`]
    );
    
    // Parse suggestions JSON safely (handles both stringified and auto-parsed JSON)
    const history = rows.map(r => {
      let parsedSuggestions = null;
      if (r.suggestions) {
        if (typeof r.suggestions === 'string') {
          try { parsedSuggestions = JSON.parse(r.suggestions); } catch(e) { parsedSuggestions = null; }
        } else {
          parsedSuggestions = r.suggestions; // Already an object/array
        }
      }
      return {
        role: r.role,
        text: r.text,
        suggestions: parsedSuggestions
      };
    });
    
    res.json(history);
  } catch (err) {
    console.error('[ExploreChat] Fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch chat history.' });
  }
});

// POST /api/ai/explore/checklist/extract — Extract concise items via AI
router.post('/explore/checklist/extract', authMiddleware, async (req, res) => {
  try {
    const { text, place_name, category } = req.body;
    
    const prompt = `You are a travel assistant. Extract a concise list of specific items to "experience" or "try" from the following analysis of ${place_name}.
Focus on:
- Must-try signature dishes (if a restaurant)
- Key attractions or spots within the location
- Specific activities or highlights
- Avoid broad sentences, keep items under 10 words each.

Input Text:
${text}

Return the list as a valid JSON array of strings ONLY. Example: ["Item 1", "Item 2"]. No other text.`;

    const response = await axios.post(`${AI_URL}/chat`, { 
      user_question: prompt,
      location: place_name,
      preferences: [],
      history: []
    }, { timeout: 120000 });

    const rawResponse = (response.data.response || "").trim();
    
    // Attempt to parse JSON from AI response
    let items = [];
    try {
      const match = rawResponse.match(/\[.*\]/s);
      if (match) {
        items = JSON.parse(match[0]);
      }
    } catch (e) {
      console.warn("[ChecklistExtract] Parse failed, fallback to smart splitting");
    }

    // High-Compatibility Line Parser (Matches: -, *, 1., **1.**, •, etc.)
    const listRegex = /^([-*•]|\*{0,2}\d+\.?\*{0,2})\s+/;

    if (items.length === 0) {
      items = rawResponse.split('\n')
        .map(l => l.trim().replace(/^#{1,6}\s+/, '')) // Remove markdown headers
        .filter(l => listRegex.test(l))
        .map(l => l.replace(listRegex, '').trim());
    }

    // Final Fallback: Scan the ORIGINAL text if AI failed
    if (items.length === 0) {
      console.log("[ChecklistExtract] Final fallback: Scanning original text for list patterns");
      items = text.split('\n')
        .map(l => l.trim())
        .filter(l => (listRegex.test(l) || l.includes(' - ')) && l.length > 5 && l.length < 200)
        .map(l => l.replace(listRegex, '').replace(/^[*-]\s+/, '').trim())
        .slice(0, 6);
    }

    res.json({ items: items.filter(i => i.length > 2).slice(0, 8) });
  } catch (err) {
    console.error('[ChecklistExtract] Error:', err.message);
    res.status(500).json({ error: 'Failed to extract checklist items.' });
  }
});

// DELETE /api/ai/explore/checklist/:id
router.delete('/explore/checklist/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query(
      'DELETE FROM explore_checklists WHERE id = ? AND user_id = ?',
      [id, req.user.user_id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('[Checklist] Delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete checklist item.' });
  }
});

router.get('/explore/checklist', authMiddleware, async (req, res) => {
  try {
    const { location } = req.query;
    let query = 'SELECT * FROM explore_checklists WHERE user_id = ?';
    let params = [req.user.user_id];
    
    if (location && location.trim()) {
      query += ' AND location LIKE ?';
      params.push(`%${location.trim()}%`);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const [rows] = await pool.query(query, params);
    console.log(`[Checklist] Fetched ${rows.length} items for user ${req.user.user_id}`);
    res.json(rows);
  } catch (err) {
    console.error('[Checklist] Fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch checklist.' });
  }
});


function getFallbackResponse(message, location) {
  const lower = message.toLowerCase();
  const locSuffix = location ? ` in ${location}` : "";
  
  if (lower.includes('restaurant') || lower.includes('food') || lower.includes('eat')) {
    return `I'd recommend exploring local cuisine${locSuffix}! Look for highly-rated restaurants on Google Maps nearby. Try traditional street food for an authentic experience.`;
  }
  if (lower.includes('hotel') || lower.includes('stay') || lower.includes('accommodation')) {
    return `For accommodations${locSuffix}, consider booking through popular platforms. Look for places with good reviews near major attractions for convenience.`;
  }
  if (lower.includes('budget') || lower.includes('cost') || lower.includes('cheap')) {
    return "To save money while traveling: eat where locals eat, use public transport, and visit free attractions like public parks and local markets.";
  }
  if (lower.includes('safe') || lower.includes('danger') || lower.includes('emergency')) {
    return "Always keep local emergency numbers handy, keep copies of your passport/ID, and stay aware of your surroundings in unfamiliar areas.";
  }
  return `That's a great question about ${location || "your destination"}! I suggest checking recent travel blogs for the most updated local tips.`;
}

// GET /api/ai/safety-tips — Get AI safety guidelines
router.get('/safety-tips', authMiddleware, async (req, res) => {
  try {
    const tips = [
      { category: 'Documents', tip: 'Keep digital and physical copies of your passport and visa in separate locations.' },
      { category: 'Health', tip: 'Carry a basic first-aid kit and any necessary prescription medications in your carry-on.' },
      { category: 'Security', tip: 'Avoid displaying large amounts of cash or expensive jewelry in public crowded areas.' },
      { category: 'Communication', tip: 'Share your live location with a trusted contact when traveling alone at night.' },
      { category: 'Emergency', tip: 'Memorize the local emergency number (112 is universal in many regions).' }
    ];
    res.json({ tips });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch safety tips.' });
  }
});

module.exports = router;
