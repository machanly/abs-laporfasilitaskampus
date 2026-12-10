// Smoke test: 1 pengguna virtual, 1 iterasi. Memastikan seluruh alur fungsional hidup
// sebelum uji beban dijalankan (login, facility, tiket, otorisasi, event ke notifikasi).
//
// Jalankan: k6 run k6/smoke.js
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import {
  TICKET_URL, FACILITY_URL, NOTIF_URL, USER, ADMIN,
  login, authHeaders, randomFacilityId,
} from './lib/config.js';

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    checks: ['rate==1'], // smoke test: semua pemeriksaan harus lulus
    http_req_duration: ['p(95)<2000'],
  },
};

const json = { headers: { 'Content-Type': 'application/json' } };

export default function () {
  group('health', () => {
    for (const [name, url] of [['ticket', TICKET_URL], ['facility', FACILITY_URL], ['notification', NOTIF_URL]]) {
      const r = http.get(`${url}/health`);
      check(r, { [`${name}-service health 200`]: (x) => x.status === 200 });
    }
  });

  const userToken = login(USER);
  const adminToken = login(ADMIN);

  group('facility-service', () => {
    const list = http.get(`${FACILITY_URL}/facilities`);
    check(list, {
      'GET /facilities 200': (r) => r.status === 200,
      'ada 5 fasilitas seed': (r) => r.json().length >= 5,
    });
    const one = http.get(`${FACILITY_URL}/facilities/1`);
    check(one, { 'GET /facilities/1 200': (r) => r.status === 200 });
    const missing = http.get(`${FACILITY_URL}/facilities/99999`);
    check(missing, {
      'fasilitas tak ada -> 404': (r) => r.status === 404,
      'kode ERR-FAC-001': (r) => r.json('code') === 'ERR-FAC-001',
    });
  });

  let ticketId;
  group('tiket: alur pengguna', () => {
    const created = http.post(
      `${TICKET_URL}/tickets`,
      JSON.stringify({ facility_id: randomFacilityId(), description: 'Smoke test k6: perangkat rusak' }),
      { headers: authHeaders(userToken) },
    );
    check(created, {
      'POST /tickets 201': (r) => r.status === 201,
      'status awal open': (r) => r.json('status') === 'open',
      'reporter = mahasiswa': (r) => r.json('reporter') === USER.username,
    });
    ticketId = created.json('id');

    check(http.get(`${TICKET_URL}/tickets/${ticketId}`, { headers: authHeaders(userToken) }), {
      'GET /tickets/{id} 200': (r) => r.status === 200,
    });
    check(http.get(`${TICKET_URL}/tickets?status=open`, { headers: authHeaders(userToken) }), {
      'GET /tickets?status=open 200': (r) => r.status === 200,
    });
  });

  group('tiket: kasus negatif', () => {
    check(http.post(`${TICKET_URL}/tickets`, JSON.stringify({ facility_id: 1, description: 'tanpa token' }), json), {
      'tanpa token -> 401': (r) => r.status === 401,
      'kode ERR-AUTH-001': (r) => r.json('code') === 'ERR-AUTH-001',
    });
    check(http.post(
      `${TICKET_URL}/auth/login`,
      JSON.stringify({ username: USER.username, password: 'salah-total' }), json,
    ), { 'password salah -> 401': (r) => r.status === 401 });

    check(http.post(
      `${TICKET_URL}/tickets`,
      JSON.stringify({ facility_id: 99999, description: 'fasilitas tidak ada' }),
      { headers: authHeaders(userToken) },
    ), {
      'fasilitas tak ada -> 404': (r) => r.status === 404,
      'kode ERR-FAC-001 (ticket)': (r) => r.json('code') === 'ERR-FAC-001',
    });
    check(http.post(
      `${TICKET_URL}/tickets`,
      JSON.stringify({ facility_id: 1, description: 'ab' }),
      { headers: authHeaders(userToken) },
    ), {
      'deskripsi terlalu pendek -> 422': (r) => r.status === 422,
      'kode ERR-VAL-001': (r) => r.json('code') === 'ERR-VAL-001',
    });
    check(http.patch(
      `${TICKET_URL}/tickets/${ticketId}/status`,
      JSON.stringify({ status: 'resolved' }),
      { headers: authHeaders(userToken) },
    ), {
      'user ubah status -> 403': (r) => r.status === 403,
      'kode ERR-AUTH-003': (r) => r.json('code') === 'ERR-AUTH-003',
    });
    check(http.get(`${TICKET_URL}/tickets/99999999`, { headers: authHeaders(adminToken) }), {
      'tiket tak ada -> 404': (r) => r.status === 404,
    });
  });

  group('admin menyelesaikan tiket -> event -> notifikasi', () => {
    const patched = http.patch(
      `${TICKET_URL}/tickets/${ticketId}/status`,
      JSON.stringify({ status: 'resolved' }),
      { headers: authHeaders(adminToken) },
    );
    check(patched, {
      'admin PATCH 200': (r) => r.status === 200,
      'status resolved': (r) => r.json('status') === 'resolved',
    });

    // Consumer RabbitMQ bersifat asinkron; beri waktu singkat lalu cari notifikasinya.
    let found = false;
    for (let i = 0; i < 10 && !found; i++) {
      sleep(0.5);
      const notifs = http.get(`${NOTIF_URL}/notifications`);
      found = notifs.status === 200 && notifs.json().some((n) => n.ticket_id === ticketId);
    }
    check(found, { 'notifikasi untuk tiket muncul (<=5 detik)': (f) => f === true });
  });
}
