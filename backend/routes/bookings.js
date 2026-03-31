const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

const router = express.Router();

// POST /api/booking/search-flights — Search flights via AI Service
router.post('/search-flights', authMiddleware, async (req, res) => {
  try {
    const { source, destination, departure_date } = req.body;

    if (!source || !destination || !departure_date) {
      return res.status(400).json({ error: 'Source, destination, and departure_date are required.' });
    }

    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/search_flights`, {
      origin: source,
      destination,
      date: departure_date
    });

    const data = aiResponse.data;

    const flights = (data.flights || []).map(f => ({
      ...f,
      type: 'flight'
    }));

    res.json({
      flights,
      source:          'ai_service',
      route:           data.route           || {},
      total_live:      data.total_live      || 0,
      scrape_scraped:  data.scrape_scraped  || false,
      scrape_message:  data.scrape_message  || '',
    });

  } catch (err) {
    console.error('Flight search error:', err.message);

    // Tell the frontend clearly — no fake data
    res.status(502).json({
      flights: [],
      error:   'Flight search service unavailable. Please try again shortly.',
      source:  'error'
    });
  }
});

// POST /api/booking/search-trains — Search trains via AI Service
router.post('/search-trains', authMiddleware, async (req, res) => {
  try {
    const { source, destination, departure_date, date } = req.body;
    const searchDate = departure_date || date;

    if (!source || !destination || !searchDate) {
      return res.status(400).json({ error: 'Source, destination, and date are required.' });
    }

    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/train/search`, {
      origin: source,
      destination,
      date: searchDate
    });

    const trains = aiResponse.data.trains || [];

    res.json({
      trains,
      source: 'ai_service'
    });

  } catch (err) {
    console.error('Train search error:', err.message);
    res.status(502).json({
      trains: [],
      error: 'Train search service unavailable. Please try again shortly.',
      source: 'error'
    });
  }
});

// POST /api/booking/search-buses — Search buses via AI Service
router.post('/search-buses', authMiddleware, async (req, res) => {
  try {
    const { source, destination, date } = req.body;

    if (!source || !destination || !date) {
      return res.status(400).json({ error: 'Source, destination, and date are required.' });
    }

    const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/bus/search`, {
      origin: source,
      destination,
      date
    });

    const buses = aiResponse.data.services || [];

    res.json({
      buses,
      source: 'ai_service'
    });

  } catch (err) {
    console.error('Bus search error:', err.message);
    res.status(502).json({
      buses: [],
      error: 'Bus search service unavailable. Please try again shortly.',
      source: 'error'
    });
  }
});

// POST /api/booking/search-hotels — Search hotels (mock / future API integration)
router.post('/search-hotels', authMiddleware, async (req, res) => {
  try {
    const { destination, check_in, check_out, guests } = req.body;

    if (!destination || !check_in) {
      return res.status(400).json({ error: 'Destination and check_in date are required.' });
    }

    try {
      const aiResponse = await axios.post(`${process.env.AI_SERVICE_URL}/search_hotels`, {
        destination,
        check_in,
        check_out: check_out || check_in, // Safe fallback
        guests: parseInt(guests) || 1
      });
      
      const hotels = aiResponse.data.hotels || [];
      const source = aiResponse.data.source || 'unknown';

      res.json({ hotels, source });
    } catch (aiErr) {
      console.warn('AI Hotel service failed:', aiErr.message);
      res.status(500).json({ error: 'AI Hotel service unavailable.' });
    }
  } catch (err) {
    console.error('Hotel search err:', err);
    res.status(500).json({ error: 'Server error searching hotels.' });
  }
});

// POST /api/booking/add — Save a booking record
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { trip_id, type, provider, reference_number, details, price, booking_date, check_in, check_out } = req.body;

    if (!trip_id || !type) {
      return res.status(400).json({ error: 'trip_id and type are required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO bookings (trip_id, user_id, type, provider, reference_number, details, price, booking_date, check_in, check_out, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [trip_id, req.user.user_id, type, provider || '', reference_number || '', JSON.stringify(details || {}), price || 0, booking_date || new Date().toISOString().split('T')[0], check_in || null, check_out || null, 'confirmed']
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

    res.status(201).json({ message: 'Booking saved.', booking_id: result.insertId });
  } catch (err) {
    console.error('Booking add error:', err);
    res.status(500).json({ error: 'Server error saving booking.', details: err.message });
  }
});

// GET /api/booking/:trip_id — Get all bookings for a trip
router.get('/:trip_id', authMiddleware, async (req, res) => {
  try {
    const [bookings] = await pool.query(
      'SELECT * FROM bookings WHERE trip_id = ? AND user_id = ? ORDER BY created_at DESC',
      [req.params.trip_id, req.user.user_id]
    );
    res.json({ bookings });
  } catch (err) {
    console.error('Booking fetch error:', err);
    res.status(500).json({ error: 'Server error fetching bookings.' });
  }
});

// PUT /api/booking/:booking_id — Update booking status/details
router.put('/:booking_id', authMiddleware, async (req, res) => {
  try {
    const { status, price } = req.body;
    
    let query = 'UPDATE bookings SET ';
    const params = [];
    
    if (status) {
      query += 'status = ? ';
      params.push(status);
    }
    if (price !== undefined) {
      if (params.length > 0) query += ', ';
      query += 'price = ? ';
      params.push(price);
    }
    
    if (params.length === 0) return res.status(400).json({ error: 'Nothing to update.' });
    
    query += 'WHERE booking_id = ? AND user_id = ?';
    params.push(req.params.booking_id, req.user.user_id);
    
    await pool.query(query, params);
    res.json({ message: 'Booking updated successfully.' });
  } catch (err) {
    console.error('Booking update error:', err);
    res.status(500).json({ error: 'Server error updating booking.' });
  }
});

// DELETE /api/booking/:booking_id — Cancel a booking
router.delete('/:booking_id', authMiddleware, async (req, res) => {
  try {
    const [booking] = await pool.query('SELECT trip_id FROM bookings WHERE booking_id = ? AND user_id = ?', [req.params.booking_id, req.user.user_id]);
    
    await pool.query(
      'DELETE FROM bookings WHERE booking_id = ? AND user_id = ?',
      [req.params.booking_id, req.user.user_id]
    );

    // Sync trip cost
    if (booking[0]) {
      const tid = booking[0].trip_id;

      await pool.query(
        `UPDATE trips SET actual_cost = (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = ?), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = ?), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = ?), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = ?), 0)
        ) WHERE trip_id = ?`,
        [tid, tid, tid, tid, tid]
      );
    }

    res.json({ message: 'Booking cancelled.' });
  } catch (err) {
    console.error('Booking delete error:', err);
    res.status(500).json({ error: 'Server error cancelling booking.' });
  }
});

// Helpers
function generateMockFlights(source, destination, date) {
  const airlines = ['IndiGo', 'Air India', 'SpiceJet', 'Vistara', 'GoAir'];
  return airlines.slice(0, 3).map((airline, i) => ({
    airline,
    departure: `${date}T${8 + i * 3}:00:00`,
    arrival: `${date}T${10 + i * 3}:30:00`,
    duration: 150 + i * 30,
    price: 3500 + i * 1200 + Math.floor(Math.random() * 500),
    stops: i === 0 ? 0 : 1,
    type: 'flight'
  }));
}

function daysBetween(d1, d2) {
  if (!d1 || !d2) return 1;
  const date1 = new Date(d1);
  const date2 = new Date(d2);
  const diff = Math.abs(date2 - date1);
  return Math.ceil(diff / (1000 * 60 * 60 * 24)) || 1;
}

module.exports = router;
