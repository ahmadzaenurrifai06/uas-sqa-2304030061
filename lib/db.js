import pg from 'pg';

const g = globalThis;
export const pool =
  g.__antrianPool ??
  (g.__antrianPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  }));

// Query tunggal. "Hari ini" dihitung di SQL lewat today_wib(), jadi tidak bergantung zona waktu server.
export async function query(sql, params) {
  const res = await pool.query(sql, params);
  return res.rows;
}

// Transaksi. Zona waktu diset per transaksi (aman untuk pooler Supabase mode transaksi).
export async function tx(fn) {
  const client = await pool.connect();
  const q = async (sql, params) => (await client.query(sql, params)).rows;
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL TIME ZONE 'Asia/Jakarta'");
    const out = await fn(q);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    throw e;
  } finally {
    client.release();
  }
}
