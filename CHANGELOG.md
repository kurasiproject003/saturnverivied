# Changelog — Watermark Saturn Verified Offline (`watermark-saturnverfied`)

## V1 r4 — 2026-12-26 (Build: 20261226-1-r4)
**Status:** Rilis perbaikan tampilan modal pengaturan, aset logo Saturnus, dan konsistensi cache offline
**CACHE_NAME:** `watermark-saturnverfied-v1-20261226-r4`

### Diperbaiki & Ditambahkan
* **`index.html`:** Menghapus sisa tag `<input id="helmetAlphaRange">`, `<input id="topLogoAlphaRange">`, dan dua `</div>` berlebih pada modal Pengaturan yang sempat merusak struktur DOM di `V1 r3`. Versi seluruh `?v=` dan label header dinaikkan ke `V1 r4` (`20261226-1-r4`).
* **`watermark.js`:** Mengekspor `getShowTopLogo()` dan `setShowTopLogo()` pada API serta menambahkan pengecekan `if (!getShowTopLogo()) return;` di `drawCustomTopLogo()` sehingga sakelar **Tampilkan Logo di Atas Judul Laporan** benar-benar menyembunyikan/menampilkan logo pada foto & video. Query `?v=20261226-68` pada URL fallback `FontFace` `.woff2` dihapus agar cocok langsung dengan cache Service Worker.
* **`sw.js`:** `CACHE_NAME` dinaikkan ke `watermark-saturnverfied-v1-20261226-r4`, seluruh `?v=` disinkronkan ke `20261226-1-r4`, `./logo-saturnus.webp` dipindahkan ke `CORE_ASSETS`, dan pencocokan cache aset font/gambar menggunakan `{ ignoreSearch: true }`.
* **`app.js` & `sync.js`:** Registrasi Service Worker dan nilai `appVersion` Firestore dinaikkan dari `r2` ke `r4`.
* **`logo-saturnus.webp`:** Ditambahkan (512×512 RGBA WebP) dengan sudut luar hitam dibersihkan transparan halus sehingga glow biru neon menyatu bersih di samping teks `Saturn verified`.
* **`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`:** Disertakan kembali agar seluruh ikon PWA tersedia di root repo (`kurasiproject003/saturnverivied`).
* **Catatan Font `.woff2`:** Ketiga file font `NotoSansExtraCondensed-{Medium,SemiBold,Bold}.woff2` **tidak disertakan** di `V1-r4.zip` karena hasil pemeriksaan `fontTools` memastikan ketiga file valid, memiliki seluruh glif karakter Indonesia watermark (termasuk `°`, `•`, `′`, `″`, `–`, `—`), tanpa perbaikan, dan sudah ada di repo.

## V1 r3 — 2026-12-26 (Build: 20261226-1-r3)
* Menambahkan toggle **Tampilkan Logo di Atas Judul Laporan** (`wdh_wm_show_top_logo_v1`) serta menghapus slider transparansi kepala armor & transparansi logo kustom dari UI.

## V1 r2 — 2026-12-26 (Build: 20261226-1-r2)
* Menambahkan kolom **Nama Petugas (Custom)** (`wdh_wm_custom_person_v1`), konfigurasi `firebase-config.js` `monitoring-db057`, dan panduan integrasi `docs-integrasi/PANDUAN_INTEGRASI_WEB_UTAMA.md`.

## V1 r1 — 2026-12-26 (Build: 20261226-1-r1)
**Status:** Rilis perdana (repo mandiri terpisah dari `monitoring-cs-inkes`)
**CACHE_NAME:** `watermark-saturnverfied-v1-20261226-r1`

### Ditambahkan
* Antarmuka mandiri mobile-first (`index.html`, `style.css`, `app.js`) bertema dark teal / PCB grid / gold neon dengan tombol ringkas tanpa bingkai berlapis.
* Mesin `watermark.js` mandiri yang kompatibel dengan kunci `localStorage` baseline `V68 r4`.
* Antrean offline `IndexedDB` khusus (`offline-db.js` / `wdh_saturn_offline_db_v1`) terpisah dari repo utama.
* Modul `sync.js` untuk pencatatan otomatis kode asli `WDH-...` (beserta hash `SHA-256`) ke Firestore `monitoring-db057` koleksi `photo_verifications` dengan `hasDriveBackup: false` dan `driveUrl: ""`.
* Auto-download ke folder *Downloads* / Galeri HP serta tombol **Share WA** menggunakan Web Share API file + fallback `wa.me/?text=...`.
* Service Worker `sw.js` offline-first dan `manifest.json` + ikon PWA.
