# Antrian Klinik

Next.js 14 (App Router) + PostgreSQL (Supabase) + Vercel. Spesifikasi lengkap: `docs/PRD.md`.

## Menjalankan di komputer

1. `npm install`
2. Salin `.env.example` menjadi `.env.local`, isi `DATABASE_URL` (Supabase) dan `SESSION_SECRET`.
3. `npm run db:migrate` — membuat tabel, indeks, dan view.
4. `npm run db:seed -- petugas "SandiKuat123" "Petugas Pendaftaran" operator` — membuat akun petugas.
5. `npm run dev`, buka http://localhost:3000. Panel petugas di `/petugas`, papan di `/papan`.

## Deploy

1. Supabase: buat project (region Singapore), lalu Project Settings > Database > Connection string > **Transaction pooler** (port 6543). Isi password database ke URL tersebut.
2. Jalankan langkah 3 dan 4 di atas sekali dari komputer Anda (mengarah ke database Supabase).
3. Push ke GitHub, lalu di Vercel: Add New > Project > pilih repo.
4. Environment Variables di Vercel: `DATABASE_URL` dan `SESSION_SECRET` (nilai sama dengan `.env.local`).
5. Deploy. `vercel.json` sudah menempatkan fungsi di Singapura (sin1) agar dekat dengan database.

## Catatan

- "Hari ini" dihitung lewat fungsi SQL `today_wib()` (Asia/Jakarta), tidak bergantung zona waktu server.
- Semua tabel memakai RLS tanpa policy: API publik Supabase tidak bisa membaca data. Aplikasi mengakses database lewat koneksi Postgres dari server.

## Cara Menjalankan (Lokal)

1. Pasang dependensi: `npm install`
2. Salin `.env.example` menjadi `.env.local`, lalu isi nilainya.
3. Siapkan database: `node scripts/migrate.mjs`, lalu `node scripts/seed.mjs`
4. Jalankan aplikasi: `npm run dev`
5. Buka `http://localhost:3000`