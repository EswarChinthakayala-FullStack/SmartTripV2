const mysql = require('mysql2/promise');
const axios = require('axios');
require('dotenv').config();

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'smarttrip_db',
  });

  try {
    const [trips] = await pool.query('SELECT trip_id, destination FROM trips WHERE cover_image IS NULL OR cover_image = ""');
    console.log(`Found ${trips.length} trips without images.`);

    for (const trip of trips) {
      try {
        const cleanDest = trip.destination.split(',')[0].trim();
        console.log(`Fetching rich image set for ${cleanDest}...`);
        const { data } = await axios.get(`${process.env.AI_SERVICE_URL}/city-image?city=${encodeURIComponent(cleanDest)}`);
        
        if (data.images && data.images.length > 0) {
          await pool.query('UPDATE trips SET cover_image = ? WHERE trip_id = ?', [JSON.stringify(data.images), trip.trip_id]);
          console.log(`Updated ${cleanDest} with ${data.images.length} images.`);
        }
      } catch (err) {
        console.error(`Failed to update ${trip.destination}:`, err.message);
      }
    }
    console.log('Finished backfilling images.');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit();
  }
}

run();
