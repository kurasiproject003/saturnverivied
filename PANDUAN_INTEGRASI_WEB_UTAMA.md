# Panduan Integrasi ke Web Utama `monitoring-cs-inkes`

*(Berkas referensi internal — jangan diunggah ke root publik aplikasi jika tidak diperlukan.)*

## 1. Menyisipkan Tautan di Sidebar `#leftDrawer` (`index.html` repo `monitoring-cs-inkes`)

Gunakan **tautan navigasi biasa** (bukan `<iframe>`) supaya izin kamera, instalasi PWA terpisah, dan auto-download Galeri berjalan lancar tanpa hambatan browser:

```html
<!-- Tambahkan di dalam #leftDrawer pada monitoring-cs-inkes -->
<a
  id="btnDrawerSaturnOffline"
  class="drawer-quick-item"
  href="https://kurasiproject003.github.io/watermark-saturnverfied/?from=main"
>
  Kamera Saturn Offline
</a>
```

**Catatan rilis di repo utama:**
1. Naikkan `CACHE_NAME` di `sw.js` repo `monitoring-cs-inkes` (contoh dari `monitoring-cs-inkes-v20261226-68-r4` ke `monitoring-cs-inkes-v20261227-69-r1`).
2. Samakan label versi UI dan catat perubahan pada `CHANGELOG.md` repo utama.
3. Parameter `?from=main` otomatis memunculkan tombol **← Kembali** di pojok atas `watermark-saturnverfied`.

---

## 2. Cek Penanganan `driveUrl` Kosong di `cek.js` (`monitoring-cs-inkes`)

Karena mode offline **tidak mengunggah ke Google Drive**, dokumen yang dikirim ke koleksi `photo_verifications` memiliki:

```json
{
  "code": "WDH-20261226-XXXXXX",
  "status": "captured",
  "source": "watermark-saturnverfied",
  "hasDriveBackup": false,
  "driveUrl": "",
  "sha256": "..."
}
```

Pastikan pada `cek.js` saat menampilkan hasil pencarian `photo_verifications`:
* Bila `data.driveUrl` kosong atau `data.hasDriveBackup === false`, **sembunyikan tombol "Buka di Google Drive"** dan tampilkan keterangan:
  **"Valid — Tercatat di Sistem (Arsip Galeri Perangkat / Mode Offline, Tanpa Drive)."**
* Bila `data.sha256` tersedia, opsional tampilkan 12 karakter awal hash sebagai penegas integritas berkas asli.

---

## 3. Verifikasi Izin `firestore.rules` (`monitoring-db057`)

Pastikan aturan Firestore mengizinkan pengguna login (`request.auth != null`) untuk membuat dan memperbarui dokumen di koleksi `photo_verifications` dengan `uid == request.auth.uid`:

```javascript
match /photo_verifications/{code} {
  allow read: if true; // sesuaikan kebutuhan verifikasi cek.html
  allow create: if request.auth != null
                && request.resource.data.uid == request.auth.uid;
  allow update: if request.auth != null
                && resource.data.uid == request.auth.uid
                && request.resource.data.uid == request.auth.uid;
}
```
*(Sesuaikan kembali dengan aturan keamanan produksi yang sudah berjalan di Firebase Console agar tidak menimpa aturan `users`, `reports`, atau `settings`.)*

---

## 4. Checklist Pengujian Wajib di HP (Android / ColorOS)

1. Timpa `firebase-config.js` di repo baru dengan file asli dari root `monitoring-cs-inkes`.
2. Buka `https://kurasiproject003.github.io/watermark-saturnverfied/` saat **online** minimal 1 kali (tunggu beberapa detik agar Service Worker selesai mengunduh aset).
3. Login lewat web utama (atau klik **Masuk Google** di `watermark-saturnverfied`), pastikan label **Akun** terbaca.
4. Aktifkan **Mode Pesawat**:
   * Refresh halaman — kamera tetap terbuka instan.
   * Uji 3 preset (`Armor Polos`, `Armor InKes`, `Lama Soft`) + atur transparansi latar kartu hingga **0%** — pastikan **kotak putih solid `KODE ASLI`** tetap putih opaque & terbaca tajam.
   * Ubah judul header menjadi `EVENT`, unggah logo kustom, tekan **Terapkan** (dan uji tombol **Batal**).
   * Ambil 1 foto — file masuk ke folder **Downloads** / album Download Galeri, status tab Riwayat menampilkan `Menunggu Jaringan`.
   * Rekam 1 video pendek — pastikan overlay live jalan dan video masuk ke **Downloads**.
   * Uji tombol **Share WA**.
5. Matikan **Mode Pesawat** (nyalakan Wi-Fi/Data) — tunggu beberapa detik atau tekan **↻ Sinkronkan**. Pastikan badge status berubah menjadi **`Tercatat di Server`** dan kode lolos dicek di `cek.html`!
