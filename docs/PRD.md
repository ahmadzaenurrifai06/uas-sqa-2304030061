# PRD: Aplikasi Antrian Klinik
Status: **DRAF v0.1**, untuk didiskusikan

## 1. Latar belakang
Klinik pratama dan praktik dokter masih memakai antrean manual: pasien datang pagi, mengambil
nomor, lalu menunggu satu sampai tiga jam tanpa tahu kapan dipanggil. Petugas pendaftaran
menghabiskan waktu menjawab pertanyaan "masih lama tidak?", dan pasien menumpuk di ruang tunggu
meski gilirannya masih jauh.

Yang dijual aplikasi ini bukan "nomor antrean", melainkan **kepastian**: pasien tahu nomor berapa
yang sedang dipanggil dan kira-kira berapa lama lagi, tanpa harus duduk menunggu di klinik.

## 2. Tujuan
- Pasien bisa mengambil nomor dan memantau antrean dari ponsel sendiri.
- Petugas memanggil pasien berikutnya cukup dengan satu tombol.
- Ruang tunggu punya papan antrean yang terbaca dari jauh.
- Klinik punya catatan harian: berapa pasien dilayani dan berapa yang tidak hadir.

## 3. Pengguna
| Peran | Kebutuhan |
|---|---|
| Pasien / pengantar | Ambil nomor, lihat nomor yang dipanggil dan perkiraan tunggu, batalkan antrean |
| Petugas pendaftaran | Buat nomor untuk pasien walk-in, panggil pasien, tandai tidak hadir |
| Dokter | Memanggil pasien berikutnya dari ruang periksa, menandai selesai |
| Pemilik klinik | Melihat rekap sederhana hari ini |

Dokter dan petugas memakai panel yang sama; peran disimpan di tabel `users` untuk pembedaan di fase berikutnya.

## 4. Ruang lingkup MVP
| # | Fitur | Keterangan |
|---|---|---|
| F1 | Halaman utama | Penjelasan singkat dan tiga pintu masuk: ambil nomor, papan, petugas |
| F2 | Ambil nomor | Pasien mengisi nama (HP opsional), langsung mendapat nomor dan kode tiket |
| F3 | Kartu tiket | Nomor pasien, nomor yang sedang dipanggil, sisa antrean, perkiraan menit |
| F4 | Papan antrean | Layar ruang tunggu: nomor dipanggil, empat nomor berikutnya, panggilan suara |
| F5 | Panel petugas | Panggil berikutnya, panggil ulang, mulai diperiksa, selesai, tidak hadir |
| F6 | Pasien walk-in | Petugas membuatkan nomor untuk pasien yang datang tanpa ponsel |
| F7 | Rekap harian | Total, menunggu, selesai, tidak hadir, serta daftar antrean hari ini |
| F8 | Pengaturan | Nama klinik, rata-rata waktu periksa, kuota pasien per hari |

**Di luar lingkup:** rekam medis, resep dan apotek, tagihan dan BPJS, jadwal praktik per sesi,
reservasi jam, banyak poli atau cabang, telemedicine, penilaian dokter, notifikasi WhatsApp.

## 5. Alur utama
1. **Pasien ambil nomor** — isi nama → nomor keluar → simpan kode tiket → pantau halaman status.
2. **Pasien walk-in** — petugas memasukkan nama di panel → nomor keluar → dibacakan atau dicetak.
3. **Memanggil** — petugas menekan *Panggil berikutnya* → papan antrean dan kartu pasien ikut berubah.
4. **Menutup** — petugas menandai *Selesai* atau *Tidak hadir* setelah pasien ditangani.

## 6. Aturan bisnis

**6.1 Penomoran.** Nomor urut dimulai dari 1 setiap hari dan diberikan dari tabel `queue_counters`,
satu baris per tanggal, lewat `INSERT ... ON CONFLICT DO UPDATE` yang bersifat atomik. Nomor
**tidak boleh** dihitung dengan `SELECT MAX(number) + 1`: dua pasien yang menekan tombol pada saat
yang sama akan mendapat nomor kembar.

**6.2 Kuota harian.** Bila kuota diisi dan sudah terpenuhi, pengambilan nomor ditolak dengan pesan
yang jelas. Antrean yang dibatalkan tidak dihitung sebagai pemakaian kuota. Kuota kosong berarti
tanpa batas.

**6.3 Satu pasien aktif.** Hanya boleh ada satu nomor berstatus `dipanggil` atau `dilayani` per
tanggal. Menekan *Panggil berikutnya* otomatis menutup pasien aktif sebelumnya sebagai `selesai`.
Aturan ini ditegakkan database lewat partial unique index `uq_tickets_satu_aktif`, bukan hanya oleh
kode aplikasi — kalau dua petugas menekan tombol bersamaan, yang kedua ditolak dan diminta mengulang.

**6.4 Tidak hadir.** Pasien yang sudah dipanggil tetapi tidak datang ditandai `dilewati` oleh
petugas, dianjurkan setelah dipanggil dua kali. Sistem tidak melewatkan pasien secara otomatis:
keputusan itu milik petugas, dan setiap aksi tercatat di `ticket_events`.

**6.5 Pembatalan.** Pasien boleh membatalkan antreannya sendiri selama statusnya masih `menunggu`.
Nomor yang sudah dibatalkan tidak dipakai ulang.

**6.6 Perkiraan waktu.** Perkiraan = jumlah antrean di depan × rata-rata waktu periksa dari
pengaturan. Sengaja memakai angka tetap, bukan prediksi dari data historis — perbaikan itu masuk
fase berikutnya setelah ada data nyata.

**6.7 Nama di papan antrean.** Papan terbaca semua pengunjung, jadi nama disingkat menjadi nama
depan dan inisial ("Budi Santoso" → "Budi S."). Nama lengkap hanya muncul di panel petugas dan di
kartu tiket pasien sendiri.

**6.8 Tanggal dan zona waktu.** "Hari ini" mengikuti `Asia/Jakarta`, diset di setiap koneksi
database. Server Vercel dan Supabase berjalan di UTC; tanpa pengaturan ini antrean akan berganti
hari pukul 07.00 WIB, di tengah jam praktik.

## 7. Status antrean
```mermaid
stateDiagram-v2
    [*] --> menunggu : pasien ambil nomor
    menunggu --> dipanggil : petugas panggil
    menunggu --> batal : pasien batalkan
    dipanggil --> dilayani : pasien masuk ruang periksa
    dipanggil --> dilewati : pasien tidak hadir
    dipanggil --> selesai : langsung ditutup
    dilayani --> selesai : pemeriksaan selesai
    dilayani --> dilewati : pasien pergi
    selesai --> [*]
    dilewati --> [*]
    batal --> [*]
```

Perpindahan status hanya boleh lewat aksi di atas. Percobaan lain (mis. menandai selesai padahal
tidak ada pasien aktif) ditolak dengan pesan, bukan diam-diam diabaikan.

## 8. Kebutuhan non-fungsional
- **Penyegaran**: papan antrean dan kartu pasien mengambil data ulang setiap 5 detik lewat
  `/api/status`. WebSocket belum diperlukan untuk satu klinik; pakai bila nanti dipakai banyak poli.
- **Layar**: kartu pasien mobile-first; papan antrean dirancang untuk TV (huruf besar, kontras tinggi).
- **Jaringan putus**: bila permintaan gagal, tampilan terakhir dipertahankan dan dicoba lagi pada
  interval berikutnya, bukan menampilkan layar kosong.
- **Keamanan**: kata sandi petugas disimpan sebagai hash bcrypt; cookie sesi ditandatangani HMAC,
  `HttpOnly`; maksimal 5 percobaan masuk gagal per 15 menit; halaman pasien tidak perlu login.
- **Jejak audit**: setiap panggilan, pelewatan, dan pembatalan tercatat beserta pelakunya. Aksi
  "lewati" rawan disalahgunakan, jadi harus bisa ditelusuri.
- **Suara**: panggilan suara memakai Web Speech API bawaan browser, tanpa biaya layanan tambahan,
  dan harus dinyalakan sekali lewat tombol karena browser melarang audio otomatis.

## 9. Relasi antar tabel (ERD)
Skema lengkap ada di `db/schema.sql`. **ERD lengkap** — semua kolom, tipe, kunci, kardinalitas,
dan daftar batasan — ada di `docs/erd.png`; sumbernya `docs/erd.dot`, render ulang dengan
`dot -Tpng -Gdpi=150 docs/erd.dot -o docs/erd.png`. Versi ringkasnya:

```mermaid
erDiagram
    TICKETS ||--o{ TICKET_EVENTS : "1 : N"
    USERS ||--o{ TICKETS : "ditangani"
    USERS ||--o{ TICKET_EVENTS : "pelaku"
    QUEUE_COUNTERS {
        date queue_date
        int last_number
    }
    SETTINGS {
        int id
        text clinic_name
        smallint avg_service_minutes
        int daily_quota
    }
```

`tickets` = nomor antrean, `ticket_events` = jejak audit, `queue_counters` = penghitung nomor per
tanggal (dihubungkan lewat `queue_date`, bukan foreign key), `settings` = satu baris pengaturan
klinik, `login_attempts` = pembatas percobaan masuk. Ringkasan harian dihitung lewat view
`v_antrean_hari_ini`, tidak disimpan sebagai tabel.

Rancangan tampilan sebelum dikoding ada di `prototype/index.html` (satu berkas, tanpa database,
bisa dibuka langsung di browser), dan hasil jadinya di `docs/screenshot/`.

## 10. Pertanyaan untuk diskusi
1. Kalau klinik punya dua ruang periksa, tetap satu antrean bersama atau nomor dipisah per ruang?
   Aturan 6.3 sekarang mengandaikan satu antrean bersama.
2. Di bawah pemanggilan bersamaan, urutan FIFO bisa meleset satu nomor (nomor yang terkunci petugas
   lain dilewati sementara). Apakah itu bisa diterima, atau perlu antrean dikunci penuh?
3. Perlukah notifikasi WhatsApp saat nomor sudah dekat? Ada biaya gateway dan integrasi tambahan.
4. Perlukah prioritas untuk lansia, balita, dan ibu hamil di fase 2, dan siapa yang berhak menandai?
5. Apakah rekap harian perlu disimpan per bulan untuk laporan pemilik klinik?
