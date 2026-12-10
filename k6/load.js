// Uji beban (load test): beban realistis dan stabil, 1 menit.
//
// Campuran lalu lintas (berjalan bersamaan):
//   readers   : 0 -> 20 VU, GET /tickets, GET /facilities, GET /tickets/{id}   (pengguna membaca)
//   reporters : 5 VU, POST /tickets                                            (pengguna melapor)
//   resolver  : 1 VU, admin membuat tiket lalu PATCH status=resolved           (admin menutup; memicu event RabbitMQ)
//
// Jalankan:
//   k6 run k6/load.js
//   k6 run -e PROFILE=baseline k6/load.js    # versi paling sederhana: 20 VU, 30 detik, GET /tickets saja
//   k6 run --summary-export=k6/results/load.json k6/load.js
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import {
  TICKET_URL, FACILITY_URL, USER, ADMIN,
  login, authHeaders, randomFacilityId, assertHealthy,
} from './lib/config.js';

const ticketsCreated = new Counter('tickets_created');
// Naik bila facility-service mati/lambat dan fallback dipakai (facility_verified=false).
const ticketsUnverified = new Counter('tickets_unverified_fallback');

const baseline = __ENV.PROFILE === 'baseline';

const scenarios = baseline
  ? {
      baseline: { executor: 'constant-vus', vus: 20, duration: '30s', exec: 'baselineList' },
    }
  : {
      readers: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
          { duration: '10s', target: 20 },
          { duration: '40s', target: 20 },
          { duration: '10s', target: 0 },
        ],
        exec: 'reader',
      },
      reporters: { executor: 'constant-vus', vus: 5, duration: '60s', exec: 'reporter' },
      resolver: { executor: 'constant-vus', vus: 1, duration: '60s', exec: 'resolver' },
    };

// Ambang awal berupa tebakan wajar, BUKAN hasil pengukuran. Jalankan sekali, lihat angka
// sebenarnya, lalu sesuaikan ambang dengan target yang kelompok tentukan sendiri.
const thresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<800'],
  checks: ['rate>0.99'],
  'http_req_duration{endpoint:list_tickets}': ['p(95)<500'],
};
if (!baseline) {
  thresholds['http_req_duration{endpoint:create_ticket}'] = ['p(95)<1500'];
  thresholds['http_req_duration{endpoint:resolve_ticket}'] = ['p(95)<1500'];
  thresholds['http_req_duration{endpoint:list_facilities}'] = ['p(95)<300'];
}

export const options = { scenarios, thresholds };

export function setup() {
  assertHealthy();
  return { userToken: login(USER), adminToken: login(ADMIN) };
}

export function baselineList(data) {
  const res = http.get(`${TICKET_URL}/tickets`, {
    headers: authHeaders(data.userToken),
    tags: { endpoint: 'list_tickets' },
  });
  check(res, { 'GET /tickets 200': (r) => r.status === 200 });
  sleep(1);
}

export function reader(data) {
  const headers = authHeaders(data.userToken);
  let ticketId = null;

  group('baca', () => {
    const list = http.get(`${TICKET_URL}/tickets`, { headers, tags: { endpoint: 'list_tickets' } });
    check(list, { 'GET /tickets 200': (r) => r.status === 200 });
    if (list.status === 200) {
      const items = list.json();
      if (items.length > 0) ticketId = items[Math.floor(Math.random() * items.length)].id;
    }

    const facilities = http.get(`${FACILITY_URL}/facilities`, { tags: { endpoint: 'list_facilities' } });
    check(facilities, { 'GET /facilities 200': (r) => r.status === 200 });

    if (ticketId !== null) {
      const one = http.get(`${TICKET_URL}/tickets/${ticketId}`, { headers, tags: { endpoint: 'get_ticket' } });
      check(one, { 'GET /tickets/{id} 200': (r) => r.status === 200 });
    }
  });
  sleep(1 + Math.random());
}

function createTicket(token, description) {
  const res = http.post(
    `${TICKET_URL}/tickets`,
    JSON.stringify({ facility_id: randomFacilityId(), description }),
    { headers: authHeaders(token), tags: { endpoint: 'create_ticket' } },
  );
  const ok = check(res, {
    'POST /tickets 201': (r) => r.status === 201,
    'tiket berstatus open': (r) => r.status === 201 && r.json('status') === 'open',
  });
  if (ok) {
    ticketsCreated.add(1);
    if (res.json('facility_verified') === false) ticketsUnverified.add(1);
  }
  return res;
}

export function reporter(data) {
  createTicket(data.userToken, `Uji beban k6: laporan VU ${__VU} iterasi ${__ITER}`);
  sleep(1);
}

export function resolver(data) {
  const created = createTicket(data.adminToken, `Uji beban k6: tiket admin VU ${__VU} iterasi ${__ITER}`);
  if (created.status === 201) {
    const res = http.patch(
      `${TICKET_URL}/tickets/${created.json('id')}/status`,
      JSON.stringify({ status: 'resolved' }),
      { headers: authHeaders(data.adminToken), tags: { endpoint: 'resolve_ticket' } },
    );
    check(res, {
      'PATCH status 200': (r) => r.status === 200,
      'status resolved': (r) => r.status === 200 && r.json('status') === 'resolved',
    });
  }
  sleep(2);
}
