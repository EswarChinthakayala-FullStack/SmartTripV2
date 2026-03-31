const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Existing routes
const authRoutes = require('./routes/auth');
const tripRoutes = require('./routes/trips');
const expenseRoutes = require('./routes/expenses');
const aiRoutes = require('./routes/ai');

// New routes
const bookingRoutes = require('./routes/bookings');
const safetyRoutes = require('./routes/safety');
const weatherRoutes = require('./routes/weather');
const packingRoutes = require('./routes/packing');
const groupRoutes = require('./routes/groups');
const analyticsRoutes = require('./routes/analytics');
const offlineRoutes = require('./routes/offline');
const reviewRoutes = require('./routes/reviews');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes — Core
app.use('/api/auth', authRoutes);
app.use('/api/trip', tripRoutes);
app.use('/api/expense', expenseRoutes);
app.use('/api/ai', aiRoutes);

// Routes — New Modules
app.use('/api/booking', bookingRoutes);
app.use('/api/safety', safetyRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/packing', packingRoutes);
app.use('/api/group', groupRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/offline', offlineRoutes);
app.use('/api/review', reviewRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 SmartTrip API running on port ${PORT}`);
});

module.exports = app;
