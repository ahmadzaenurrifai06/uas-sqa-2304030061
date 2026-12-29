// Pemakaian: npm run db:seed -- <username> <kata-sandi> "<Nama Lengkap>" [operator|dokter]
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import pg from 'pg';
dotenv.config({ path: '.env.local' });
const [username, password, name, role = 'operator'] = process.argv.slice(2);
if (!username || !password || !name || !['operator', 'dokter'].includes(role)) {
  console.error('Pemakaian: npm run db:seed -- <username> <kata-sandi> "<Nama Lengkap>" [operator|dokter]');
  process.exit(1);
}
if (password.length < 8) { console.error('Kata sandi minimal 8 karakter.'); process.exit(1); }
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
try {
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `insert into users (name, username, password_hash, role) values ($1, $2, $3, $4)
     on conflict (lower(username)) do update set name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`,
    [name, username, hash, role]
  );
  console.log(`Pengguna "${username}" (${role}) siap dipakai.`);
} catch (e) {
  console.error('Gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
