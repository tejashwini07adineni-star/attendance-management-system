const { Pool } = require('pg');
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'attendance_db',
  password: 'postgres',
  port: 5432,
});

async function run() {
  try {
    const res = await pool.query('SELECT table_name FROM information_schema.tables WHERE table_schema = \'public\'');
    console.log('Tables:', res.rows.map(r => r.table_name));
    
    for (const table of ['users', 'students', 'faculty', 'departments', 'subjects', 'sections', 'classrooms']) {
      try {
        const countRes = await pool.query(`SELECT COUNT(*) FROM ${table}`);
        console.log(`${table} count: ${countRes.rows[0].count}`);
        
        const sample = await pool.query(`SELECT * FROM ${table} LIMIT 1`);
        console.log(`${table} sample:`, sample.rows[0]);
      } catch (e) {
        console.log(`Error on ${table}:`, e.message);
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
run();
