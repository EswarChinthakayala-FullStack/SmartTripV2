const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// POST /api/expense/add
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { trip_id, category, amount, date, description } = req.body;

    if (!trip_id || !category || !amount) {
      return res.status(400).json({ error: 'trip_id, category, and amount are required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO expenses (trip_id, category, amount, date, description) VALUES (?, ?, ?, ?, ?)',
      [trip_id, category, amount, date || new Date().toISOString().split('T')[0], description || '']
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

    res.status(201).json({
      message: 'Expense added.',
      expense_id: result.insertId,
    });
  } catch (err) {
    console.error('Expense add error:', err);
    res.status(500).json({ error: 'Server error adding expense.' });
  }
});

// GET /api/expense/:trip_id
router.get('/:trip_id', authMiddleware, async (req, res) => {
  try {
    const tripId = req.params.trip_id;

    // Run queries in parallel for better performance
    const [expensesResult, summaryResult, totalResult] = await Promise.all([
      pool.query('SELECT * FROM expenses WHERE trip_id = ? ORDER BY date DESC', [tripId]),
      pool.query('SELECT category, SUM(amount) as total FROM expenses WHERE trip_id = ? GROUP BY category', [tripId]),
      pool.query('SELECT SUM(amount) as grand_total FROM expenses WHERE trip_id = ?', [tripId])
    ]);

    res.json({
      expenses: expensesResult[0] || [],
      summary: summaryResult[0] || [],
      grand_total: totalResult[0][0]?.grand_total || 0,
    });
  } catch (err) {
    console.error('Expense fetch error:', err);
    res.status(500).json({ error: 'Server error fetching expenses.' });
  }
});

// DELETE /api/expense/:expense_id
router.delete('/:expense_id', authMiddleware, async (req, res) => {
  try {
    const [expense] = await pool.query('SELECT trip_id FROM expenses WHERE expense_id = ?', [req.params.expense_id]);

    
    await pool.query('DELETE FROM expenses WHERE expense_id = ?', [req.params.expense_id]);

    // Sync trip cost
    if (expense[0]) {
      const tid = expense[0].trip_id;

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

    res.json({ message: 'Expense deleted.' });
  } catch (err) {
    console.error('Expense delete error:', err);
    res.status(500).json({ error: 'Server error deleting expense.' });
  }
});

module.exports = router;
