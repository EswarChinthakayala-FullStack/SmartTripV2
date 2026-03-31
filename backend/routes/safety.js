const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

const router = express.Router();

const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

// POST /api/safety/sos — Trigger SOS alert
router.post('/sos', authMiddleware, async (req, res) => {
  try {
    const { trip_id, location_lat, location_lng, location_name, alert_type, message } = req.body;

    const [result] = await pool.query(
      'INSERT INTO sos_alerts (user_id, trip_id, location_lat, location_lng, location_name, alert_type, message) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.user_id, trip_id || null, location_lat || null, location_lng || null, location_name || 'Unknown', alert_type || 'sos', message || 'SOS triggered']
    );

    // Log activity
    await pool.query(
      'INSERT INTO user_activity_log (user_id, action_type, metadata) VALUES (?, ?, ?)',
      [req.user.user_id, 'sos', JSON.stringify({ alert_type, location_name })]
    );

    // Try to get AI emergency info
    let emergencyInfo = null;
    try {
      const aiRes = await axios.post(`${AI_URL}/chat`, {
        user_question: `Emergency help needed at ${location_name || 'my location'}. What are the local emergency numbers and nearest hospital?`,
        location: location_name || '',
        preferences: []
      }, { timeout: 30000 });
      emergencyInfo = aiRes.data;
    } catch (aiErr) {
      console.warn('AI unavailable for SOS, using defaults');
    }

    res.status(201).json({
      message: 'SOS alert triggered successfully.',
      alert_id: result.insertId,
      emergency_numbers: {
        police: '100',
        ambulance: '108',
        fire: '101',
        women_helpline: '1091',
        disaster: '1070',
        universal: '112'
      },
      ai_guidance: emergencyInfo?.response || 'Stay calm. Emergency services have been alerted. Move to a safe, well-lit area if possible.',
      status: 'active'
    });
  } catch (err) {
    console.error('SOS error:', err);
    res.status(500).json({ error: 'Server error triggering SOS.' });
  }
});

// POST /api/safety/contacts — Add emergency contact
router.post('/contacts', authMiddleware, async (req, res) => {
  try {
    const { name, phone, relationship, is_primary } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required.' });
    }

    // If setting as primary, unset other primaries first
    if (is_primary) {
      await pool.query('UPDATE emergency_contacts SET is_primary = FALSE WHERE user_id = ?', [req.user.user_id]);
    }

    const [result] = await pool.query(
      'INSERT INTO emergency_contacts (user_id, name, phone, relationship, is_primary) VALUES (?, ?, ?, ?, ?)',
      [req.user.user_id, name, phone, relationship || '', is_primary || false]
    );

    res.status(201).json({ message: 'Emergency contact added.', id: result.insertId });
  } catch (err) {
    console.error('Contact add error:', err);
    res.status(500).json({ error: 'Server error adding contact.' });
  }
});

// GET /api/safety/contacts — Get user's emergency contacts
router.get('/contacts', authMiddleware, async (req, res) => {
  try {
    const [contacts] = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC, created_at ASC',
      [req.user.user_id]
    );
    res.json({ contacts });
  } catch (err) {
    console.error('Contact fetch error:', err);
    res.status(500).json({ error: 'Server error fetching contacts.' });
  }
});

// GET /api/safety/info/:location — Get emergency numbers for a location
router.get('/info/:location', authMiddleware, async (req, res) => {
  try {
    const location = req.params.location;

    // Common emergency numbers by country/region
    const emergencyData = {
      location,
      emergency_numbers: {
        police: '100 / 112',
        ambulance: '108 / 112',
        fire: '101',
        tourist_helpline: '1363',
        women_helpline: '1091',
        universal: '112'
      },
      safety_tips: [
        'Keep copies of important documents in a separate bag',
        'Register with your country\'s embassy before traveling',
        'Share your itinerary with family or friends',
        'Keep emergency cash in multiple places',
        'Note the address of your hotel/accommodation'
      ],
      nearest_facilities: {
        hospital: `Nearest major hospital in ${location}`,
        police_station: `Nearest police station in ${location}`,
        embassy: `Check embassy locator for ${location}`
      }
    };

    res.json(emergencyData);
  } catch (err) {
    console.error('Safety info error:', err);
    res.status(500).json({ error: 'Server error fetching safety info.' });
  }
});

// DELETE /api/safety/contacts/:id — Remove emergency contact
router.delete('/contacts/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.user_id]
    );
    res.json({ message: 'Emergency contact removed.' });
  } catch (err) {
    console.error('Contact delete error:', err);
    res.status(500).json({ error: 'Server error deleting contact.' });
  }
});

// GET /api/safety/alerts — Get user's SOS history
router.get('/alerts', authMiddleware, async (req, res) => {
  try {
    const [alerts] = await pool.query(
      'SELECT * FROM sos_alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
      [req.user.user_id]
    );
    res.json({ alerts });
  } catch (err) {
    console.error('Alert fetch error:', err);
    res.status(500).json({ error: 'Server error fetching alerts.' });
  }
});

// PUT /api/safety/alerts/:id/resolve — Resolve SOS alert
router.put('/alerts/:id/resolve', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'UPDATE sos_alerts SET status = "resolved", resolved_at = NOW() WHERE alert_id = ? AND user_id = ?',
      [req.params.id, req.user.user_id]
    );
    res.json({ message: 'Alert resolved.' });
  } catch (err) {
    console.error('Alert resolve error:', err);
    res.status(500).json({ error: 'Server error resolving alert.' });
  }
});

module.exports = router;
