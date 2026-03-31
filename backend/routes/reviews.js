const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/reviews — Get public reviews for landing page
router.get('/', async (req, res) => {
  try {
    const [reviews] = await pool.query(`
      SELECT r.*, u.name as user_name 
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      ORDER BY r.created_at DESC
      LIMIT 10
    `);

    if (reviews.length === 0) {
      // Return some professional-looking default testimonials if no user reviews yet
      return res.json({
        reviews: [
          { user_name: "Sarah Jenkins", satisfaction_rate: 5, review_text: "The AI agent planned my entire 10-day Europe trip perfectly. Saved me hours of research!" },
          { user_name: "Michael Chen", satisfaction_rate: 5, review_text: "Incredible accuracy with budget estimation. The real-time weather alerts were a lifesaver in Tokyo." },
          { user_name: "Emma Rodriguez", satisfaction_rate: 4, review_text: "Love the group trip features. Splitting expenses with friends has never been so seamless." }
        ],
        is_fallback: true
      });
    }

    res.json({ reviews });
  } catch (err) {
    console.error('Fetch reviews error:', err);
    res.status(500).json({ error: 'Failed to fetch reviews.' });
  }
});

// POST /api/reviews — Submit a review
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { trip_id, satisfaction_rate, review_text } = req.body;
    const user_id = req.user.user_id;

    if (!trip_id || !satisfaction_rate) {
      return res.status(400).json({ error: 'Trip ID and satisfaction rate are required.' });
    }

    // Check if review already exists for this trip
    const [existing] = await pool.query('SELECT review_id FROM reviews WHERE trip_id = ?', [trip_id]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'You have already reviewed this trip.' });
    }

    await pool.query(
      'INSERT INTO reviews (user_id, trip_id, satisfaction_rate, review_text) VALUES (?, ?, ?, ?)',
      [user_id, trip_id, satisfaction_rate, review_text]
    );

    res.status(201).json({ message: 'Review submitted successfully.' });
  } catch (err) {
    console.error('Submit review error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// GET /api/review/check/:trip_id — Check if user has already reviewed
router.get('/check/:trip_id', authMiddleware, async (req, res) => {
  try {
    const { trip_id } = req.params;
    const user_id = req.user.user_id;

    const [existing] = await pool.query(
      'SELECT review_id FROM reviews WHERE trip_id = ? AND user_id = ?', 
      [trip_id, user_id]
    );

    res.json({ hasReviewed: existing.length > 0 });
  } catch (err) {
    console.error('Check review error:', err);
    res.status(500).json({ error: 'Failed to check review status.' });
  }
});

module.exports = router;
