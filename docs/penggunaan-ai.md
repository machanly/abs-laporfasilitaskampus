# Penggunaan AI

Setiap anggota mencatat penggunaan AI yang penting atas namanya sendiri. Semua baris kode yang di-commit dapat dijelaskan oleh anggota yang meng-commit-nya.

| Tanggal | Anggota | Alat | Untuk bagian apa | Yang diubah dari hasilnya |
|---|---|---|---|---|
| Desember 2026 | Rehan | Claude | Kerangka repo, draf `openapi.yaml` dan `asyncapi.yaml`, kode dasar tiga service dan `compose.yaml` | Menjalankan seluruh sistem dengan `docker compose up`, memeriksa kontrak API terhadap perilaku service yang sebenarnya, dan menyesuaikan nama, NIM, serta pembagian peran di README. |
| Desember 2026 | Miracle | Claude | Login JWT, peran, format Problem Details, `docs/errors.md` | Menguji akses ditolak secara manual (401 tanpa token, 403 peran salah) dan lewat test otomatis, serta memastikan secret dan password seed hanya dibaca dari `.env`. |
| Desember 2026 | Marco | Claude | Timeout, retry, circuit breaker, fallback di `ticket-service` | Menguji dengan mematikan dan menyalakan kembali `facility-service`, mengamati perpindahan status breaker `closed → open → half_open → closed`, dan memeriksa nilai batas waktu serta jumlah percobaan di `.env`. |
| Desember 2026 | Marchello | Claude | CI GitHub Actions, log JSON, correlation ID, tracing Jaeger | Menjalankan workflow CI sampai hijau, mengambil trace dari Jaeger dan log ber-correlation ID dari sistem yang berjalan, lalu menyimpannya di `docs/bukti/`. |
| Desember 2026 | Rehan | Claude | README, ADR, CHANGELOG, kerangka evaluasi ISO/IEC 25010, kerangka slide | Mengisi tanggal rilis di CHANGELOG, mengganti bagian evaluasi yang bertanda isi dengan hasil pengukuran nyata, dan menyusun slide dari kerangka. |
| Desember 2026 | Rehan | Claude | Pengecekan repository terhadap checklist pengumpulan dan panduan alur Git (branch, pull request, tag `v1.0.0`) | Hanya dipakai sebagai daftar periksa; perubahan di repository dibuat dan di-commit sendiri lewat pull request. |
