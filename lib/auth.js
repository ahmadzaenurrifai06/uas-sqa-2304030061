import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { query } from './db';
import { AppError } from './errors';

const COOKIE = 'antrian_sesi';
const MAX_AGE = 60 * 60 * 12; // 12 jam
const DUMMY_HASH = bcrypt.hashSync('tidak-dipakai', 10); // supaya waktu respons sama untuk pengguna yang tidak ada

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diisi (minimal 32 karakter).');
  return s;
}
const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url');

function createToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, name: user.name, role: user.role, exp: Date.now() + MAX_AGE * 1000 })
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function getSession() {
  return readToken(cookies().get(COOKIE)?.value);
}

export function requireSession() {
  const s = getSession();
  if (!s) throw new AppError('Sesi berakhir. Silakan masuk lagi.', 401);
  return s;
}

export function setSessionCookie(user) {
  cookies().set(COOKIE, createToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function clearSessionCookie() {
  cookies().delete(COOKIE);
}

// Maksimal 5 percobaan gagal per 15 menit per nama pengguna (PRD bagian 8).
export async function login(username, password) {
  const u = String(username || '').trim().toLowerCase();
  const pw = String(password || '');
  if (!u || !pw) throw new AppError('Isi nama pengguna dan kata sandi.', 400);

  await query(`delete from login_attempts where attempted_at < now() - interval '1 day'`);
  const [{ n }] = await query(
    `select count(*)::int as n from login_attempts
     where lower(username) = $1 and attempted_at > now() - interval '15 minutes'`,
    [u]
  );
  if (n >= 5) throw new AppError('Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.', 429);

  const [user] = await query('select id, name, role, password_hash from users where lower(username) = $1', [u]);
  const match = await bcrypt.compare(pw, user ? user.password_hash : DUMMY_HASH);
  if (!user || !match) {
    await query('insert into login_attempts (username) values ($1)', [u]);
    throw new AppError('Nama pengguna atau kata sandi salah.', 401);
  }
  await query('delete from login_attempts where lower(username) = $1', [u]);
  return user;
}
