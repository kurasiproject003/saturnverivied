# Changelog — Watermark Saturn Verified Offline (`watermark-saturnverfied`)

## V1 r1 — 2026-12-26 (Build: 20261226-1-r1)
**Status:** Rilis perdana (repo mandiri terpisah dari `monitoring-cs-inkes`)
**CACHE_NAME:** `watermark-saturnverfied-v1-20261226-r1`

### Ditambahkan
* Antarmuka mandiri mobile-first (`index.html`, `style.css`, `app.js`) bertema dark teal / PCB grid / gold neon dengan tombol ringkas tanpa bingkai berlapis.
* Mesin `watermark.js` mandiri yang kompatibel dengan kunci `localStorage` baseline `V68 r4` (`armor_clean`, `armor`, `classic`, logo kustom atas judul, edit manual header, slider transparansi 0–100%, kotak kode putih solid OCR-friendly, badge `Saturn verified` + fallback vektor, teks vertikal tepi kanan).
* Perbaikan sinkronisasi multi-tab pada `getCustomTopLogo()` serta fitur snapshot pada modal Pengaturan agar tombol **Batal** benar-benar membatalkan perubahan.
* Antrean offline `IndexedDB` khusus (`offline-db.js` / `wdh_saturn_offline_db_v1`) terpisah dari repo utama.
* Modul `sync.js` untuk pencatatan otomatis kode asli `WDH-...` (beserta hash `SHA-256`) ke Firestore `monitoring-db057` koleksi `photo_verifications` dengan `hasDriveBackup: false` dan `driveUrl: ""` (tanpa Google Drive / tanpa GAS).
* Auto-download ke folder *Downloads* / Galeri HP serta tombol **Share WA** menggunakan Web Share API file + fallback `wa.me/?text=...`.
* Service Worker `sw.js` offline-first (`Promise.allSettled` untuk aset opsional sehingga instalasi tetap sukses meski `.woff2`/`.webp` belum disalin) dan `manifest.json` + ikon PWA (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
* Panduan integrasi sidebar & pengecekan `cek.js` pada `docs-integrasi/PANDUAN_INTEGRASI_WEB_UTAMA.md`.
