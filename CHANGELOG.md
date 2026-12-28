# Changelog — SATURN CAM (`watermark-saturnverfied`)

## V2 r9 — 2026-12-28 (Build: 20261228-2-r9)
**Status:** Rebranding UI ke **SATURN CAM**, perbaikan tombol **Potret** saat mode Landscape video, *swipe* foto 1:1 halus + *preload*, pencatatan kode asli murni di belakang layar, penghapusan latar kartu merah watermark & pengaturan transparansinya, fitur **Cari Alamat Terdekat** (teks saja), dan default Area **`Gedung InKes`**
**CACHE_NAME:** `watermark-saturnverfied-v2-20261228-r9`

### Diubah (Pembaruan `v2-r9-update.zip` & `v2-r9.zip`)
* **`index.html` & `manifest.json`:**
  * Mengganti nama/judul web dan PWA menjadi **`SATURN CAM`** (`name`, `short_name`, `<title>`, header `.brand-title`, dan modal konfirmasi keluar). Teks stempel **`"Saturn verified"`** di dalam gambar watermark **tetap dipertahankan**.
  * Menyembunyikan/menghapus tab **Riwayat**, `#viewHistory`, dan badge **Antrean** dari tampilan UI — pencatatan kode asli `WDH-...` dan hash `SHA-256` tetap berjalan otomatis di belakang layar (`IndexedDB` + Firestore saat online).
  * Menghapus kontrol **Transparansi Latar Kartu** (`#panelAlphaRange`).
  * Mengganti tombol **`Parse Link GMaps`** dengan blok **Cari Alamat Terdekat** (`#inputAddressSearch`, `#btnFindNearbyAddress`, `#addressSearchStatus`, `#addressSearchResults`) bertampilan teks polos saja.
  * Menambahkan **`Gedung InKes`** sebagai opsi **default** dropdown **Area / Lokasi**.
  * Memperbarui seluruh query cache-bust ke `?v=20261228-2-r9` dan subtitle ke `V2 r9 • Kamera HP & Mode Offline`.
* **`watermark.js`:**
  * Menghapus total latar kartu merah (`hdrGrad`, `bodyGrad`, dan `divGrad` pada `armor_clean` / `panelAlpha <= 0`), menetapkan `DEFAULT_CONFIG.panelAlpha = 0`, memaksa `getPanelAlpha()` mengembalikan `0` agar nilai `localStorage` lama tidak memunculkan kembali kartu merah, dan menaikkan `cacheKey` statis ke `"v69"`.
  * Stempel planet Saturnus + teks **`"Saturn verified"`**, logo InKes, strip teks gelap adaptif, dan kotak putih kode asli tetap dipertahankan.
* **`app.js`:**
  * Memperbaiki tombol **Potret** (`#btnVideoOrient`) pada mode Landscape video: menambahkan `withTimeout()` untuk `requestFullscreen`, `exitFullscreen`, dan `screen.orientation.lock` (mencegah macet permanen), `orientSwitchSeq` agar klik **Potret** langsung membatalkan proses *lock* landscape yang menggantung, *portrait lock* singkat saat kembali dari landscape, pengaman `fsExitSafetyTimer` pada `fullscreenchange`, serta mengganti `disabled = true` selama rekaman dengan `aria-disabled="true"` (`.is-locked`) sehingga ketukan saat merekam tetap memberi respons *toast*.
  * Menghaluskan geser foto (*swipe*): `recentUrlByCode` *ObjectURL cache* bersama (tanpa membuat/mencabut URL ulang saat *swipe*), `preloadAdjacentPhotos()` untuk foto kiri/kanan, pelacakan jari 1:1 (`pointermove` + `translate3d` + ambang kecepatan *flick*), serta animasi transisi *slide* di **Lightbox** maupun **Pratinjau Kartu Utama**.
  * Menambahkan fitur **Cari Alamat Terdekat** (`findNearbyAddresses()`) via OpenStreetMap Nominatim + Photon (tanpa peta, hanya teks alamat bersih yang bisa langsung diketuk untuk dipasang ke watermark).
  * Memperbaiki *bug* `wib.fullWib` → `wib.waktuPhoto` (foto) / `wib.waktuVideo` (video) dan memperpanjang *timeout* hash `SHA-256` sebelum sinkronisasi latar belakang ke `2000ms`.
  * Menambahkan migrasi satu kali `wdh_area_default_r9_v1` agar Area otomatis default ke **`Gedung InKes`**, menonaktifkan tab `history` dan toast sinkronisasi latar belakang yang mengganggu, serta menaikkan `BUILD_TAG` & registrasi SW ke `20261228-2-r9`.
* **`style.css`:**
  * Menambahkan gaya daftar teks polos **Cari Alamat Terdekat** (`.nearby-search-row`, `.nearby-results`, `.nearby-result-item`), akselerasi GPU `will-change: transform, opacity` untuk *swipe* halus, `scroll-snap-type: x proximity` pada strip `.recent-grid`, `pointer-events: auto` + `z-index: 58` pada `#videoActionRow.is-video-fs-dock`, `pointer-events: none` pada `.rec-badge`, serta gaya `.btn-video-orient.is-locked`.
* **`offline-db.js`:** Mereset `dbPromise = null` pada `req.onerror` agar koneksi `IndexedDB` dapat mencoba ulang jika sempat gagal.
* **`sw.js`:** Menaikkan `CACHE_NAME` ke `watermark-saturnverfied-v2-20261228-r9` dan seluruh query `CORE_ASSETS` ke `?v=20261228-2-r9`.

---

## V2 r8 — 2026-12-28 (Build: 20261228-2-r8-v2)
**Status:** Penyempurnaan audit `V2 r8`: swipe horizontal strip Foto Terbaru & pratinjau utama, overlay hasil foto otomatis murni `400ms`, pencegah zoom tak sengaja saat swipe Lightbox + dukungan keyboard `←`/`→`, serta fallback `Share WA (N)` & sinkronisasi versi/dokumentasi
**CACHE_NAME:** `watermark-saturnverfied-v2-20261228-r8-v2`

### Diubah (Pembaruan `v2-r8-update-v2.zip`)
* **`index.html`:** Memperbarui seluruh query cache-bust ke `?v=20261228-2-r8-v2`, subtitle ke `V2 r8 • Kamera HP & Swipe Foto (r8-v2)`, komentar overlay ke `400ms`, serta petunjuk gestur geser di `#recentPhotosHint`.
* **`style.css`:**
  * Memperbaiki gestur geser horizontal strip Foto Terbaru (`.recent-grid` memakai `touch-action: pan-x pan-y; overscroll-behavior-x: contain;`, `.recent-thumb` memakai `touch-action: pan-x pan-y;` dan lebar `calc((100% - 20px) / 3)` sesuai `gap: 10px`).
  * Mengubah `.capture-overlay` menjadi non-interaktif (`cursor: default; pointer-events: none;`) dan mempercepat animasi `.capture-overlay-fill.is-running` ke `380ms`.
  * Merapikan aturan ganda `.lightbox-stage.is-zoomed`, mengembalikan komentar blok Video Landscape menjadi `V2 r7 (build 20261228-2-r7)`, serta menambahkan `touch-action: pan-y; cursor: pointer;` pada `#photoPreviewCanvas` di kartu utama.
* **`app.js`:**
  * Menurunkan `OVERLAY_GUARD_MS` ke `400` (`ms`), menghapus *listener* klik tutup manual pada `#photoResultOverlay`, dan membuat tombol `Escape` maupun `handleBackAction()` menunggu overlay menutup otomatis.
  * Menambahkan `lightboxSwiped` + pengecekan `ev.isPrimary !== false` & `ev.pointerId` agar swipe di `#lightboxStage` tidak memicu *zoom* tak sengaja pada `#lightboxImg`, serta menambahkan navigasi `ArrowLeft` / `ArrowRight` saat Lightbox terbuka.
  * Menambahkan `showPreviewItemAtIndex()` / `stepPreviewPhoto()` agar pratinjau foto besar di kartu utama (`#photoStageViewport` / `#photoPreviewCanvas`) bisa digeser kiri/kanan antar foto terbaru dan diketuk untuk membuka Lightbox.
  * Menambahkan *fallback* `[lastPhoto]` pada `shareSelectedRecentPhotos()` dan hitungan tombol `updateSharePhotoWaVisibility()` saat daftar Foto Terbaru belum selesai termuat.
  * Menjaga konsistensi `activePreviewItem` saat foto dihapus dari Lightbox atau multiselect, merapikan teks status awal `showPhotoResultOverlay()`, dan menaikkan `BUILD_TAG` serta registrasi Service Worker ke `20261228-2-r8-v2`.
* **`sw.js`:** Menaikkan `CACHE_NAME` ke `watermark-saturnverfied-v2-20261228-r8-v2` dan seluruh `CORE_ASSETS` query ke `?v=20261228-2-r8-v2` agar browser otomatis mengganti cache `r7`/`r8` lama.
* **`README.md`:** Menyelaraskan versi aktif, `CACHE_NAME`, durasi overlay `400ms`, alur `Share WA` header, dan dukungan swipe horizontal.

### Termasuk dari `V2 r8` awal (`20261228-2-r8`)
* Menghapus tombol `#btnSharePhotoWa` dan memindahkan `#btnRecentShareWa` ke kanan header **Foto Terbaru Diambil**.
* Mengubah `.recent-grid` menjadi *horizontal swipe carousel* (`scroll-snap-type: x mandatory`) dan menambahkan `openLightboxAtIndex()` / `stepLightbox()`.


## V2 r7 — 2026-12-28 (Build: 20261228-2-r7)
**Status:** Penambahan tombol **`Landscape` / `Potret`** di tab **Rekam Video** (pendekatan gabungan: layar penuh + kunci orientasi OS + *fallback* kanvas `1280×720`), terkunci otomatis selama perekaman
**CACHE_NAME:** `watermark-saturnverfied-v2-20261228-r7`

### Ditambahkan & Diubah
* **`index.html`:**
  * Menambahkan `id="videoStageCard"` dan `id="videoActionRow"` pada area pratinjau & baris aksi tab **Rekam Video** agar mode layar penuh bisa ditargetkan presisi tanpa mengubah elemen lain.
  * Menambahkan tombol borderless **`Landscape` / `Potret`** (`#btnVideoOrient`, `.btn-bare.is-cyan.btn-video-orient`) sejajar dengan `Flash`, `↻ Balik Kamera`, dan `Tutup Kamera` (ikon SVG ganda `.orient-icon-land` / `.orient-icon-port`).
  * Memperbarui subtitle header menjadi `V2 r7 • Kamera HP & Video Landscape` dan menaikkan seluruh query cache-bust ke `?v=20261228-2-r7`.
* **`style.css`:**
  * Menambahkan gaya `.btn-video-orient` (warna kuning emas `#facc15` saat mode Landscape aktif serta pergantian ikon lanskap/potret berbasis `aria-pressed`).
  * Menambahkan tata letak layar penuh `body.is-video-landscape-fs`, `#videoStageCard.is-video-fullscreen`, dan `#videoActionRow.is-video-fs-dock` (dock vertikal kanan `118px` di viewport landscape tanpa menutupi watermark, atau dock bawah di *fallback* viewport potret).
* **`app.js`:**
  * Menambahkan `computeExactCoverCrop()` (rasio 1:1 tanpa distorsi) dan `computeVideoTargetSize()` (`1280×720` pada Landscape, `720×1280` atau native pada Potret, native pada `auto`).
  * Menambahkan `setVideoOrientationMode()`, `syncVideoFullscreenUI()`, `syncVideoOrientButtonUI()`, dan `exitVideoFullscreenAndUnlock()`: mencoba `document.documentElement.requestFullscreen()` + `screen.orientation.lock("landscape")` lalu otomatis memakai *fallback* kanvas `1280×720` bila browser menolak.
  * Mengunci `#btnVideoOrient.disabled = true` selama `isRecording` berjalan dan melepaskannya saat rekaman selesai (`mediaRecorder.onstop`), kamera ditutup (`stopCameraStream`), atau berpindah tab (saat tidak merekam).
  * Mempertahankan mode orientasi saat balik kamera (`startCameraStream(true)`) serta mendukung tombol Back / `Escape` dan event `fullscreenchange`.
  * Menaikkan registrasi Service Worker ke `./sw.js?v=20261228-2-r7` dan `BUILD_TAG` ke `20261228-2-r7`.
* **`sw.js`:** Menaikkan `CACHE_NAME` menjadi `watermark-saturnverfied-v2-20261228-r7` dan seluruh query `CORE_ASSETS` menjadi `?v=20261228-2-r7`.
* **`README.md`:** Diselaraskan ke `V2 r7` (`20261228-2-r7`), termasuk alur tombol `Landscape` / `Potret` dan catatan kompatibilitas browser.
* **Tidak diubah (identik *byte-for-byte* dengan `v2-r6.zip`):** `sync.js` (`V2-r6`, skema Firestore `photo_verifications` & `firestore.rules` aman), `watermark.js`, `offline-db.js`, `firebase-config.js`, `manifest.json`, aset ikon/logo/font, dan `PANDUAN_INTEGRASI_WEB_UTAMA.md`.

## V2 r6 — 2026-12-28 (Build: 20261228-2-r6)
**Status:** Tombol `Aktifkan Kamera` mode Foto dialihkan ke Kamera HP bawaan, dan tampilan tombol `Share WA (n)` multifoto disamakan dengan `Share WA` header Foto Terbaru
**CACHE_NAME:** `watermark-saturnverfied-v2-20261228-r6`

### Diperbaiki & Diubah
* **`index.html`:**
  * Menghapus tombol `#btnStartPhotoCam` pada `#photoMainActions` dan mempromosikan tombol `#btnTakePhoto` (pemicu `#nativeCameraInput` / Kamera HP bawaan) menjadi tombol utama `.btn-primary` dengan label **`Aktifkan Kamera`**.
  * Memperbarui teks placeholder kartu mode Foto agar sesuai alur **Kamera HP** bawaan serta memperbarui subtitle header menjadi `V2 r6 • Kamera HP & Share WA`.
  * Mengubah tombol **`Share WA (n)`** multifoto (`#btnRecentShareWa`) agar memakai kelas `.btn-wa-text` dan ikon SVG WhatsApp inline yang identik dengan `#btnSharePhotoWa` di header Foto Terbaru (label dibungkus `<span>`).
  * Menaikkan seluruh query cache-bust aset menjadi `?v=20261228-2-r6`.
* **`style.css`:**
  * Menghapus aturan `.recent-share-btn` yang sebelumnya menimpa padding dan ukuran font tombol `#btnRecentShareWa`.
  * Menambahkan aturan `.btn-wa-text:disabled` (`opacity: 0.45; cursor: not-allowed;`) agar status nonaktif tombol `Share WA (n)` saat belum ada foto terpilih tetap jelas.
* **`app.js`:**
  * Menghapus referensi & event listener `#btnStartPhotoCam` serta melepas pemanggilan `tryAutoStartPhotoCamera()` saat boot agar tab **Foto** tidak otomatis membuka kamera live WebRTC (tab **Rekam Video** tetap memakai kamera live WebRTC + kontrol Flash/Torch).
  * Memperbarui `syncRecentSelectUI()` agar hanya memperbarui teks `<span>` di dalam `#btnRecentShareWa` (`Share WA (n)` saat `n > 0`, `Share WA` saat `0`) sehingga ikon SVG WhatsApp tetap utuh.
  * Menambahkan guard `if (el.btnSnapPhoto)` pada penulisan status `disabled`/listener serta memperbarui komentar lama progress bar `1,5 detik` → `1,0 detik`.
  * Menaikkan registrasi Service Worker ke `./sw.js?v=20261228-2-r6` dan `BUILD_TAG` ke `20261228-2-r6`.
* **`sw.js`:** Menaikkan `CACHE_NAME` menjadi `watermark-saturnverfied-v2-20261228-r6` dan seluruh query `CORE_ASSETS` menjadi `?v=20261228-2-r6`.
* **`README.md`:** Diperbarui menyeluruh agar sinkron dengan fitur, struktur file root, nama repo, dan alur kerja `V2 r6`.
* **`sync.js`:** Menyelaraskan header dan `APP_VERSION` menjadi `V2-r6` (`20261228-2-r6`); skema koleksi Firestore `photo_verifications` dan `firestore.rules` tetap identik dengan `V1-r9`.

## V2 r5 — 2026-12-27 (Build: 20261227-2-r5)
**Status:** Perbaikan penempatan & fungsi tombol Flash/Torch, perbaikan auto-rotation HUD & layout landscape, serta perbaikan tab mode sticky
**CACHE_NAME:** `watermark-saturnverfied-v2-20261227-r5`

### Diperbaiki
* **`index.html`:**
  * Memindahkan tombol **Flash / Torch** (`#btnToggleFlash`) keluar dari `.topbar` ke dalam bar atas kiri **HUD kamera live** (`.cam-hud-left`, tepat di sebelah kanan tombol tutup `✕`) dengan ikon petir melingkar `.cam-hud-icon-btn` yang seimbang dengan `[↻ Balik Kamera, ⚙ Atur]` di kanan.
  * Menambahkan tombol **Flash** (`#btnVideoFlash`) pada bar aksi tab **Rekam Video** (muncul hanya saat kamera video aktif).
  * Memperbarui komentar lama `Overlay Guard 1,5 detik` → `1,0 detik`, label versi ke `V2 r5`, dan seluruh query cache-bust ke `?v=20261227-2-r5`.
* **`app.js`:**
  * Menghapus patch `initV2R3Enhancements()` yang memakai `document.querySelectorAll("video")` (selalu gagal menemukan stream karena `photoHiddenVideoEl` dan `hiddenVideoEl` tidak pernah dipasang ke DOM).
  * Mengintegrasikan kontrol torch langsung ke `photoMediaStream` dan `mediaStream` di dalam IIFE utama: otomatis mengecek `track.getCapabilities()`, mematikan LED (`torch: false`) & mereset status saat kamera ditutup/dibalik/berpindah tab, serta menampilkan toast informatif bila kamera depan atau perangkat tidak mendukung torch.
  * Memperbaiki logika **auto-rotation** (`initV2R5RuntimeHooks`): `--saturn-rot-deg` kini **`0deg`** saat viewport/OS sudah landscape (mencegah ikon ikut miring `-90deg`), dan memakai `devicemotion` (`accelerationIncludingGravity`) hanya saat layar dikunci potret tetapi fisik HP dimiringkan.
  * Menghentikan timer `saturn:second-tick` saat tab disembunyikan (`document.visibilityState === "hidden"`), menambah guard `readyState >= 2` + cek dimensi video sebelum `drawImage`, dan menaikkan registrasi Service Worker ke `./sw.js?v=20261227-2-r5`.
* **`style.css`:**
  * Menghapus aturan `.mode-tabs { position: sticky; top: 0; }` yang membuat tab `Foto / Rekam Video / Riwayat` menyelip ke belakang `.topbar`.
  * Menghapus rotasi ganda (`#btnToggleFlash` + `.cam-hud-icon-btn svg`) dan tidak lagi memutar pill teks `#btnHudAspect`.
  * Menambahkan gaya status Flash ON (ikon petir kuning terisi tanpa garis coret + ring cahaya emas) dan tata letak **landscape** responsif berbasis CSS Grid (top bar ramping 1 baris + viewport maksimal + dock shutter vertikal di sisi kanan, tanpa menutupi watermark).
* **`manifest.json`:** Mengubah `"orientation"` dari `"portrait-primary"` menjadi `"any"` agar rotasi otomatis berfungsi di mode PWA terinstal.
* **`sync.js` & `sw.js`:** Menyinkronkan `APP_VERSION` ke `V2-r5`, `CACHE_NAME` ke `watermark-saturnverfied-v2-20261227-r5`, dan seluruh query aset ke `?v=20261227-2-r5` (skema Firestore & `firestore.rules` tidak berubah).

## V2 r2 — 2026-12-27 (Build: 20261227-2-r2)
**Status:** Pemindahan tombol ganti kamera depan/belakang ke bar atas HUD, penghapusan ikon Kamera HP saat kamera live aktif, dan penambahan tombol pindah mode Rekam Video di dock kanan bawah
**CACHE_NAME:** `watermark-saturnverfied-v2-20261227-r2`

### Diperbaiki & Ditambahkan
* **`index.html`:**
  * Menghapus tombol ikon **Kamera HP** (`#btnHudNativeCam`) dari top HUD saat kamera live aktif (fallback tombol **Kamera HP** di layar utama `#photoMainActions` tetap tersedia ketika kamera live tidak aktif).
  * Memindahkan tombol **Balik Kamera** (`#btnSwitchPhotoFacing`) ke bar atas kanan HUD (di sebelah kiri ikon **⚙ Atur**).
  * Menambahkan tombol **Pindah ke Mode Rekam Video** (`#btnHudSwitchVideo`, ikon kamera video dengan titik lensa merah `#fb7185`) di dock kanan bawah pada posisi tombol balik kamera sebelumnya.
  * Menaikkan label versi dan seluruh query cache-bust ke `V2 r2` / `?v=20261227-2-r2`.
* **`style.css`:**
  * Mengubah `.cam-hud-row` menjadi CSS Grid `1fr auto 1fr` agar tombol rasio **Penuh / Asli** tetap presisi di tengah layar di antara tombol `✕` dan `[Balik Kamera, Pengaturan]`.
  * Memperbesar area sentuh `.cam-hud-icon-btn` menjadi `40×40px` (`gap: 6px` di `.cam-hud-right`), menambah efek putar halus `.cam-hud-flip-btn:active`, dan menghapus `rotate(45deg)` dari `.cam-dock-icon-btn:active`.
  * Menambahkan aksen pinggiran & status aktif rose-red halus (`.cam-dock-icon-btn.is-video-switch`) untuk tombol mode Rekam Video.
* **`app.js`:**
  * Menghapus referensi & listener `#btnHudNativeCam`.
  * Menambahkan `switchPhotoCamToVideoMode()` yang terhubung ke `#btnHudSwitchVideo`: langsung berpindah ke tab **Rekam Video**, menyamakan `facingMode = photoFacingMode`, memberi jeda rilis singkat (`140ms`) agar handle kamera Android/ColorOS terlepas penuh sebelum `getUserMedia` video+audio dijalankan, dan mengaktifkan kamera video otomatis.
  * Menambahkan *guard* `if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;` pada `#btnSwitchPhotoFacing`.
  * Menaikkan registrasi Service Worker ke `./sw.js?v=20261227-2-r2`.
* **`sync.js` & `sw.js`:** Menaikkan `APP_VERSION` ke `V2-r2`, `CACHE_NAME` ke `watermark-saturnverfied-v2-20261227-r2`, dan query aset ke `?v=20261227-2-r2` (skema Firestore & `firestore.rules` tidak berubah).

### Catatan Update Berikutnya (Disimpan)
* **Poin 1:** Disimpan untuk rilis berikutnya (belum diterapkan di `V2 r2`).

## V2 r1 — 2026-12-27 (Build: 20261227-2-r1)
**Status:** Kamera live layar penuh ala bawaan HP (edge-to-edge), perbaikan delay jepret, pindah tombol Share WA ke header Foto Terbaru (teks hijau polos + ikon WhatsApp), dan tombol rana bulat putih cincin luar
**CACHE_NAME:** `watermark-saturnverfied-v2-20261227-r1`

### Diperbaiki & Ditambahkan
* **`index.html` & `style.css`:**
  * Mode kamera live layar penuh (`100dvh`, `edge-to-edge` tanpa bingkai kartu & tanpa ruang hitam kiri–kanan/pillarbox) saat kamera aktif (`body.is-photo-cam-active`).
  * Top HUD (`✕` Tutup, rasio **Penuh / Asli**, ikon **Kamera HP**, **⚙ Atur**, serta chip cepat **Area** & **Keterangan** + input manual inline) ditempatkan rapi di atas *viewport* agar badge **Saturn verified** kanan atas tetap 100% terlihat.
  * Bottom shutter dock (**thumbnail foto terakhir** untuk buka Lightbox, **tombol jepret bulat putih cincin luar** khas kamera bawaan HP, dan **balik kamera**) ditempatkan rapi di bawah *viewport* agar kartu watermark kiri bawah tetap 100% utuh tak tertutupi.
  * Tombol **`Share WA`** (`#btnSharePhotoWa`) dipindahkan ke sisi kanan header **Foto Terbaru Diambil** (jumlah foto `#recentPhotosCount` digeser menempel di samping judul), memakai gaya teks hijau polos (`#25d366`) tanpa kartu pembungkus/bayangan/border dengan ikon SVG WhatsApp inline di sebelah kiri teks.
  * Durasi animasi progress bar *overlay guard* diselaraskan ke **`1000ms`**.
* **`app.js`:**
  * Optimasi latensi jepret foto: kilat rana & getar langsung dieksekusi di awal klik, `drawPhotoLoop` dijeda selama proses *capture* & *overlay*, memakai satu *reusable offscreen canvas* (`photoSnapCanvas`), cache metadata *live preview* (`cachedLiveMeta`) tanpa membaca `localStorage`/DOM tiap frame, dan resolusi *live preview* dibatasi sisi panjang `1280px` sementara hasil jepret tetap tajam hingga `2560px` (JPEG kualitas `0.90`).
  * *Overlay guard* (`1000ms`, *tap-to-dismiss* `300ms`) langsung ditampilkan segera setelah *blob* JPEG selesai dibuat tanpa menunggu IndexedDB; `saveRecord` & `saveRecentPhoto` berjalan paralel (`Promise.allSettled`) di latar belakang lalu memperbarui label status overlay secara dinamis.
  * Helper `computePhotoCrop()` menyamakan *center-crop* antara pratinjau dan JPEG tersimpan 1:1 (default **Penuh**, opsi **Asli**).
  * Flip kamera memakai mode `keepFullscreen` agar layar tidak berkedip kembali ke halaman utama saat berpindah kamera belakang/depan.
  * Tombol Kembali HP menutup input kustom HUD / kamera live layar penuh terlebih dahulu sebelum menampilkan dialog konfirmasi keluar aplikasi.
  * Tombol **`Share WA`** di header Foto Terbaru otomatis tampil & berfungsi memakai foto terbaru di perangkat bahkan setelah aplikasi dimuat ulang.
* **`watermark.js`:** Menambah dukungan `meta.isLivePreview` (cache `getSceneLuma()` TTL `450ms` agar live preview lebih mulus) dan `meta.freshLuma` (sampling segar setiap jepretan foto agar kontras watermark akurat).
* **`sw.js` & `sync.js`:** Menaikkan `CACHE_NAME` ke `watermark-saturnverfied-v2-20261227-r1`, query cache-bust ke `?v=20261227-2-r1`, dan `APP_VERSION` ke `V2-r1` (skema & aturan `firestore.rules` tetap identik dengan `V1-r9`).

## V1 r10 — 2026-12-27 (Build: 20261227-1-r10)
**Status:** Logo InKes default bawaan (tanpa unggah file), toggle tampil/sembunyi otomatis aktif, dan slider skala proporsional dengan default tengah
**CACHE_NAME:** `watermark-saturnverfied-v1-20261227-r10`

### Diperbaiki & Ditambahkan
* **`logo-INKES.webp`:** Ditambahkan (512×502 RGBA WebP) hasil pembersihan latar putih luar transparan dengan *edge decontamination* anti-halo (lingkaran putih, pita, dan tulisan bagian dalam tetap utuh tajam).
* **`watermark.js`:**
  * Logo InKes bawaan (`./logo-INKES.webp` + fallback tertanam data URL WebP 384×376 transparan) langsung dirender di atas judul laporan kiri bawah tanpa unggah file manual.
  * Kunci toggle dinaikkan ke `wdh_wm_show_top_logo_v2` dengan nilai awal `true` (langsung tampil saat aplikasi dibuka).
  * Menambahkan `getTopLogoScale()` dan `setTopLogoScale()` (`wdh_wm_top_logo_scale_v1`) dengan rentang `0.50`–`1.50` (default `1.00` = tepat di tengah indikator, skala proporsional rasio terkunci).
  * Mengabaikan logo kustom unggahan lama (`wdh_wm_custom_top_logo_v1`) pada renderer serta menghapus `./notif-icon.png` dari rantai fallback logo InKes.
* **`index.html`, `style.css`, & `app.js`:**
  * Menghapus input unggah file, tombol **Unggah PNG/WebP/JPG**, pratinjau unggahan, dan tombol **Reset** logo di modal Pengaturan.
  * Menyisakan hanya sakelar **Tampilkan Logo InKes di Atas Judul** (`checked` default) dan slider **Skala Logo InKes** (`50%`–`150%`, default `100%` di tengah dengan label `Kecil • Sedang • Max`).
  * Mengoptimalkan `ensureCustomTopLogoLoaded()` agar memakai ulang cache logo yang sudah dimuat.
  * Menaikkan versi tampilan dan query cache-bust ke `V1 r10` / `20261227-1-r10`.
* **`sw.js` & `sync.js`:** Menaikkan `CACHE_NAME` ke `watermark-saturnverfied-v1-20261227-r10`, memindahkan `./logo-INKES.webp` ke `CORE_ASSETS` agar selalu ter-cache offline, serta menaikkan `APP_VERSION` ke `V1-r10` (aturan `firestore.rules` tidak berubah dari `V1-r9`).

## V1 r5 — 2026-12-26 (Build: 20261226-1-r5)
**Status:** Pembersihan antarmuka foto, strip Foto Terbaru + Lightbox zoom/hapus, dropdown Area & Keterangan, input Personil di layar utama, dan perbaikan bug kode asli/keterangan watermark
**CACHE_NAME:** `watermark-saturnverfied-v1-20261226-r5`

### Diperbaiki & Ditambahkan
* **`index.html` & `style.css`:**
  * Menghapus baris pilihan cepat preset (`Preset: Armor Polos | Armor InKes | Lama Soft`), tombol `Pilih dari Galeri`, kotak banner kode `WDH-...` + `Salin Kode`, teks status panjang, tombol `↓ Simpan Ulang`, dan tombol `Foto Baru` pada mode Foto — menyisakan **Ambil Foto** dan **Share WA**.
  * Memindahkan kolom **Nama Personil / Petugas** ke luar modal Pengaturan, tepat di atas **Area / Lokasi** (tersimpan di `wdh_wm_custom_person_v1`).
  * Mengubah **Area / Lokasi** menjadi dropdown `<select>` dari **Basement 1** hingga **Rooftop** (`Basement 1`, `Lt. 1`–`Lt. 8`, `Rooftop`, `All Area`, + opsi `Lainnya (ketik manual)…`).
  * Mengubah **Keterangan (Opsional)** menjadi dropdown `<select>` (`(Tanpa keterangan)`, `Cek Rutin`, + opsi `Lainnya (ketik manual)…`).
  * Menambahkan strip/grid **Foto Terbaru Diambil** beserta modal **Lightbox** (`Perbesar`/`Perkecil`, `Share WA`, dan `Hapus Foto` dengan konfirmasi).
* **`offline-db.js`:** Menaikkan `DB_VERSION` ke `2` pada DB terpisah `wdh_saturn_offline_db_v1` dan menambah object store `recent_photos` (maks 20 foto terbaru lokal) tanpa menghapus `verify_queue` atau menyentuh DB web utama `monitoring-cs-inkes`.
* **`watermark.js`:** Menambahkan penerusan `meta.areaText` pada `resolvedMeta` (100% *backward-compatible*) sehingga saat keterangan diisi, baris papan menampilkan format `Area : Basement 1 | Cek Rutin` tanpa mengotori kunci `localStorage` `wdh_wm_custom_area_v1`.
* **`app.js`:**
  * Memperbaiki *mismatch* parameter adapter `WDHWatermark.draw()` (`verifyCode` → `kodeAsli`, `date` → `now`, `isVideo` → `includeSeconds`, `userName` → `personName`, dan `areaText`) sehingga kode asli `WDH-...` dan nama akun login tampil akurat (tidak lagi `WDH-00000000-XXXXXX` / `Petugas`).
  * Menyimpan keterangan pada kunci terpisah `wdh_saturn_last_note_v1` agar tidak memengaruhi web utama.
* **`sync.js` & `sw.js`:** Menaikkan `appVersion` ke `V1-r5` dan `CACHE_NAME` ke `watermark-saturnverfied-v1-20261226-r5` (skema koleksi Firestore `photo_verifications` tetap identik).
* **Aset Ikon & Font:** Ketiga ikon PNG baru (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) dan `logo-saturnus.webp` ikut disertakan. Ketiga file font `.woff2` tetap tidak disertakan karena sudah valid di repo.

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
