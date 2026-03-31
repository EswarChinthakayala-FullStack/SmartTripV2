const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

const router = express.Router();

const WEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || '';
const WEATHER_BASE = 'https://api.openweathermap.org/data/2.5';

// GET /api/weather/:location — Get current weather
router.get('/:location', authMiddleware, async (req, res) => {
  try {
    const location = req.params.location;
    const { lat, lon } = req.query;

    if (WEATHER_API_KEY) {
      try {
        const params = { appid: WEATHER_API_KEY, units: 'metric' };
        if (lat && lon) {
          params.lat = lat;
          params.lon = lon;
        } else {
          params.q = location;
        }

        const response = await axios.get(`${WEATHER_BASE}/weather`, {
          params,
          timeout: 10000
        });

        const data = response.data;
        return res.json({
          location: data.name,
          country: data.sys?.country,
          temperature: data.main?.temp,
          feels_like: data.main?.feels_like,
          humidity: data.main?.humidity,
          description: data.weather?.[0]?.description,
          icon: data.weather?.[0]?.icon,
          wind_speed: data.wind?.speed,
          visibility: data.visibility,
          source: 'openweathermap'
        });
      } catch (apiErr) {
        console.warn('Weather API error, using mock:', apiErr.message);
      }
    }

    // Mock weather data when no API key
    res.json(generateMockWeather(location));
  } catch (err) {
    console.error('Weather error:', err);
    res.status(500).json({ error: 'Server error fetching weather.' });
  }
});

// GET /api/weather/forecast/:location — Get 5-day forecast
router.get('/forecast/:location', authMiddleware, async (req, res) => {
  try {
    const location = req.params.location;
    const { lat, lon } = req.query;

    if (WEATHER_API_KEY) {
      try {
        const params = { appid: WEATHER_API_KEY, units: 'metric', cnt: 40 };
        if (lat && lon) {
          params.lat = lat;
          params.lon = lon;
        } else {
          params.q = location;
        }

        const response = await axios.get(`${WEATHER_BASE}/forecast`, {
          params,
          timeout: 10000
        });

        const dailyForecasts = [];
        const seen = new Set();
        response.data.list.forEach(item => {
          const date = item.dt_txt.split(' ')[0];
          if (!seen.has(date)) {
            seen.add(date);
            dailyForecasts.push({
              date,
              temp_min: item.main.temp_min,
              temp_max: item.main.temp_max,
              description: item.weather[0].description,
              icon: item.weather[0].icon,
              humidity: item.main.humidity,
              wind_speed: item.wind.speed
            });
          }
        });

        return res.json({ location, forecast: dailyForecasts.slice(0, 5), source: 'openweathermap' });
      } catch (apiErr) {
        console.warn('Forecast API error, using mock:', apiErr.message);
      }
    }

    // Mock 5-day forecast
    res.json({
      location,
      forecast: generateMockForecast(location),
      source: 'mock'
    });
  } catch (err) {
    console.error('Forecast error:', err);
    res.status(500).json({ error: 'Server error fetching forecast.' });
  }
});

// GET /api/weather/alerts/:trip_id — Get weather alerts for a trip
router.get('/alerts/:trip_id', authMiddleware, async (req, res) => {
  try {
    const [alerts] = await pool.query(
      'SELECT * FROM weather_alerts WHERE trip_id = ? ORDER BY created_at DESC',
      [req.params.trip_id]
    );

    if (alerts.length === 0) {
      // Return smart fallback alerts based on general travel safety
      return res.json({ 
        alerts: [
          {
            alert_id: 'mock-1',
            title: 'Stay Hydrated',
            description: 'Based on regional climate patterns, ensure you carry enough water and stay hydrated during outdoor activities.',
            severity: 'low',
            alert_type: 'health'
          },
          {
            alert_id: 'mock-2',
            title: 'Sun Protection',
            description: 'UV levels might be high. Application of SPF 30+ sunscreen is recommended between 10 AM and 4 PM.',
            severity: 'medium',
            alert_type: 'weather'
          }
        ] 
      });
    }

    res.json({ alerts });
  } catch (err) {
    console.error('Weather alert fetch error:', err);
    res.status(500).json({ error: 'Server error fetching weather alerts.' });
  }
});

// POST /api/weather/alerts — Create weather alert
router.post('/alerts', authMiddleware, async (req, res) => {
  try {
    const { trip_id, alert_type, severity, title, description } = req.body;

    if (!trip_id || !title) {
      return res.status(400).json({ error: 'trip_id and title are required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO weather_alerts (trip_id, alert_type, severity, title, description) VALUES (?, ?, ?, ?, ?)',
      [trip_id, alert_type || 'weather', severity || 'medium', title, description || '']
    );

    res.status(201).json({ message: 'Weather alert created.', alert_id: result.insertId });
  } catch (err) {
    console.error('Weather alert create error:', err);
    res.status(500).json({ error: 'Server error creating weather alert.' });
  }
});

// PUT /api/weather/alerts/:id/read — Mark alert as read
router.put('/alerts/:id/read', authMiddleware, async (req, res) => {
  try {
    await pool.query('UPDATE weather_alerts SET is_read = TRUE WHERE alert_id = ?', [req.params.id]);
    res.json({ message: 'Alert marked as read.' });
  } catch (err) {
    console.error('Alert read error:', err);
    res.status(500).json({ error: 'Server error updating alert.' });
  }
});

// Helpers: Mock data
function generateMockWeather(location) {
  const conditions = ['Clear sky', 'Partly cloudy', 'Light rain', 'Sunny', 'Overcast'];
  const condition = conditions[Math.floor(Math.random() * conditions.length)];
  return {
    location,
    country: 'IN',
    temperature: 22 + Math.floor(Math.random() * 15),
    feels_like: 23 + Math.floor(Math.random() * 14),
    humidity: 40 + Math.floor(Math.random() * 40),
    description: condition,
    icon: '01d',
    wind_speed: 2 + Math.floor(Math.random() * 8),
    visibility: 8000 + Math.floor(Math.random() * 2000),
    source: 'mock'
  };
}

function generateMockForecast(location) {
  const conditions = ['Clear sky', 'Partly cloudy', 'Light rain', 'Sunny', 'Thunderstorm'];
  const forecast = [];
  for (let i = 0; i < 5; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    forecast.push({
      date: date.toISOString().split('T')[0],
      temp_min: 18 + Math.floor(Math.random() * 8),
      temp_max: 28 + Math.floor(Math.random() * 10),
      description: conditions[Math.floor(Math.random() * conditions.length)],
      icon: '01d',
      humidity: 40 + Math.floor(Math.random() * 40),
      wind_speed: 2 + Math.floor(Math.random() * 8)
    });
  }
  return forecast;
}

module.exports = router;
