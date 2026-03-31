const pool = require('../config/db');

async function migrate() {
  try {
    console.log('Migrating chat_messages table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trip_id INT NOT NULL,
        user_id INT NOT NULL,
        role ENUM('user', 'assistant', 'system') NOT NULL,
        message_text TEXT NOT NULL,
        message_data JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (trip_id) REFERENCES trips(trip_id) ON DELETE CASCADE
      )
    `);
    console.log('Migration successful: chat_messages table created.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
