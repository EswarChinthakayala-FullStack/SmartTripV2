const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// POST /api/offline/sync — Save offline data bundle
router.post('/sync', authMiddleware, async (req, res) => {
  try {
    const { trip_id, data_type, data_blob } = req.body;

    if (!trip_id || !data_type) {
      return res.status(400).json({ error: 'trip_id and data_type are required.' });
    }

    // Check if entry exists
    const [existing] = await pool.query(
      'SELECT id FROM offline_sync WHERE user_id = ? AND trip_id = ? AND data_type = ?',
      [req.user.user_id, trip_id, data_type]
    );

    if (existing.length > 0) {
      await pool.query(
        'UPDATE offline_sync SET data_blob = ?, last_synced = NOW() WHERE id = ?',
        [JSON.stringify(data_blob || {}), existing[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO offline_sync (user_id, trip_id, data_type, data_blob) VALUES (?, ?, ?, ?)',
        [req.user.user_id, trip_id, data_type, JSON.stringify(data_blob || {})]
      );
    }

    res.json({ message: 'Offline data synced.' });
  } catch (err) {
    console.error('Offline sync error:', err);
    res.status(500).json({ error: 'Server error syncing offline data.' });
  }
});

// GET /api/offline/:trip_id — Get complete offline data bundle
router.get('/:trip_id', authMiddleware, async (req, res) => {
  try {
    const tripId = req.params.trip_id;
    const userId = req.user.user_id;

    // Fetch trip details
    const [trips] = await pool.query(
      'SELECT * FROM trips WHERE trip_id = ? AND user_id = ?', [tripId, userId]
    );
    if (trips.length === 0) {
      return res.status(404).json({ error: 'Trip not found.' });
    }

    // Fetch itinerary
    const [itinerary] = await pool.query(
      'SELECT * FROM itinerary WHERE trip_id = ? ORDER BY day_number, time', [tripId]
    );

    // Fetch bookings
    const [bookings] = await pool.query(
      'SELECT * FROM bookings WHERE trip_id = ? AND user_id = ?', [tripId, userId]
    );

    // Fetch emergency contacts
    const [contacts] = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = ?', [userId]
    );

    // Fetch packing list
    const [packing] = await pool.query(
      'SELECT * FROM packing_lists WHERE trip_id = ?', [tripId]
    );

    // Fetch expenses
    const [expenses] = await pool.query(
      'SELECT * FROM expenses WHERE trip_id = ?', [tripId]
    );

    const offlineBundle = {
      trip: trips[0],
      itinerary,
      bookings,
      emergency_contacts: contacts,
      packing_list: packing,
      expenses,
      synced_at: new Date().toISOString(),
      emergency_numbers: {
        police: '100 / 112',
        ambulance: '108 / 112',
        fire: '101',
        universal: '112'
      }
    };

    // Save sync record
    await pool.query(
      `INSERT INTO offline_sync (user_id, trip_id, data_type, data_blob) 
       VALUES (?, ?, 'itinerary', ?)
       ON DUPLICATE KEY UPDATE data_blob = VALUES(data_blob), last_synced = NOW()`,
      [userId, tripId, JSON.stringify(offlineBundle)]
    );

    res.json(offlineBundle);
  } catch (err) {
    console.error('Offline bundle error:', err);
    res.status(500).json({ error: 'Server error creating offline bundle.' });
  }
});

module.exports = router;
