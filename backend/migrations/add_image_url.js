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
    console.log('Adding image_url column to trips table...');
    await pool.query('ALTER TABLE trips ADD COLUMN image_url TEXT;');
    console.log('Success!');
  } catch (err) {
    if (err.code === 'ER_DUP_COLUMN_NAME') {
      console.log('Column already exists.');
    } else {
      console.error('Error:', err);
    }
  } finally {
    process.exit();
  }
}

run();
