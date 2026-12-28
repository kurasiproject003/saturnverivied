# Changelog — SATURN CAM (`watermark-saturnverfied`) — Pembaruan V2 r10

## V2 r10 — 2026-12-28 (Build: 20261228-2-r10)
**Status:** Share WA video langsung (gaya hijau polos identik mode Foto + perbaikan MIME tanpa `;codecs=...`), kamera video fullscreen di mode Potret maupun Landscape, pemindahan tombol mode `Foto` & `Video` ke sisi kiri–kanan `Aktifkan Kamera`, serta penghapusan subjudul `"Kamera HP & Mode Offline"` di header.
**CACHE_NAME:** `watermark-saturnverfied-v2-20261228-r10`

### Diubah (`saturn-cam-v2-r10-update.zip`)
* **`index.html`:**
  * Menghapus subjudul `"Kamera HP & Mode Offline"` di `.brand-sub` (kini hanya menampilkan `V2 r10` di bawah `SATURN CAM`). Stempel `"Saturn verified"` di gambar watermark tetap dipertahankan.
  * Menghapus `<nav class="mode-tabs">` di bagian atas dan menempatkan tombol mode **`Foto`** & **`Video`** (`.mode-switch-btn`) mengapit kiri–kanan tombol **`Aktifkan Kamera`** secara seragam di `#photoMainActions` maupun `#videoActionRow`.
  * Mengubah tombol **`Share WA`** pada hasil rekaman video (`#btnShareVideoWa`) menjadi `.btn-wa-text` lengkap dengan ikon SVG WhatsApp inline dan teks hijau polos `#25d366` tanpa kotak/bayangan — identik dengan mode Foto.
  * Menaikkan seluruh query cache-bust ke `?v=20261228-2-r10`.
* **`style.css`:**
  * Menambahkan tata letak `.action-row-mode` dan `.mode-switch-btn` (borderless, aksen emas + garis bawah aktif, responsif satu baris mulai 320px).
  * Menyembunyikan `.inline-mode-btn` otomatis saat `#videoActionRow.is-video-fs-dock` aktif agar dock kamera video fullscreen tetap lapang.
  * Menambahkan `body.is-video-cam-fs` (kunci scroll & penyesuaian posisi toast agar tidak menimpa badge `● REC`), serta penyesuaian padding bawah dock potret (`calc(110px + env(safe-area-inset-bottom, 0px))`) agar watermark Saturn Verified tetap utuh 100%.
  * Menambahkan jarak nyaman pada `.video-result-actions` untuk tombol `Share WA` polos.
* **`app.js`:**
  * Menambahkan `normalizeShareMime()` untuk membuang akhiran `;codecs=...` (mis. `video/mp4;codecs=avc1...` → `video/mp4`, `video/webm;codecs=vp9,opus` → `video/webm`) pada hasil rekaman (`mediaRecorder.onstop`) maupun saat memanggil `navigator.share({ files })` di `shareMediaToWhatsApp()` agar browser Android/ColorOS langsung membuka sheet berbagi WhatsApp untuk video tanpa caption.
  * Memperbarui `syncVideoFullscreenUI()` agar kamera video selalu layar penuh (`is-video-fullscreen` + `is-video-fs-dock`) baik di mode **Potret** maupun **Landscape** selama `mediaStream` aktif.
  * Menyesuaikan `computeVideoTargetSize()` agar pada mode `auto` di layar potret HP (ketika sensor mengirim landscape), pratinjau otomatis memakai `720×1280` center-crop layar penuh.
  * Memperbarui `switchTab()` & `bindEvents()` untuk `.mode-switch-btn`, serta `handleBackAction()` / tombol `Escape` agar keluar dari fullscreen video potret dengan aman.
  * Menaikkan `BUILD_TAG` dan registrasi Service Worker ke `20261228-2-r10`.
* **`sw.js`:**
  * Menaikkan `CACHE_NAME` menjadi `watermark-saturnverfied-v2-20261228-r10` dan seluruh query `CORE_ASSETS` ke `?v=20261228-2-r10`.
* **Tidak diubah (tetap pakai file repo `v2-r9` yang sudah ada):** `watermark.js`, `sync.js`, `offline-db.js`, `firebase-config.js`, `manifest.json`, ikon PWA, logo, dan font `.woff2`.
