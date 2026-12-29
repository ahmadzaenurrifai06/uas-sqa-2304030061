import crypto from 'node:crypto';
import { query, tx } from './db';
import { AppError } from './errors';

const DEFAULTS = { clinic_name: 'Klinik Sehat Sentosa', avg_service_minutes: 10, daily_quota: null };
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa I, O, 0, 1 agar tidak membingungkan
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

/* ---------- util ---------- */

// PRD 6.7: "Budi Santoso" -> "Budi S."
export function shortName(full) {
  const parts = String(full).trim().split(/\s+/);
  return parts.length < 2 ? parts[0] : `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

function cleanName(v) {
  const s = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (s.length < 2) throw new AppError('Nama pasien wajib diisi (minimal 2 huruf).', 400);
  if (s.length > 80) throw new AppError('Nama terlalu panjang (maksimal 80 karakter).', 400);
  return s;
}

function cleanPhone(v) {
  const s = String(v ?? '').replace(/[\s-]/g, '');
  if (!s) return null;
  if (!/^\+?\d{8,15}$/.test(s)) throw new AppError('Nomor HP tidak valid. Contoh: 081234567890.', 400);
  return s;
}

export async function getSettings() {
  try {
    const [s] = await query('select clinic_name, avg_service_minutes, daily_quota from settings where id = 1');
    return s ?? DEFAULTS;
  } catch (e) {
    console.error('getSettings gagal:', e.message);
    return DEFAULTS;
  }
}

export async function updateSettings(input) {
  const clinic = String(input.clinic_name ?? '').trim();
  const avg = Number(input.avg_service_minutes);
  const quotaRaw = String(input.daily_quota ?? '').trim();
  const quota = quotaRaw === '' ? null : Number(quotaRaw);
  if (!clinic || clinic.length > 80) throw new AppError('Nama klinik wajib diisi (maksimal 80 karakter).', 400);
  if (!Number.isInteger(avg) || avg < 1 || avg > 120) throw new AppError('Rata-rata waktu periksa harus 1 sampai 120 menit.', 400);
  if (quota !== null && (!Number.isInteger(quota) || quota < 1)) throw new AppError('Kuota harus berupa bilangan bulat positif, atau kosongkan.', 400);
  await query('update settings set clinic_name = $1, avg_service_minutes = $2, daily_quota = $3 where id = 1', [clinic, avg, quota]);
  return getSettings();
}

/* ---------- pasien ---------- */

export async function takeTicket({ name, phone, source = 'pasien', actorId = null }) {
  const patient = cleanName(name);
  const hp = cleanPhone(phone);
  return tx(async (q) => {
    // Atomik (PRD 6.1). Baris penghitung terkunci sampai transaksi selesai, jadi dua pasien tidak bisa dapat nomor kembar.
    const [c] = await q(
      `insert into queue_counters (queue_date, last_number) values (today_wib(), 1)
       on conflict (queue_date) do update set last_number = queue_counters.last_number + 1
       returning last_number`
    );
    // Kuota (PRD 6.2): yang dibatalkan tidak dihitung. Bila ditolak, transaksi dibatalkan sehingga nomor tidak terpakai.
    const [st] = await q('select daily_quota from settings where id = 1');
    if (st?.daily_quota) {
      const [u] = await q(`select count(*)::int as n from tickets where queue_date = today_wib() and status <> 'batal'`);
      if (u.n >= st.daily_quota) {
        throw new AppError('Kuota pasien hari ini sudah terpenuhi. Silakan coba lagi besok atau hubungi petugas pendaftaran.', 409);
      }
    }
    for (let i = 0; i < 5; i++) {
      const rows = await q(
        `insert into tickets (queue_date, number, code, patient_name, phone, source)
         values (today_wib(), $1, $2, $3, $4, $5)
         on conflict (code) do nothing
         returning id, code, number`,
        [c.last_number, newCode(), patient, hp, source]
      );
      if (rows[0]) {
        await q(`insert into ticket_events (ticket_id, action, actor_id) values ($1, 'ambil', $2)`, [rows[0].id, actorId]);
        return rows[0];
      }
    }
    throw new AppError('Gagal membuat kode tiket. Silakan coba lagi.', 500);
  });
}

// PRD 6.5: hanya selama masih "menunggu".
export async function cancelTicket(code) {
  const c = String(code ?? '').trim().toUpperCase();
  return tx(async (q) => {
    const [t] = await q(
      `update tickets set status = 'batal', closed_at = now()
       where code = $1 and queue_date = today_wib() and status = 'menunggu' returning id, number`,
      [c]
    );
    if (!t) throw new AppError('Antrean tidak bisa dibatalkan karena sudah dipanggil, sudah ditutup, atau bukan untuk hari ini.', 409);
    await q(`insert into ticket_events (ticket_id, action, actor_id) values ($1, 'batal', null)`, [t.id]);
    return { number: t.number };
  });
}

/* ---------- baca data ---------- */

// Data publik: nama hanya disingkat (PRD 6.7).
export async function getBoard() {
  const [settings, [active], next, [counts]] = await Promise.all([
    getSettings(),
    query(`select id, number, patient_name, status, call_count from tickets
           where queue_date = today_wib() and status in ('dipanggil', 'dilayani') limit 1`),
    query(`select number, patient_name from tickets
           where queue_date = today_wib() and status = 'menunggu' order by number limit 4`),
    query('select * from v_antrean_hari_ini'),
  ]);
  return {
    clinicName: settings.clinic_name,
    avgMinutes: settings.avg_service_minutes,
    dailyQuota: settings.daily_quota,
    counts,
    estimateMinutes: counts.menunggu * settings.avg_service_minutes, // PRD 6.6
    current: active
      ? { id: active.id, number: active.number, name: shortName(active.patient_name), status: active.status, callCount: active.call_count }
      : null,
    next: next.map((t) => ({ number: t.number, name: shortName(t.patient_name) })),
    serverTime: new Date().toISOString(),
  };
}

export async function getTicketStatus(code, avgMinutes) {
  const c = String(code ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(c)) return null;
  const [t] = await query(
    `select number, patient_name, status, call_count, created_at, (queue_date = today_wib()) as is_today
     from tickets where code = $1`,
    [c]
  );
  if (!t) return null;
  const [{ ahead }] = await query(
    `select count(*)::int as ahead from tickets
     where queue_date = today_wib() and status = 'menunggu' and number < $1`,
    [t.number]
  );
  const waiting = t.status === 'menunggu' && t.is_today;
  return {
    code: c,
    number: t.number,
    name: t.patient_name, // nama lengkap hanya untuk pemilik kode
    status: t.status,
    callCount: t.call_count,
    createdAt: t.created_at,
    isToday: t.is_today,
    ahead: waiting ? ahead : null,
    estimateMinutes: waiting ? ahead * avgMinutes : null,
  };
}

export async function getStaffOverview() {
  const [settings, counts, list] = await Promise.all([
    getSettings(),
    query('select * from v_antrean_hari_ini').then((r) => r[0]),
    query(
      `select t.id, t.number, t.patient_name, t.phone, t.source, t.status, t.call_count,
              t.created_at, t.called_at, u.name as handler
       from tickets t left join users u on u.id = t.handled_by
       where t.queue_date = today_wib() order by t.number`
    ),
  ]);
  const active = list.find((t) => t.status === 'dipanggil' || t.status === 'dilayani') ?? null;
  return { settings, counts, list, active, estimateMinutes: counts.menunggu * settings.avg_service_minutes };
}

/* ---------- aksi petugas ---------- */

// PRD 6.3: menutup pasien aktif otomatis. Bila dua petugas menekan bersamaan, indeks unik menolak yang kedua.
export async function callNext(actorId) {
  try {
    return await tx(async (q) => {
      const [next] = await q(
        `select id from tickets where queue_date = today_wib() and status = 'menunggu'
         order by number limit 1 for update skip locked`
      );
      if (!next) throw new AppError('Tidak ada pasien yang menunggu.', 409);
      const closed = await q(
        `update tickets set status = 'selesai', closed_at = now()
         where queue_date = today_wib() and status in ('dipanggil', 'dilayani') returning id`
      );
      for (const t of closed) {
        await q(`insert into ticket_events (ticket_id, action, actor_id) values ($1, 'selesai_otomatis', $2)`, [t.id, actorId]);
      }
      const [t] = await q(
        `update tickets set status = 'dipanggil', call_count = 1, called_at = now(), handled_by = $2
         where id = $1 returning id, number`,
        [next.id, actorId]
      );
      await q(`insert into ticket_events (ticket_id, action, actor_id) values ($1, 'panggil', $2)`, [t.id, actorId]);
      return { number: t.number };
    });
  } catch (e) {
    if (e.code === '23505') throw new AppError('Petugas lain baru saja memanggil pasien. Muat ulang lalu coba lagi.', 409);
    throw e;
  }
}

async function act(actorId, { sql, action, fail }) {
  return tx(async (q) => {
    const [t] = await q(sql, [actorId]);
    if (!t) throw new AppError(fail, 409);
    await q(`insert into ticket_events (ticket_id, action, actor_id) values ($1, $2, $3)`, [t.id, action, actorId]);
    return { number: t.number };
  });
}

const HARI_INI = `queue_date = today_wib()`;

export const recall = (actorId) =>
  act(actorId, {
    action: 'panggil_ulang',
    fail: 'Tidak ada pasien yang sedang dipanggil.',
    sql: `update tickets set call_count = call_count + 1, called_at = now(), handled_by = $1
          where ${HARI_INI} and status = 'dipanggil' returning id, number`,
  });

export const startServing = (actorId) =>
  act(actorId, {
    action: 'layani',
    fail: 'Hanya pasien yang sedang dipanggil yang bisa dimulai pemeriksaannya.',
    sql: `update tickets set status = 'dilayani', served_at = now(), handled_by = $1
          where ${HARI_INI} and status = 'dipanggil' returning id, number`,
  });

export const finish = (actorId) =>
  act(actorId, {
    action: 'selesai',
    fail: 'Tidak ada pasien aktif yang bisa diselesaikan.',
    sql: `update tickets set status = 'selesai', closed_at = now(), handled_by = $1
          where ${HARI_INI} and status in ('dipanggil', 'dilayani') returning id, number`,
  });

export const skip = (actorId) =>
  act(actorId, {
    action: 'lewati',
    fail: 'Tidak ada pasien aktif yang bisa ditandai tidak hadir.',
    sql: `update tickets set status = 'dilewati', closed_at = now(), handled_by = $1
          where ${HARI_INI} and status in ('dipanggil', 'dilayani') returning id, number`,
  });
