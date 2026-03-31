const pool = require('../config/db');
const fs = require('fs');

async function migrate() {
  const log = (msg) => {
    console.log(msg);
    fs.appendFileSync('migration.log', msg + '\n');
  };

  try {
    log('Starting migration at ' + new Date().toISOString());
    log('Attempting to create chat_messages table...');
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trip_id INT NOT NULL,
        user_id INT NOT NULL,
        role ENUM('user', 'assistant', 'system') NOT NULL,
        message_text TEXT NOT NULL,
        message_data JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (trip_id),
        INDEX (user_id)
      )
    `);
    
    log('Migration successful: chat_messages table created.');
    process.exit(0);
  } catch (err) {
    log('Migration failed with error: ' + err.message);
    log('Full error: ' + JSON.stringify(err, null, 2));
    process.exit(1);
  }
}

migrate();
