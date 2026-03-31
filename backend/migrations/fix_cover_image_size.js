const mysql = require('mysql2/promise');
require('dotenv').config();

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'smarttrip_db',
  });

  try {
    console.log('Changing cover_image column to LONGTEXT...');
    await pool.query('ALTER TABLE trips MODIFY COLUMN cover_image LONGTEXT;');
    console.log('Success! cover_image can now store large JSON arrays.');
    
    // Also remove the redundant image_url column I added earlier to keep it clean
    try {
        console.log('Removing redundant image_url column...');
        await pool.query('ALTER TABLE trips DROP COLUMN image_url;');
        console.log('Cleaned up redundant column.');
    } catch (e) {
        console.log('image_url column already removed or not present.');
    }

  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit();
  }
}

run();
