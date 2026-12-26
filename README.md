# Watermark Saturn Verified Offline (`watermark-saturnverfied`)

Aplikasi web PWA mandiri untuk mengambil foto dan merekam video ber-watermark **Saturn Verified** secara **100% offline**, menyimpan langsung ke folder *Downloads* / Galeri HP, membagikan cepat ke **WhatsApp**, serta mencatat otomatis **kode asli `WDH-...`** ke Firebase Firestore (`monitoring-db057` / koleksi `photo_verifications`) begitu perangkat kembali terkoneksi jaringan.

* **Versi aktif:** `V1 r5` (`20261226-1-r5`)
* **Cache Service Worker:** `watermark-saturnverfied-v1-20261226-r4`
* **Penyimpanan Google Drive:** **Tidak digunakan** (tanpa Google Apps Script / tanpa unggah Drive).
* **Database Antrean Offline:** `IndexedDB` (`wdh_saturn_offline_db_v1`) — terpisah dari repo utama `monitoring-cs-inkes`.

---

## Cara Deploy ke Repo Baru GitHub Pages

1. Repositori saat ini berjalan di GitHub Pages akun `kurasiproject003` (mis. `kurasiproject003/saturnverivied` — semua path menggunakan `./` relatif sehingga tetap berjalan normal tanpa perlu ganti nama repo) agar berada pada *origin* yang sama (`https://kurasiproject003.github.io/`) pada akun GitHub yang sama dengan `monitoring-cs-inkes` (`kurasiproject003`) agar keduanya berjalan pada *origin* yang sama (`https://kurasiproject003.github.io/`). Keuntungan *same-origin*: sesi login Firebase dan pengaturan watermark `localStorage` (`wdh_wm_*`) langsung berbagi otomatis.
2. Unggah seluruh berkas di root `V1-r5.zip` (kecuali folder `docs-integrasi/`) ke root repositori, timpa file lama bila ada, dan pertahankan ketiga file font `.woff2` yang sudah ada di repo. Pastikan tidak ada file duplikat berakhiran `(1)`, `_baru`, `-copy`, `_2`, atau awalan tanda kurung.
3. Aktifkan **GitHub Pages** dari branch `main` folder `/ (root)`.

---

## Daftar File dari `monitoring-cs-inkes` yang Disarankan Disalin ke Root

Paket ini sudah **langsung jalan** secara mandiri (lengkap dengan ikon PWA dan fallback vektor `drawSaturnBadge()`). Agar 100% identik dengan aset visual `V68 r4` **dan** fitur sinkronisasi kode asli langsung aktif, salin berkas berikut dari root repo `monitoring-cs-inkes`:

| File | Status di Paket Ini | Keterangan |
| :--- | :--- | :--- |
| **`firebase-config.js`** | *Sudah terisi* | Sudah berisi konfigurasi lengkap proyek `monitoring-db057` (termasuk `apiKey`). Tidak perlu ditimpa kecuali kunci proyek diganti. |
| `NotoSansExtraCondensed-Medium.woff2` | *Sudah di repo* | Valid & tanpa perbaikan — tidak perlu diunggah ulang dari `V1-r5.zip`. |
| `NotoSansExtraCondensed-SemiBold.woff2` | *Sudah di repo* | Valid & tanpa perbaikan — tidak perlu diunggah ulang dari `V1-r5.zip`. |
| `NotoSansExtraCondensed-Bold.woff2` | *Sudah di repo* | Valid & tanpa perbaikan — tidak perlu diunggah ulang dari `V1-r5.zip`. |
| `logo-saturnus.webp` | *Sudah termasuk di `V1-r5.zip`* | Badge kanan atas `Saturn verified` (512×512 RGBA WebP transparan sudut luar). |
| `ironman-head.webp` | *Opsional* | Overlay kepala armor untuk preset `armor`. |
| `logo-INKES.webp` / `logo-INKES.png` | *Opsional* | Strip logo kiri atas. Rapikan nama file menjadi persis `logo-INKES.webp` atau `logo-INKES.png`. |
| `logo-CS-INHOUSE.webp` | *Opsional* | Strip logo kiri atas. |
| `logo-K3.png` | *Opsional* | Strip logo kiri atas. |

*(Service Worker `sw.js` memakai `Promise.allSettled` untuk aset opsional sehingga tidak akan gagal instal meskipun aset opsional belum disalin.)*

---

## Fitur Utama

* **Mode Foto Native:** Memakai kamera bawaan HP (`capture="environment"`) tanpa *crop*/*zoom* WebRTC + opsi **Pilih dari Galeri**.
* **Mode Rekam Video Live Overlay:** `MediaRecorder` + `<canvas>` overlay waktu nyata (`HH:mm:ss WIB`), tombol balik kamera depan/belakang, output utama `.mp4` (fallback `.webm`).
* **3 Preset Watermark:** `Armor Polos` (`armor_clean`, default), `Armor InKes` (`armor`), dan `Lama Soft` (`classic`) — sinkron dengan kunci `localStorage` repo utama.
* **Kotak Kode Asli Putih Solid:** Kode `WDH-YYYYMMDD-XXXXXX` selalu memakai latar putih opaque `#ffffff` dengan karakter ramah OCR (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) di semua tingkat transparansi (termasuk 100%).
* **Modal Pengaturan yang Aman:** Mengubah judul header (default `LAPORAN HARIAN`, mis. `EVENT`), slider transparansi kartu/armor/skala, logo kustom atas judul + slider transparansi, GPS DMS & parser tautan Google Maps. Tombol **Batal** benar-benar mengembalikan snapshot sebelumnya.
* **Simpan ke Galeri & Share WA:** Auto-download ke folder *Downloads* (muncul di album *Download* Galeri Android) + tombol **Share WA** via Web Share API (`navigator.share({ files })`) lengkap dengan caption kode verifikasi dan fallback `wa.me/?text=...`.
* **Antrean Offline `IndexedDB` + Auto-Sync:** Menyimpan metadata + hash `SHA-256` file final sebagai `pending_sync`. Otomatis mengirim ke `photo_verifications/{kode}` saat kembali `online`, halaman kembali aktif (`visibilitychange`), atau tombol **Sinkronkan**. Status jujur di layar: `Menunggu Jaringan`, `Menunggu Login`, `Gagal — Coba Lagi`, atau `Tercatat di Server`.

---

## Catatan Batasan Browser

* Browser seluler tidak mengizinkan penulisan diam-diam ke folder kamera `DCIM`. File otomatis diunduh ke folder **Downloads** (Android langsung terbaca di Galeri/Foto; iOS masuk ke aplikasi *Files* dan bisa disimpan ke *Photos* lewat tombol **Share WA / Simpan**).
* Selama HP belum online & sinkronisasi belum selesai, kode asli belum muncul saat dicari di `cek.html`. Badge di tab **Riwayat** menampilkan status sebenarnya secara transparan.
* Buka aplikasi ini **minimal 1 kali saat online** di HP agar Service Worker selesai melakukan *precache* sebelum digunakan di area tanpa sinyal.
* Baca `docs-integrasi/PANDUAN_INTEGRASI_WEB_UTAMA.md` untuk menyisipkan tautan ke sidebar `#leftDrawer` `monitoring-cs-inkes` serta memastikan `cek.js` menampilkan status valid dengan aman ketika `driveUrl` kosong.
