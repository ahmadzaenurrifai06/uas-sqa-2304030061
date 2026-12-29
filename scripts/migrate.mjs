import dotenv from 'dotenv';
import fs from 'node:fs';
import pg from 'pg';
dotenv.config({ path: '.env.local' });
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
try {
  await pool.query(fs.readFileSync('db/schema.sql', 'utf8'));
  console.log('Skema berhasil diterapkan.');
} catch (e) {
  console.error('Gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
