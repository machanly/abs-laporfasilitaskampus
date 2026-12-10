# Bukti

Isi folder ini dengan berkas hasil sistem yang benar-benar berjalan (jangan diambil dari tempat lain):

| Berkas | Isi | Cara mendapatkannya |
|---|---|---|
| `trace-jaeger.png` | Satu trace `POST /tickets` yang memuat ticket-service dan facility-service | Jaeger UI di http://localhost:16686 |
| `log-correlation-id.txt` | Cuplikan log JSON dari dua service dengan `correlation_id` yang sama | `docker compose logs ticket-service facility-service` |
| `demo-cadangan.mp4` | Video demo maksimal 5 menit | Rekam layar saat menjalankan alur lengkap |
| `ci-hijau.png` | Tangkapan layar workflow CI berstatus hijau di tab Actions GitHub | GitHub, tab Actions |
| `k6-smoke.png` | Ringkasan `k6 run k6/smoke.js` (threshold hijau, 30 dari 30 pemeriksaan) | Jalankan `k6 run k6/smoke.js`, screenshot termasuk baris perintah |
| `k6-load.png` | Ringkasan `k6 run k6/load.js` (p95 keseluruhan dan per endpoint, laju gagal) | `k6 run --summary-export=k6/results/load.json k6/load.js` |
| `k6-stress.png` | Ringkasan `k6 run k6/stress.js` (threshold terlampaui, laju gagal, p95) | `k6 run --summary-export=k6/results/stress.json k6/stress.js` |
| `spesifikasi-cpu.png` | Spesifikasi CPU laptop penguji (Task Manager, tab Performance) | Task Manager → Performance → CPU |
| `spesifikasi-ram.png` | Spesifikasi dan pemakaian RAM laptop penguji | Task Manager → Performance → Memory |
