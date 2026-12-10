// Konfigurasi bersama untuk semua skrip k6 LaporFasilitas.
// Semua nilai bisa diganti lewat variabel lingkungan: k6 run -e TICKET_URL=http://... smoke.js
import http from 'k6/http';
import { check, fail } from 'k6';

export const TICKET_URL = __ENV.TICKET_URL || 'http://localhost:8001';
export const FACILITY_URL = __ENV.FACILITY_URL || 'http://localhost:8002';
export const NOTIF_URL = __ENV.NOTIF_URL || 'http://localhost:8003';

// Password harus sama dengan SEED_USER_PASSWORD / SEED_ADMIN_PASSWORD di .env
export const USER = {
  username: __ENV.USER_NAME || 'mahasiswa',
  password: __ENV.USER_PASSWORD || 'user-pass-dev',
};
export const ADMIN = {
  username: __ENV.ADMIN_NAME || 'admin',
  password: __ENV.ADMIN_PASSWORD || 'admin-pass-dev',
};

// Data seed facility-service: id 1..5
export const FACILITY_IDS = [1, 2, 3, 4, 5];

export function randomFacilityId() {
  return FACILITY_IDS[Math.floor(Math.random() * FACILITY_IDS.length)];
}

export function authHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

// Login dipanggil di setup(), BUKAN di tiap iterasi: password di-hash dengan
// PBKDF2 100.000 putaran, jadi login sangat memakan CPU dan akan mengaburkan
// hasil uji endpoint lain bila diulang terus-menerus.
export function login(account) {
  const res = http.post(
    `${TICKET_URL}/auth/login`,
    JSON.stringify({ username: account.username, password: account.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'login' } },
  );
  const ok = check(res, {
    'login 200': (r) => r.status === 200,
    'login mengembalikan access_token': (r) => !!r.json('access_token'),
  });
  if (!ok) {
    fail(`Login ${account.username} gagal (status ${res.status}). Periksa password di .env / -e USER_PASSWORD, ADMIN_PASSWORD.`);
  }
  return res.json('access_token');
}

// Pastikan sistem hidup sebelum uji beban dimulai.
export function assertHealthy() {
  const res = http.get(`${TICKET_URL}/health`, { tags: { endpoint: 'health' } });
  if (res.status !== 200) {
    fail(`ticket-service tidak sehat di ${TICKET_URL} (status ${res.status}). Jalankan 'docker compose up' dan tunggu healthy.`);
  }
}
