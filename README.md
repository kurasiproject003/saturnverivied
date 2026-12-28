# SATURN CAM (`watermark-saturnverfied`)

Aplikasi web PWA mandiri untuk mengambil foto (via kamera bawaan HP) dan merekam video live ber-watermark **Saturn Verified** secara **100% offline**, menyimpan hasil lokal di perangkat tanpa popup unduhan otomatis, membagikan cepat foto/video ke **WhatsApp**, serta menyinkronkan **kode asli `WDH-...`** beserta hash `SHA-256` ke Firebase Firestore (`monitoring-db057` / koleksi `photo_verifications`) saat perangkat online.

* **Versi aktif:** `V2 r9` (`20261228-2-r9`)
* **Cache Service Worker:** `watermark-saturnverfied-v2-20261228-r9`
* **Penyimpanan Google Drive:** **Tidak digunakan** (`hasDriveBackup: false`, `driveUrl: ""`).
* **Database Offline Lokal:** `IndexedDB` (`wdh_saturn_offline_db_v1`, versi `2`) — terpisah dari `monitoring-cs-inkes`.
* **Versi Sinkronisasi (`sync.js`):** `V2-r6` tidak diubah pada rilis `V2 r8` (skema Firestore `photo_verifications` dan `firestore.rules` tetap identik dengan `V1-r9`).

---

## Fitur Utama (`V2 r9`)

### Pembaruan Utama `V2 r9`
* **Nama Web & PWA:** **`SATURN CAM`** (teks stempel **`"Saturn verified"`** di dalam gambar watermark tetap dipertahankan).
* **Default Area:** **`Gedung InKes`**.
* **Watermark Tanpa Latar Kartu Merah:** Kartu merah latar belakang & pengatur **Transparansi Latar Kartu** dihapus sepenuhnya.
* **Pencatatan Kode Asli Latar Belakang:** Tab **Riwayat** dan badge **Antrean** dihilangkan dari antarmuka — pencatatan kode asli & hash `SHA-256` tetap berjalan otomatis di belakang layar.
* **Cari Alamat Terdekat (Teks Saja):** Menggantikan *Parse Link GMaps* di modal **⚙ Atur**; mencari alamat terdekat sekitar GPS atau berdasarkan kata kunci (Nominatim + Photon), menampilkan daftar teks polos yang dapat langsung diketuk untuk dipakai sebagai alamat watermark.
* **Tombol Potret Video Responsif:** Bebas *hang* dengan *timeout* & pembatalan urutan *lock*, kembali ke orientasi potret lebih andal, dan tetap memberi respons *toast* bila diketuk saat rekaman aktif.
* **Swipe Foto Halus:** *ObjectURL cache* bersama + *preload* foto tetangga + *drag* 1:1 dan transisi *slide* lembut di **Lightbox** maupun **Pratinjau Kartu Utama**.


### 1. Mode Foto (Kamera Bawaan HP)
* Tombol **`Aktifkan Kamera`** di tab **Foto** langsung membuka **kamera bawaan HP** (`<input type="file" accept="image/*" capture="environment">`) — tidak lagi mengaktifkan pratinjau kamera live WebRTC maupun *auto-start* kamera di tab Foto.
* Foto otomatis dipasangi watermark **Saturn Verified** (template tunggal **`Armor Polos`** / `armor_clean`), disusul *overlay* hasil singkat **`400ms`** yang menutup otomatis tanpa perlu klik/sentuh manual.
* Resolusi hasil foto dibatasi sisi panjang hingga **`2560px`** (JPEG kualitas **`0.90`**) tanpa popup unduhan otomatis browser.
* Hasil foto langsung tersimpan di strip/grid **Foto Terbaru Diambil** (`recent_photos` di `IndexedDB`, kapasitas maks **20 foto** dengan *fallback* memori sesi bila IndexedDB terbatas).

### 2. Foto Terbaru, Multiselect, Lightbox & Share WA
* **Tombol `Share WA` Tunggal di Header:** Tombol **`Share WA (n)`** (teks hijau polos `#25d366` tanpa kotak pembungkus) berada di kanan header **Foto Terbaru Diambil**; otomatis mengirim semua foto terbaru saat mode normal (termasuk fallback `lastPhoto` bila daftar masih memuat) atau hanya foto terpilih saat mode pilih banyak.
* **Swipe / Geser Kiri–Kanan:** Strip **Foto Terbaru Diambil** berupa *carousel* horizontal (`touch-action: pan-x pan-y`, `overscroll-behavior-x: contain`). Pratinjau foto besar di kartu utama (saat kamera live mati) dan modal **Lightbox** mendukung geser kiri/kanan *next/prev* tanpa memicu *zoom* tak sengaja, plus tombol panah keyboard `←` / `→` di Lightbox.
* **Tekan Lama (Multiselect):** Tekan lama pada thumbnail foto untuk memilih banyak foto, menghapus masal, atau mengirim banyak file sekaligus ke WhatsApp via Web Share API (`navigator.share({ files })`).
* **Lightbox Pratinjau:** Ketuk foto untuk membuka modal pratinjau lengkap dengan tombol **Perbesar / Perkecil** (hingga 320%), **↓ Unduh** manual ke folder *Downloads*, **Share WA**, dan **Hapus Foto** (dengan konfirmasi — log kode verifikasi di server tetap aman).
* **Input Metadata Cepat:** Kolom **Nama Personil / Petugas** (`wdh_wm_custom_person_v1`), dropdown **Area / Lokasi** (`Basement 1`, `Basement 2`, `Lt. 1`–`Lt. 8`, `Rooftop`, `All Area`, atau input manual), serta dropdown **Keterangan (Opsional)** (`Cek Rutin`, atau input manual; tersimpan terpisah di `wdh_saturn_last_note_v1`).

### 3. Mode Rekam Video (Kamera Live WebRTC)
* Tetap memakai pratinjau kamera live WebRTC + `MediaRecorder` dan `<canvas>` overlay waktu nyata (`HH:mm:ss WIB`).
* Dilengkapi kontrol **Flash / Torch** (`#btnVideoFlash`) terintegrasi langsung ke `mediaStream` (otomatis mengecek dukungan perangkat, mati saat kamera ditutup/dibalik, serta menampilkan notifikasi bila kamera depan atau perangkat tidak mendukung torch).
* **Tombol Orientasi `Landscape` / `Potret` (Pendekatan Gabungan):** Saat kamera video aktif, tersedia tombol **`Landscape` / `Potret`** (`#btnVideoOrient`) sejajar dengan Flash, Balik Kamera, dan Tutup Kamera. Memilih **Landscape** mengaktifkan tampilan layar penuh (`document.documentElement.requestFullscreen()` + dock kontrol kanan di landscape / bawah di fallback potret) dan mencoba `screen.orientation.lock("landscape")`; bila browser menolak kunci orientasi, otomatis memakai *fallback* kanvas **`1280×720`** (*exact center-crop* tanpa distorsi). Tombol otomatis dikunci (`disabled`) selama rekaman berjalan agar resolusi `captureStream(30)` tetap stabil, dan orientasi dilepas otomatis saat rekaman selesai atau kamera ditutup.
* Mendukung balik kamera depan/belakang (mempertahankan mode Landscape/Potret aktif), deteksi orientasi/auto-rotation (`orientation: "any"` di `manifest.json`), output utama `.mp4` (fallback `.webm`), tombol **Salin Kode**, **Share WA**, **↓ Simpan Video** manual, dan **Rekam Ulang**.

### 4. Watermark & Pengaturan Aman
* **Template Terkunci:** Menggunakan template tunggal **`Armor Polos`** (`armor_clean`) agar tampilan seragam dan aman.
* **Kotak Kode Asli Putih Solid:** Kode `WDH-YYYYMMDD-XXXXXX` memakai latar putih solid `#ffffff` agar tetap terbaca tajam di berbagai tingkat transparansi kartu (0%–100%).
* **Logo InKes Bawaan:** Langsung merender `./logo-INKES.webp` (beserta fallback tertanam di `watermark.js`) di atas judul laporan tanpa perlu unggah manual. Tersedia sakelar **Tampilkan Logo InKes di Atas Judul** (`wdh_wm_show_top_logo_v2`, default aktif) dan slider **Skala Logo InKes** (`50%`–`150%`, default `100%`).
* **Kontrol Lain di Modal Pengaturan:** Judul header (default `LAPORAN HARIAN`, preset cepat termasuk `LAPORAN KERJA`, `EVENT`, `INSPEKSI`, `MAINTENANCE`), transparansi latar kartu, skala kartu, alamat kustom, koordinat GPS DMS & **Parse Link GMaps**, tombol **Reset Cache & Muat Ulang**, dan tombol **Keluar Akun**. Tombol **Batal** mengembalikan *snapshot* pengaturan sebelumnya.

### 5. Offline-First & Sinkronisasi Kode Asli
* **Service Worker (`sw.js`):** Font & aset gambar memakai strategi *cache-first*, sedangkan HTML/JS/CSS memakai *stale-while-revalidate* agar aplikasi tetap terbuka instan saat sinyal lemah/offline.
* **Antrean `IndexedDB` (`verify_queue`):** Menyimpan metadata + hash `SHA-256` file final, lalu otomatis mengirim ke Firestore `photo_verifications/{kode}` saat perangkat kembali online.
* **Mode Tamu & Login Google:** Mendukung pengiriman dengan **Login Google** maupun mode tamu **`guest_local`** (bila aturan `firestore.rules` sudah mengizinkannya). Tab **Riwayat** menampilkan status transparan (`Tercatat di Server`, `Menunggu Sinkron`, `Perlu Izin / Login`, atau `Gagal — Coba Lagi`), tombol **Salin Kode**, **Kirim Teks WA**, dan **Hapus Log**.

---

## Struktur File Repositori (Flat di Root)

Seluruh file diletakkan langsung di **root** repositori (tanpa subfolder):

| Kelompok | File | Keterangan |
| :--- | :--- | :--- |
| **Kode Utama & Konfigurasi** | `index.html`, `style.css`, `app.js`, `watermark.js`, `offline-db.js`, `sync.js`, `firebase-config.js`, `sw.js`, `manifest.json` | Aplikasi inti, mesin watermark, IndexedDB (`wdh_saturn_offline_db_v1`), sinkronisasi Firebase SDK `10.14.1` (`monitoring-db057`), Service Worker, dan manifest PWA. |
| **Aset Logo & Ikon** | `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `logo-saturnus.webp`, `logo-INKES.webp` | Perhatikan huruf besar/kecil: `logo-INKES.webp` memakai huruf kapital `INKES` (*case-sensitive* di GitHub Pages). |
| **Font Lokal Offline** | `NotoSansExtraCondensed-Medium.woff2`, `NotoSansExtraCondensed-SemiBold.woff2`, `NotoSansExtraCondensed-Bold.woff2` | Font watermark lokal offline. |
| **Dokumentasi** | `README.md`, `CHANGELOG.md`, `PANDUAN_INTEGRASI_WEB_UTAMA.md` | `PANDUAN_INTEGRASI_WEB_UTAMA.md` adalah catatan integrasi internal (opsional — tidak wajib diunggah ke root publik). |

*(Aset opsional seperti `ironman-head.webp`, `logo-INKES.png`, `logo-CS-INHOUSE.webp`, dan `logo-K3.png` didaftarkan pada `OPTIONAL_ASSETS` di `sw.js` sehingga tidak menggagalkan instalasi Service Worker meskipun tidak ada di repo.)*

---

## Cara Deploy ke GitHub Pages

1. Repo yang digunakan berjalan pada akun GitHub `kurasiproject003` (misalnya `kurasiproject003/saturnverivied`). Semua path di aplikasi memakai `./` relatif sehingga tetap berfungsi tanpa mengubah kode selama satu *origin* dengan `monitoring-cs-inkes` (`https://kurasiproject003.github.io/`).
   * *Catatan URL integrasi:* Sebelum menyalin tautan ke `#leftDrawer` di `monitoring-cs-inkes`, pastikan path URL memakai nama repositori aktif Anda (`.../saturnverivied/?from=main`, bukan nama lama bila berbeda).
2. **`firebase-config.js` sudah terisi** konfigurasi proyek `monitoring-db057` (`apiKey` sudah ada) — tidak perlu ditimpa kecuali kunci proyek diganti.
3. Unggah seluruh berkas rilis (atau berkas pembaruan dari paket update) ke **root** branch `main`, timpa berkas lama dengan nama yang sama, dan pastikan tidak ada berkas duplikat berakhiran `(1)`, `_2`, `_baru`, atau `-copy`.
4. Aktifkan **GitHub Pages** dari branch `main`, folder `/ (root)`.
5. Setelah *deploy*, buka aplikasi minimal 1 kali saat **online** (atau gunakan **⚙ Atur → Reset Cache & Muat Ulang** bila HP masih memuat versi lama) agar Service Worker memperbarui cache ke `watermark-saturnverfied-v2-20261228-r7`.

---

## Checklist Uji Singkat `V2 r8` di HP

1. Buka tab **Foto**: pastikan hanya ada satu tombol kuning **`Aktifkan Kamera`**, dan mengetuknya langsung membuka **kamera bawaan HP** (tidak membuka kamera live WebRTC dan tidak *auto-start* saat aplikasi dibuka).
2. Ambil 1 foto: watermark Saturn Verified terpasang, *overlay guard* muncul 1,0 detik, foto masuk ke **Foto Terbaru Diambil** tanpa popup unduhan otomatis.
3. Tekan lama foto di **Foto Terbaru Diambil** untuk masuk mode pilih banyak: pastikan tombol **`Share WA (n)`** tampil identik dengan **`Share WA`** di header (ikon WhatsApp inline + teks hijau polos `#25d366` tanpa kotak), dan angka `(n)` berubah mengikuti jumlah foto yang dipilih tanpa menghilangkan ikon.
4. Uji **Lightbox** (Perbesar, ↓ Unduh, Share WA, Hapus) serta tab **Rekam Video** (kamera live WebRTC, Flash/Torch, tombol **`Landscape` / `Potret`**, balik kamera saat Landscape, kunci tombol saat `● Mulai Rekam`, dan putar ulang hasil `1280×720` setelah berhenti).
5. Uji mode offline singkat (Mode Pesawat) lalu online kembali untuk memastikan antrean kode `WDH-...` tersinkron ke server.

---

## Catatan Batasan Browser

* Browser seluler tidak mengizinkan penulisan diam-diam ke folder kamera `DCIM`. File yang diunduh manual (**↓ Unduh** di Lightbox atau **↓ Simpan Video**) masuk ke folder **Downloads** (Android langsung terbaca di Galeri; iOS masuk ke *Files*).
* Pengiriman file langsung ke WhatsApp memakai Web Share API (`navigator.share({ files })`). Bila browser belum mendukung kirim file/banyak file sekaligus, aplikasi otomatis mengunduh file agar bisa dilampirkan manual di WhatsApp.
* Fitur **Flash / Torch** di tab **Rekam Video** bergantung pada dukungan kamera belakang dan browser perangkat.
* Kunci orientasi layar (`screen.orientation.lock("landscape")`) tidak didukung oleh semua browser (mis. iOS Safari atau sebagian WebView); pada kondisi tersebut aplikasi otomatis memakai mode layar penuh CSS + *fallback* kanvas **`1280×720`** (*center-crop*).
* Selama HP masih offline atau sinkronisasi belum selesai, kode asli belum muncul saat dicek di `cek.html`; cek status sebenarnya di tab **Riwayat**.
