const pool = require('../config/db');

async function migrate() {
  try {
    console.log('--- Chat V4 Sessions Migration ---');
    
    // 1. Create chat_sessions table
    console.log('Creating chat_sessions table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        session_id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        trip_id INT,
        title VARCHAR(255) NOT NULL,
        last_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX (user_id),
        INDEX (trip_id)
      )
    `);

    // 2. Alter chat_messages to add session_id
    console.log('Altering chat_messages table...');
    try {
      await pool.query('ALTER TABLE chat_messages ADD COLUMN session_id INT');
      console.log('Added session_id column to chat_messages.');
    } catch (e) {
      if (e.code === 'ER_DUP_COLUMN_NAME') {
        console.log('session_id column already exists in chat_messages.');
      } else {
        throw e;
      }
    }

    // 3. Optional: Create initial sessions for existing messages
    console.log('Migrating existing messages to sessions (if any)...');
    const [messages] = await pool.query('SELECT trip_id, user_id FROM chat_messages WHERE session_id IS NULL AND trip_id IS NOT NULL GROUP BY trip_id, user_id');
    
    for (const m of messages) {
       const [trip] = await pool.query('SELECT destination FROM trips WHERE trip_id = ?', [m.trip_id]);
       const title = trip.length > 0 ? `Trip to ${trip[0].destination}` : 'Trip Chat';
       
       const [res] = await pool.query(
         'INSERT INTO chat_sessions (user_id, trip_id, title) VALUES (?, ?, ?)',
         [m.user_id, m.trip_id, title]
       );
       const sessionId = res.insertId;
       
       await pool.query(
         'UPDATE chat_messages SET session_id = ? WHERE trip_id = ? AND user_id = ? AND session_id IS NULL',
         [sessionId, m.trip_id, m.user_id]
       );
    }

    console.log('✅ Migration completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('❌ MIGRATION FAILED:', err.message);
    process.exit(1);
  }
}

migrate();
