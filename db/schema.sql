-- Skema Aplikasi Antrian Klinik (PostgreSQL / Supabase). Aman dijalankan berulang.

-- "Hari ini" selalu mengikuti Asia/Jakarta (PRD 6.8), apa pun zona waktu server.
create or replace function today_wib() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create table if not exists settings (
  id                  smallint primary key default 1 check (id = 1),
  clinic_name         text not null default 'Klinik Sehat Sentosa' check (length(trim(clinic_name)) > 0),
  avg_service_minutes smallint not null default 10 check (avg_service_minutes between 1 and 120),
  daily_quota         int check (daily_quota is null or daily_quota > 0)
);
insert into settings (id) values (1) on conflict (id) do nothing;

create table if not exists users (
  id            bigserial primary key,
  name          text not null,
  username      text not null,
  password_hash text not null,
  role          text not null default 'operator' check (role in ('operator', 'dokter')),
  created_at    timestamptz not null default now()
);
create unique index if not exists uq_users_username on users (lower(username));

create table if not exists queue_counters (
  queue_date  date primary key,
  last_number int not null default 0 check (last_number >= 0)
);

create table if not exists tickets (
  id           bigserial primary key,
  queue_date   date not null default today_wib(),
  number       int not null check (number > 0),
  code         text not null unique,
  patient_name text not null,
  phone        text,
  source       text not null default 'pasien' check (source in ('pasien', 'operator')),
  status       text not null default 'menunggu'
               check (status in ('menunggu', 'dipanggil', 'dilayani', 'selesai', 'dilewati', 'batal')),
  call_count   smallint not null default 0,
  called_at    timestamptz,
  served_at    timestamptz,
  closed_at    timestamptz,
  handled_by   bigint references users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint uq_tickets_nomor unique (queue_date, number)
);
-- PRD 6.3: paling banyak satu pasien aktif per tanggal, ditegakkan oleh database.
create unique index if not exists uq_tickets_satu_aktif
  on tickets (queue_date) where status in ('dipanggil', 'dilayani');
create index if not exists idx_tickets_hari on tickets (queue_date, status, number);

create table if not exists ticket_events (
  id         bigserial primary key,
  ticket_id  bigint not null references tickets (id) on delete cascade,
  action     text not null check (action in
             ('ambil', 'panggil', 'panggil_ulang', 'layani', 'selesai', 'selesai_otomatis', 'lewati', 'batal')),
  actor_id   bigint references users (id) on delete set null,   -- NULL = pasien
  created_at timestamptz not null default now()
);
create index if not exists idx_events_ticket on ticket_events (ticket_id);

create table if not exists login_attempts (
  id           bigserial primary key,
  username     text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists idx_login_attempts on login_attempts (lower(username), attempted_at);

create or replace view v_antrean_hari_ini with (security_invoker = true) as
select count(*)::int                                                  as total,
       (count(*) filter (where status = 'menunggu'))::int             as menunggu,
       (count(*) filter (where status in ('dipanggil', 'dilayani')))::int as aktif,
       (count(*) filter (where status = 'selesai'))::int              as selesai,
       (count(*) filter (where status = 'dilewati'))::int             as dilewati,
       (count(*) filter (where status = 'batal'))::int                as batal
from tickets
where queue_date = today_wib();

-- RLS menyala tanpa policy: API publik Supabase (anon key) tidak bisa membaca apa pun.
-- Aplikasi memakai koneksi Postgres langsung dari server, jadi tidak terpengaruh.
alter table settings       enable row level security;
alter table users          enable row level security;
alter table queue_counters enable row level security;
alter table tickets        enable row level security;
alter table ticket_events  enable row level security;
alter table login_attempts enable row level security;
