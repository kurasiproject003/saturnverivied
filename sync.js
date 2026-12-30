/**
 * sync.js — Sinkronisasi otomatis kode asli WDH ke Firestore (monitoring-db057)
 * Versi: V2-r15 (20261230-2-r15)
 * Koleksi tujuan: photo_verifications (tanpa upload Google Drive).
 *
 * Pembaruan V2-r15:
 * - Sinkronisasi APP_VERSION ke V2-r15 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r14:
 * - Sinkronisasi APP_VERSION ke V2-r14 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r13:
 * - Sinkronisasi APP_VERSION ke V2-r13 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r12:
 * - Sinkronisasi APP_VERSION ke V2-r12 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r11:
 * - Sinkronisasi APP_VERSION ke V2-r11 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r6:
 * - Sinkronisasi APP_VERSION ke V2-r6 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r5:
 * - Sinkronisasi APP_VERSION ke V2-r5 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r2:
 * - Sinkronisasi APP_VERSION ke V2-r2 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V2-r1:
 * - Sinkronisasi APP_VERSION ke V2-r1 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V1-r10:
 * - Sinkronisasi APP_VERSION ke V1-r10 (skema Firestore & rules tetap identik dengan V1-r9).
 * Pembaruan V1-r9:
 * - Mode tamu (`authMode: "guest_local"`) dengan `guestDeviceId` unik di localStorage
 *   sehingga kode verifikasi tetap tercatat tanpa memaksa login email / signInAnonymously().
 * - Sesi akun Google utama di domain yang sama tetap aman tanpa tertimpa anonymous auth.
 * - Dokumen tamu ditulis create-only (uid: "", tanpa merge: true) agar tidak dapat menimpa
 *   data yang sudah ada di server.
 * - Jika Firestore Rules belum mengizinkan guest_local (`permission-denied`), status
 *   ditandai `needs_auth` agar mudah ditindaklanjuti atau dilanjutkan lewat Login Google.
 */
(function (global) {
  "use strict";

  const FIREBASE_VERSION = "10.14.1";
  const CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const GUEST_DEVICE_KEY = "wdh_saturn_guest_device_id_v1";
  const APP_VERSION = "V2-r15";

  let sdkPromise = null;
  let initialized = false;
  let authInstance = null;
  let dbInstance = null;
  let currentUser = null;
  let isSyncing = false;
  const listeners = new Set();

  function emit(status) {
    for (const cb of listeners) {
      try {
        cb(status);
      } catch (_) {}
    }
  }

  function hasValidConfig() {
    const cfg = global.WDH_FIREBASE_CONFIG;
    return Boolean(cfg && cfg.apiKey && String(cfg.apiKey).trim().length > 10 && cfg.projectId);
  }

  function randomHex(len) {
    const out = [];
    if (global.crypto && global.crypto.getRandomValues) {
      const buf = new Uint8Array(Math.ceil(len / 2));
      global.crypto.getRandomValues(buf);
      for (const b of buf) out.push(b.toString(16).padStart(2, "0"));
    } else {
      for (let i = 0; i < len; i++) out.push(Math.floor(Math.random() * 16).toString(16));
    }
    return out.join("").slice(0, len);
  }

  function getGuestDeviceId() {
    try {
      let existing = (global.localStorage && localStorage.getItem(GUEST_DEVICE_KEY)) || "";
      existing = String(existing).trim();
      if (/^gst-[a-z0-9-]{8,48}$/i.test(existing)) return existing;
      const generated = (global.crypto && typeof global.crypto.randomUUID === "function")
        ? `gst-${global.crypto.randomUUID().toLowerCase().slice(0, 24)}`
        : `gst-${Date.now().toString(36)}-${randomHex(10)}`;
      if (global.localStorage) localStorage.setItem(GUEST_DEVICE_KEY, generated);
      return generated;
    } catch (_) {
      return `gst-${Date.now().toString(36)}-${randomHex(8)}`;
    }
  }

  function getGuestDeviceShort() {
    const id = getGuestDeviceId();
    return id.slice(-4).toUpperCase();
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-wdh-src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "1") return resolve();
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Gagal memuat " + src)), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.dataset.wdhSrc = src;
      s.onload = () => {
        s.dataset.loaded = "1";
        resolve();
      };
      s.onerror = () => reject(new Error("Gagal memuat " + src));
      document.head.appendChild(s);
    });
  }

  async function ensureFirebase() {
    if (initialized && dbInstance && authInstance) {
      return { auth: authInstance, db: dbInstance, user: currentUser };
    }
    if (!hasValidConfig()) {
      return { error: "config_missing" };
    }
    if (!navigator.onLine) {
      return { error: "offline" };
    }
    if (!sdkPromise) {
      sdkPromise = (async () => {
        await loadScript(`${CDN_BASE}/firebase-app-compat.js`);
        await loadScript(`${CDN_BASE}/firebase-auth-compat.js`);
        await loadScript(`${CDN_BASE}/firebase-firestore-compat.js`);
        if (!global.firebase) throw new Error("Firebase SDK tidak tersedia.");
        if (!global.firebase.apps.length) {
          global.firebase.initializeApp(global.WDH_FIREBASE_CONFIG);
        }
        authInstance = global.firebase.auth();
        dbInstance = global.firebase.firestore();
        initialized = true;
        authInstance.onAuthStateChanged((user) => {
          currentUser = user || null;
          emit({ type: "auth", user: currentUser });
          if (currentUser && navigator.onLine) {
            syncPending().catch(() => {});
          }
        });
        return { auth: authInstance, db: dbInstance, user: authInstance.currentUser };
      })().catch((err) => {
        sdkPromise = null;
        throw err;
      });
    }
    return sdkPromise;
  }

  async function signInWithGoogle() {
    if (!hasValidConfig()) {
      throw new Error("firebase-config.js belum berisi apiKey monitoring-db057.");
    }
    if (!navigator.onLine) {
      throw new Error("Tidak ada koneksi internet untuk login.");
    }
    const { auth } = await ensureFirebase();
    const provider = new global.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const res = await auth.signInWithPopup(provider);
    currentUser = res.user || null;
    emit({ type: "auth", user: currentUser });
    await syncPending();
    return currentUser;
  }

  async function signOut() {
    if (!authInstance) return;
    await authInstance.signOut();
    currentUser = null;
    emit({ type: "auth", user: null });
  }

  async function computeSha256(blob) {
    try {
      if (!blob || !global.crypto || !global.crypto.subtle) return "";
      const buf = await blob.arrayBuffer();
      const hashBuf = await global.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch (_) {
      return "";
    }
  }

  async function syncPending() {
    if (isSyncing) return { skipped: true, reason: "busy" };
    if (!hasValidConfig()) {
      emit({ type: "sync", state: "config_missing" });
      return { skipped: true, reason: "config_missing" };
    }
    if (!navigator.onLine) {
      emit({ type: "sync", state: "offline" });
      return { skipped: true, reason: "offline" };
    }

    let pending = [];
    try {
      pending = await global.WDHOfflineDB.getPendingRecords();
    } catch (_) {
      emit({ type: "sync", state: "error", message: "IndexedDB tidak dapat dibaca." });
      return { skipped: true, reason: "db_error" };
    }
    if (!pending.length) {
      emit({ type: "sync", state: "idle", syncedCount: 0 });
      return { syncedCount: 0, failedCount: 0, needsAuthCount: 0 };
    }

    isSyncing = true;
    emit({ type: "sync", state: "running", total: pending.length });

    let syncedCount = 0;
    let failedCount = 0;
    let needsAuthCount = 0;

    try {
      const ctx = await ensureFirebase();
      if (ctx.error) {
        emit({ type: "sync", state: ctx.error });
        return { skipped: true, reason: ctx.error };
      }

      // Tidak memanggil signInAnonymously() agar sesi akun Google utama tidak terganggu.
      const user = ctx.auth.currentUser || currentUser;
      const isGuest = !user;
      const guestDeviceId = getGuestDeviceId();
      const fv = global.firebase.firestore.FieldValue;
      const Ts = global.firebase.firestore.Timestamp;

      for (const item of pending) {
        try {
          const code = String(item.code || "").trim();
          if (!/^WDH-[0-9]{8}-[A-Z2-9]{6}$/.test(code)) {
            throw new Error("Format kode WDH tidak valid.");
          }

          const capDate = new Date(Number(item.capturedAtMs || Date.now()));
          const capParts = (global.WdhWatermark && typeof global.WdhWatermark.getJakartaParts === "function")
            ? global.WdhWatermark.getJakartaParts(capDate)
            : null;
          const dateKeyVal = capParts ? capParts.dateKey : (item.dateKey || "");
          const timeStrVal = capParts
            ? ((item.mediaType === "video") ? capParts.timeHms : capParts.timeHm)
            : (item.timeStr || "");
          const savedPerson = (global.localStorage && localStorage.getItem("wdh_wm_custom_person_v1")) || "";
          const personNameVal = (String(item.personName || savedPerson || "").trim()
            || (user ? (user.displayName || user.email || "Petugas") : "Petugas")).slice(0, 80);

          const payload = {
            code,
            verifyCode: code,
            uid: isGuest ? "" : user.uid,
            authMode: isGuest ? "guest_local" : "google",
            guestDeviceId,
            personName: personNameVal,
            userName: isGuest ? personNameVal : (user.displayName || user.email || personNameVal),
            userEmail: isGuest ? "" : (user.email || ""),
            dateKey: String(dateKeyVal).slice(0, 10),
            timeStr: String(timeStrVal).slice(0, 12),
            waktuLabel: String(
              item.capturedWib || (capParts ? ((item.mediaType === "video") ? capParts.waktuVideo : capParts.waktuPhoto) : "")
            ).slice(0, 80),
            area: (String(item.area || "").trim() || "Area Umum").slice(0, 80),
            mediaType: item.mediaType === "video" ? "video" : "photo",
            status: "captured",
            driveUrl: "",
            photoUrl: "",
            hasDriveBackup: false,
            sessionLabel: "",
            note: String(item.note || "").slice(0, 120),
            headerTitle: String(item.headerTitle || "LAPORAN HARIAN").slice(0, 60),
            template: "armor_clean",
            coords: String(item.coords || "").slice(0, 120),
            address: String(item.address || "").slice(0, 260),
            mimeType: String(item.mimeType || "").slice(0, 60),
            fileName: String(item.fileName || "").slice(0, 120),
            fileSize: Math.max(0, Number(item.fileSize || 0)),
            sha256: /^[a-f0-9]{64}$/i.test(String(item.sha256 || "")) ? String(item.sha256).toLowerCase() : "",
            source: "watermark-saturnverfied",
            offlineMode: true,
            syncedOffline: Boolean(item.wasOffline),
            capturedAtMs: Number(item.capturedAtMs || Date.now()),
            capturedAt: Ts.fromMillis(Number(item.capturedAtMs || Date.now())),
            archivedAt: null,
            syncedAtMs: Date.now(),
            syncedAt: fv.serverTimestamp(),
            appVersion: APP_VERSION
          };

          const docRef = ctx.db.collection("photo_verifications").doc(code);
          if (isGuest) {
            // Create-only untuk mode tamu: gagal bila dokumen sudah ada atau rules belum mengizinkan guest_local
            await docRef.set(payload);
          } else {
            // Idempoten untuk akun Google terautentikasi
            await docRef.set(payload, { merge: true });
          }

          await global.WDHOfflineDB.updateRecord(code, {
            syncStatus: "synced",
            authMode: payload.authMode,
            syncedAtMs: Date.now(),
            lastError: "",
            uid: payload.uid
          });
          syncedCount++;
        } catch (err) {
          const errCode = err && err.code ? String(err.code) : "";
          const errMsg = err && err.message ? String(err.message) : "Gagal menulis ke Firestore.";
          const isPermDenied = errCode === "permission-denied" || /permission[-_\s]?denied|insufficient permissions/i.test(errMsg);
          if (isPermDenied && isGuest) {
            needsAuthCount++;
            await global.WDHOfflineDB.updateRecord(item.code, {
              syncStatus: "needs_auth",
              retryCount: Number(item.retryCount || 0) + 1,
              lastError: "Firestore belum mengizinkan mode tamu (guest_local) atau kode sudah terdaftar. Terapkan firestore.rules V1-r9 atau Masuk Google."
            });
          } else {
            failedCount++;
            await global.WDHOfflineDB.updateRecord(item.code, {
              syncStatus: "failed",
              retryCount: Number(item.retryCount || 0) + 1,
              lastError: errMsg
            });
          }
        }
      }

      emit({ type: "sync", state: needsAuthCount > 0 && syncedCount === 0 ? "needs_auth" : "done", syncedCount, failedCount, needsAuthCount });
      return { syncedCount, failedCount, needsAuthCount };
    } catch (err) {
      emit({ type: "sync", state: "error", message: err && err.message ? err.message : String(err) });
      return { syncedCount, failedCount: pending.length, needsAuthCount, error: err && err.message };
    } finally {
      isSyncing = false;
    }
  }

  function onChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function getUser() {
    return currentUser;
  }

  function startAutoSync() {
    global.addEventListener("online", () => {
      emit({ type: "network", online: true });
      syncPending().catch(() => {});
    });
    global.addEventListener("offline", () => {
      emit({ type: "network", online: false });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        ensureFirebase()
          .then(() => syncPending())
          .catch(() => {});
      }
    });
    if (navigator.onLine && hasValidConfig()) {
      ensureFirebase()
        .then(() => syncPending())
        .catch(() => {});
    }
  }

  global.WDHSync = {
    APP_VERSION,
    hasValidConfig,
    getGuestDeviceId,
    getGuestDeviceShort,
    ensureFirebase,
    signInWithGoogle,
    signOut,
    computeSha256,
    syncPending,
    onChange,
    getUser,
    startAutoSync
  };
})(window);
