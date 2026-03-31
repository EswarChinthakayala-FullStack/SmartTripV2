const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/analytics/overview — Travel history summary
router.get('/overview', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.user_id;

    // Total trips
    const [tripCount] = await pool.query(
      'SELECT COUNT(*) as total_trips FROM trips WHERE user_id = ?', [userId]
    );

    // Trips by status
    const [tripsByStatus] = await pool.query(
      'SELECT status, COUNT(*) as count FROM trips WHERE user_id = ? GROUP BY status', [userId]
    );

    // Total spent & Total cost
    const [totals] = await pool.query(
      `SELECT 
        COALESCE(SUM(
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id AND completed = 1), 0)
        ), 0) as total_spent,
        COALESCE(SUM(
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = t.trip_id), 0)
        ), 0) as total_cost
       FROM trips t WHERE user_id = ?`, [userId]
    );




    // Total destinations
    const [destinations] = await pool.query(
      'SELECT COUNT(DISTINCT destination) as unique_destinations FROM trips WHERE user_id = ?', [userId]
    );

    // Recent trips
    const [recentTrips] = await pool.query(
      'SELECT * FROM trips WHERE user_id = ? ORDER BY created_at DESC LIMIT 5', [userId]
    );

    // Total days traveled
    const [totalDays] = await pool.query(
      'SELECT COALESCE(SUM(DATEDIFF(end_date, start_date) + 1), 0) as total_days FROM trips WHERE user_id = ? AND end_date IS NOT NULL AND start_date IS NOT NULL', [userId]
    );

    res.json({
      total_trips: tripCount[0].total_trips,
      trips_by_status: tripsByStatus,
      total_spent: totals[0].total_spent,
      total_cost: totals[0].total_cost,
      unique_destinations: destinations[0].unique_destinations,
      total_days_traveled: totalDays[0].total_days,
      recent_trips: recentTrips
    });
  } catch (err) {
    console.error('Analytics overview error:', err);
    res.status(500).json({ error: 'Server error fetching analytics overview.' });
  }
});

// GET /api/analytics/spending — Spending trends
router.get('/spending', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.user_id;

    // Spending by category
    const [byCategory] = await pool.query(
      `SELECT e.category, SUM(e.amount) as total 
       FROM expenses e 
       JOIN trips t ON e.trip_id = t.trip_id 
       WHERE t.user_id = ? 
       GROUP BY e.category 
       ORDER BY total DESC`, [userId]
    );

    // Spending by month
    const [byMonth] = await pool.query(
      `SELECT DATE_FORMAT(e.date, '%Y-%m') as month, SUM(e.amount) as total 
       FROM expenses e 
       JOIN trips t ON e.trip_id = t.trip_id 
       WHERE t.user_id = ? 
       GROUP BY month 
       ORDER BY month DESC 
       LIMIT 12`, [userId]
    );

    // Spending by trip 
    const [byTrip] = await pool.query(
      `SELECT trip_id, destination, budget, 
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
        ) as actual_cost
       FROM trips t
       WHERE t.user_id = ? 
       ORDER BY t.created_at DESC 
       LIMIT 10`, [userId]
    );




    // Average daily spending
    const [avgDaily] = await pool.query(
      `SELECT COALESCE(AVG(daily_total), 0) as avg_daily FROM (
         SELECT e.date, SUM(e.amount) as daily_total 
         FROM expenses e 
         JOIN trips t ON e.trip_id = t.trip_id 
         WHERE t.user_id = ? 
         GROUP BY e.date
       ) as daily`, [userId]
    );

    res.json({
      by_category: byCategory,
      by_month: byMonth,
      by_trip: byTrip,
      avg_daily_spending: avgDaily[0].avg_daily
    });
  } catch (err) {
    console.error('Analytics spending error:', err);
    res.status(500).json({ error: 'Server error fetching spending analytics.' });
  }
});

// GET /api/analytics/destinations — Favorite destinations
router.get('/destinations', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.user_id;

    const [destinations] = await pool.query(
      `SELECT destination, COUNT(*) as visit_count, 
              MIN(start_date) as first_visit, 
              MAX(start_date) as last_visit,
              SUM(
                COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = trips.trip_id), 0) +
                COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = trips.trip_id), 0) +
                COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = trips.trip_id), 0) +
                COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = trips.trip_id), 0)
              ) as total_budget
       FROM trips 
       WHERE user_id = ? 
       GROUP BY destination 
       ORDER BY visit_count DESC`, [userId]
    );

    res.json({ destinations });
  } catch (err) {
    console.error('Analytics destinations error:', err);
    res.status(500).json({ error: 'Server error fetching destination analytics.' });
  }
});

// GET /api/analytics/suggestions — AI personalized suggestions
router.get('/suggestions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.user_id;

    // Get user's travel history for context
    const [trips] = await pool.query(
      `SELECT destination, budget, status,
        (
          COALESCE((SELECT SUM(price) FROM bookings WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(amount) FROM expenses WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM itinerary WHERE trip_id = t.trip_id), 0) +
          COALESCE((SELECT SUM(cost) FROM trip_selected_places WHERE trip_id = t.trip_id), 0)
        ) as actual_cost
       FROM trips t WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`, [userId]
    );

    const [expenses] = await pool.query(
      `SELECT e.category, SUM(e.amount) as total 
       FROM expenses e 
       JOIN trips t ON e.trip_id = t.trip_id 
       WHERE t.user_id = ? 
       GROUP BY e.category 
       ORDER BY total DESC`, [userId]
    );

    const suggestions = [];
    const visitedPlaces = trips.map(t => t.destination);
    const avgBudget = trips.reduce((s, t) => s + parseFloat(t.actual_cost || 0), 0) / (trips.length || 1);
    const topCategory = expenses.length > 0 ? expenses[0].category : 'general';


    if (topCategory === 'food') {
      suggestions.push({
        type: 'destination',
        title: 'Food Lover\'s Paradise',
        description: 'Based on your spending, you love food! Consider visiting Bangkok, Istanbul, or Bologna — world-famous food destinations.',
        icon: '🍜'
      });
    }

    if (avgBudget < 500) {
      suggestions.push({
        type: 'budget',
        title: 'Budget-Friendly Gems',
        description: 'You\'re a smart spender! Try Vietnam, Nepal, or Sri Lanka for incredible experiences under budget.',
        icon: '💰'
      });
    } else if (avgBudget > 2000) {
      suggestions.push({
        type: 'luxury',
        title: 'Premium Experiences',
        description: 'You appreciate quality! Consider Maldives, Santorini, or Swiss Alps for your next luxury escape.',
        icon: '✨'
      });
    }

    if (trips.length >= 3) {
      suggestions.push({
        type: 'explorer',
        title: 'Explorer Badge Unlocked!',
        description: `You've planned ${trips.length} trips! You\'re a true explorer. Keep discovering new destinations!`,
        icon: '🏆'
      });
    }

    suggestions.push({
      type: 'tip',
      title: 'Travel Smart Tip',
      description: 'Book flights 6-8 weeks in advance for the best deals. Tuesday and Wednesday are usually cheapest for flights.',
      icon: '💡'
    });

    res.json({ suggestions, travel_profile: { visited_count: visitedPlaces.length, avg_budget: avgBudget.toFixed(2), top_spending: topCategory } });
  } catch (err) {
    console.error('Analytics suggestions error:', err);
    res.status(500).json({ error: 'Server error fetching suggestions.' });
  }
});

module.exports = router;
