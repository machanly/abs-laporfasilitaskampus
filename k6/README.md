# Uji kinerja k6 — LaporFasilitas

Skrip k6 untuk karakteristik **Efisiensi kinerja** (ISO/IEC 25010), melengkapi `docs/evaluasi.md`.

| Berkas | Tujuan | Durasi |
|---|---|---|
| `smoke.js` | Alur fungsional lengkap oleh 1 VU: health, login, facility, tiket, kasus 401/403/404/422, resolve, notifikasi. Jalankan dulu. | ±10 detik |
| `load.js` | Beban realistis stabil: 20 VU pembaca + 5 VU pelapor + 1 admin penutup tiket. | 1 menit |
| `load.js` + `-e PROFILE=baseline` | Versi paling sederhana: 20 VU, `GET /tickets`. | 30 detik |
| `stress.js` | Beban naik bertahap 10 → 100 VU untuk mencari titik jenuh. | ±5 menit |

## Cara menjalankan

1. Nyalakan sistem seperti di `docs/quickstart.md`: `docker compose up --build`, tunggu semua `healthy`.
2. Pasang k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/), atau tanpa pasang: `docker run --rm -i --network host -v "$PWD/k6:/k6" grafana/k6 run /k6/smoke.js` (di Docker Desktop Windows/Mac, ganti `localhost` dengan `host.docker.internal` lewat `-e`).
3. Jalankan dari folder root repo:

```bash
k6 run k6/smoke.js
k6 run --summary-export=k6/results/load.json k6/load.js
k6 run --summary-export=k6/results/stress.json k6/stress.js
```

Jika password di `.env` bukan bawaan `.env.example`, berikan lewat variabel:

```bash
k6 run -e USER_PASSWORD=... -e ADMIN_PASSWORD=... k6/load.js
```

Variabel lain: `TICKET_URL` (bawaan `http://localhost:8001`), `FACILITY_URL` (`:8002`), `NOTIF_URL` (`:8003`), `USER_NAME`, `ADMIN_NAME`.

PowerShell: `k6 run -e USER_PASSWORD=xxx k6/load.js` sama persis; untuk membuat folder hasil: `mkdir k6/results`.

## Membaca hasil

Angka yang dilaporkan di tabel evaluasi: `http_req_duration` (p95, rata-rata), `http_req_failed` (laju error), `http_reqs` (throughput/detik), dan p95 per endpoint (baris `{endpoint:...}` pada ringkasan). Ambil angkanya dari ringkasan k6 yang benar-benar dijalankan, jangan dari contoh di dokumen ini.

## Hal yang perlu diketahui sebelum menafsirkan angka

- **Ambang (threshold) di skrip adalah tebakan awal**, belum hasil pengukuran. Jalankan sekali, lihat angkanya, lalu tetapkan target kelompok sendiri.
- **Login hanya di `setup()`.** Password di-hash PBKDF2 100.000 putaran; login berulang akan membebani CPU dan mengaburkan hasil endpoint lain.
- **`GET /tickets` tidak punya pagination** (sudah tercatat di rencana perbaikan `evaluasi.md`). Selama uji, tiket milik `mahasiswa` bertambah sehingga respons membesar dan p95 `list_tickets` ikut naik seiring waktu. Itu temuan nyata, tetapi juga pengganggu bila membandingkan dua kali uji: reset data (`docker compose down -v`) sebelum tiap uji agar perbandingannya adil.
- **Satu proses uvicorn + SQLite** per service (tanpa `--workers`). Titik jenuh di `stress.js` mencerminkan konfigurasi compose ini.
- **Tiket uji menumpuk** di database (`SEED` tidak dihapus). Gunakan `docker compose down -v` setelah selesai.
- `resolver` di `load.js` menerbitkan event RabbitMQ per tiket (satu koneksi baru tiap event) dan consumer notifikasi memakai `prefetch_count=1`, jadi antrean bisa tertinggal bila laju resolve tinggi. Cek `GET :8003/notifications` setelah uji.

## Variasi yang berguna untuk laporan (keandalan di bawah beban)

Jalankan `load.js` sambil mematikan Service A, lalu bandingkan:

```bash
docker compose stop facility-service      # setelah load.js berjalan ±20 detik
docker compose start facility-service     # ±20 detik kemudian
```

Counter `tickets_unverified_fallback` pada ringkasan menunjukkan berapa tiket yang dibuat lewat fallback (`facility_verified: false`). Permintaan `POST /tickets` yang kena retry akan lebih lambat (±4 detik pada bukti `evaluasi.md`), sehingga ambang `create_ticket` kemungkinan gagal pada skenario ini — itu wajar dan layak dijelaskan di laporan. Hentikan `facility-service` juga memengaruhi `GET /facilities` (port 8002), yang akan gagal selama service mati.
