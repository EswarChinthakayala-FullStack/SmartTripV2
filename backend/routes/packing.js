const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

const router = express.Router();

const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';

// POST /api/packing/generate — AI-generate packing list
router.post('/generate', authMiddleware, async (req, res) => {
  try {
    const { trip_id, destination, days, activities, weather } = req.body;

    if (!trip_id || !destination) {
      return res.status(400).json({ error: 'trip_id and destination are required.' });
    }

    let packingItems = [];

    // Try AI-generated packing list using the dedicated packing endpoint
    console.log(`Connecting to AI service at ${AI_URL}/packing_list...`);
    try {
      const aiRes = await axios.post(`${AI_URL}/packing_list`, {
        destination,
        days: days || 3,
        activities: activities || [],
        weather: weather || 'moderate',
        trip_type: 'leisure'
      }, { timeout: 600000 }); // 10-minute timeout to match other AI modules

      if (aiRes.data && aiRes.data.packing_list) {
        packingItems = aiRes.data.packing_list.map(item => ({
          item: typeof item === 'string' ? item : item.item,
          category: typeof item === 'string' ? categorizeItem(item) : (item.category || categorizeItem(item.item))
        }));
      }
    } catch (aiErr) {
      console.warn('AI packing service unavailable or timed out, using fallback defaults');
    }

    // Fallback defaults if AI returned nothing
    if (packingItems.length === 0) {
      packingItems = getDefaultPackingList(destination, days, weather);
    }

    // Save to DB
    for (const p of packingItems) {
      await pool.query(
        'INSERT INTO packing_lists (trip_id, item, category) VALUES (?, ?, ?)',
        [trip_id, p.item, p.category]
      );
    }

    // Fetch and return
    const [list] = await pool.query(
      'SELECT * FROM packing_lists WHERE trip_id = ? ORDER BY category, id',
      [trip_id]
    );

    res.status(201).json({ message: 'Packing list generated.', packing_list: list });
  } catch (err) {
    console.error('Packing generate error:', err);
    res.status(500).json({ error: 'Server error generating packing list.' });
  }
});

// GET /api/packing/:trip_id — Get packing list for trip
router.get('/:trip_id', authMiddleware, async (req, res) => {
  try {
    const [list] = await pool.query(
      'SELECT * FROM packing_lists WHERE trip_id = ? ORDER BY category, id',
      [req.params.trip_id]
    );

    // Group by category
    const grouped = {};
    list.forEach(item => {
      if (!grouped[item.category]) grouped[item.category] = [];
      grouped[item.category].push(item);
    });

    const totalItems = list.length;
    const packedItems = list.filter(i => i.is_packed).length;

    res.json({
      packing_list: list,
      grouped,
      progress: { total: totalItems, packed: packedItems, percentage: totalItems ? Math.round((packedItems / totalItems) * 100) : 0 }
    });
  } catch (err) {
    console.error('Packing fetch error:', err);
    res.status(500).json({ error: 'Server error fetching packing list.' });
  }
});

// PUT /api/packing/:id/toggle — Toggle item packed status
router.put('/:id/toggle', authMiddleware, async (req, res) => {
  try {
    await pool.query('UPDATE packing_lists SET is_packed = NOT is_packed WHERE id = ?', [req.params.id]);
    res.json({ message: 'Item toggled.' });
  } catch (err) {
    console.error('Packing toggle error:', err);
    res.status(500).json({ error: 'Server error toggling item.' });
  }
});

// POST /api/packing/add — Add custom item
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { trip_id, item, category } = req.body;

    if (!trip_id || !item) {
      return res.status(400).json({ error: 'trip_id and item are required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO packing_lists (trip_id, item, category) VALUES (?, ?, ?)',
      [trip_id, item, category || 'misc']
    );

    res.status(201).json({ message: 'Item added.', id: result.insertId });
  } catch (err) {
    console.error('Packing add error:', err);
    res.status(500).json({ error: 'Server error adding item.' });
  }
});

// DELETE /api/packing/:id — Remove item
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM packing_lists WHERE id = ?', [req.params.id]);
    res.json({ message: 'Item removed.' });
  } catch (err) {
    console.error('Packing delete error:', err);
    res.status(500).json({ error: 'Server error deleting item.' });
  }
});

// Helpers
function categorizeItem(item) {
  const lower = item.toLowerCase();
  if (/shirt|pants|jacket|dress|socks|underwear|hat|shoes|coat|sweater|shorts/.test(lower)) return 'clothing';
  if (/toothbrush|shampoo|soap|sunscreen|deodorant|towel|razor/.test(lower)) return 'toiletries';
  if (/charger|phone|camera|laptop|adapter|powerbank|headphone|earphone/.test(lower)) return 'electronics';
  if (/passport|visa|ticket|id|insurance|itinerary|document|license/.test(lower)) return 'documents';
  if (/medicine|pill|tablet|bandage|first.?aid|prescription|inhaler/.test(lower)) return 'medication';
  return 'misc';
}

function getDefaultPackingList(destination, days, weather) {
  const items = [
    { item: 'Passport / ID Card', category: 'documents' },
    { item: 'Travel Insurance Documents', category: 'documents' },
    { item: 'Flight / Train Tickets', category: 'documents' },
    { item: 'Hotel Booking Confirmation', category: 'documents' },
    { item: 'T-Shirts / Tops', category: 'clothing' },
    { item: 'Pants / Shorts', category: 'clothing' },
    { item: 'Comfortable Walking Shoes', category: 'clothing' },
    { item: 'Underwear & Socks', category: 'clothing' },
    { item: 'Light Jacket', category: 'clothing' },
    { item: 'Sleepwear', category: 'clothing' },
    { item: 'Toothbrush & Toothpaste', category: 'toiletries' },
    { item: 'Shampoo & Body Wash', category: 'toiletries' },
    { item: 'Sunscreen', category: 'toiletries' },
    { item: 'Deodorant', category: 'toiletries' },
    { item: 'Phone Charger', category: 'electronics' },
    { item: 'Power Bank', category: 'electronics' },
    { item: 'Camera', category: 'electronics' },
    { item: 'Universal Adapter', category: 'electronics' },
    { item: 'Personal Medications', category: 'medication' },
    { item: 'First Aid Kit', category: 'medication' },
    { item: 'Snacks', category: 'misc' },
    { item: 'Water Bottle', category: 'misc' },
    { item: 'Day Backpack', category: 'misc' },
    { item: 'Umbrella', category: 'misc' },
  ];
  return items;
}

module.exports = router;
