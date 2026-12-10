// PostgreSQL connection. Settings come from the standard PG* environment variables.
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PGHOST || 'db',
  user: process.env.PGUSER || 'shortlink',
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE || 'shortlink',
  max: 5,
});
// Without this handler, a database restart kills the whole API: an idle connection
// errors out and Node treats the unhandled 'error' event as fatal. The pool reconnects on the next query.
pool.on('error', (e) => console.error('postgres:', e.message));

async function migrate() {
  await pool.query(`CREATE TABLE IF NOT EXISTS links (
    code       text PRIMARY KEY,
    url        text NOT NULL,
    clicks     bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
}

module.exports = { pool, migrate };
