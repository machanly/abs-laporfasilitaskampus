// Uji tekanan (stress test): beban dinaikkan bertahap sampai sistem mulai melambat atau gagal,
// untuk mencari titik jenuh. Total sekitar 5 menit.
//
// Catatan: ticket-service berjalan dengan 1 proses uvicorn dan SQLite, jadi titik jenuh yang
// terlihat adalah milik konfigurasi docker compose bawaan, bukan batas desain aplikasi.
//
// Jalankan: k6 run --summary-export=k6/results/stress.json k6/stress.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import {
  TICKET_URL, FACILITY_URL, USER,
  login, authHeaders, randomFacilityId, assertHealthy,
} from './lib/config.js';

const ticketsCreated = new Counter('tickets_created');

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m', target: 30 },
    { duration: '1m', target: 60 },
    { duration: '1m', target: 100 },
    { duration: '1m', target: 100 }, // tahan di puncak
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    // Berhenti otomatis bila lebih dari 20% request gagal, supaya tidak menghajar sistem tanpa guna.
    http_req_failed: [{ threshold: 'rate<0.20', abortOnFail: true, delayAbortEval: '30s' }],
    http_req_duration: ['p(95)<3000'],
    'http_req_duration{endpoint:create_ticket}': ['p(95)<5000'],
  },
};

export function setup() {
  assertHealthy();
  return { userToken: login(USER) };
}

export default function (data) {
  const headers = authHeaders(data.userToken);
  const roll = Math.random();

  if (roll < 0.6) {
    const res = http.get(`${TICKET_URL}/tickets`, { headers, tags: { endpoint: 'list_tickets' } });
    check(res, { 'GET /tickets 200': (r) => r.status === 200 });
  } else if (roll < 0.8) {
    const res = http.get(`${FACILITY_URL}/facilities`, { tags: { endpoint: 'list_facilities' } });
    check(res, { 'GET /facilities 200': (r) => r.status === 200 });
  } else {
    const res = http.post(
      `${TICKET_URL}/tickets`,
      JSON.stringify({ facility_id: randomFacilityId(), description: `Uji tekanan k6 VU ${__VU}` }),
      { headers, tags: { endpoint: 'create_ticket' } },
    );
    if (check(res, { 'POST /tickets 201': (r) => r.status === 201 })) ticketsCreated.add(1);
  }
  sleep(0.5 + Math.random() * 0.5);
}
