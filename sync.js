/**
 * sync.js — Sinkronisasi otomatis kode asli WDH ke Firestore (monitoring-db057)
 * Koleksi tujuan: photo_verifications (tanpa upload Google Drive).
 *
 * Dirancang aman untuk offline:
 * - Tidak memblokir boot kamera bila perangkat sedang offline / CDN Firebase gagal dimuat.
 * - Berbagi sesi login Firebase otomatis bila di-host pada domain GitHub Pages yang sama
 *   dengan monitoring-cs-inkes (mis. https://kurasiproject003.github.io/).
 * - Menggunakan set(..., { merge: true }) sehingga retry bersifat idempoten.
 */
(function (global) {
  "use strict";

  const FIREBASE_VERSION = "10.14.1";
  const CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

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

    const pending = await global.WDHOfflineDB.getPendingRecords();
    if (!pending.length) {
      emit({ type: "sync", state: "idle", syncedCount: 0 });
      return { syncedCount: 0, failedCount: 0 };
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
      const user = ctx.auth.currentUser || currentUser;
      if (!user) {
        for (const item of pending) {
          await global.WDHOfflineDB.updateRecord(item.code, {
            syncStatus: "needs_auth",
            lastError: "Login Google diperlukan untuk mencatat kode ke Firestore."
          });
        }
        needsAuthCount = pending.length;
        emit({ type: "sync", state: "needs_auth", needsAuthCount });
        return { syncedCount: 0, failedCount: 0, needsAuthCount };
      }

      const fv = global.firebase.firestore.FieldValue;
      const Ts = global.firebase.firestore.Timestamp;

      for (const item of pending) {
        try {
          const capDate = new Date(Number(item.capturedAtMs || Date.now()));
          const capParts = (global.WdhWatermark && typeof global.WdhWatermark.getJakartaParts === "function")
            ? global.WdhWatermark.getJakartaParts(capDate)
            : null;
          const dateKeyVal = capParts ? capParts.dateKey : (item.dateKey || "");
          const timeStrVal = capParts
            ? ((item.mediaType === "video") ? capParts.timeHms : capParts.timeHm)
            : (item.timeStr || "");

          const payload = {
            code: item.code,
            verifyCode: item.code,
            uid: user.uid,
            personName: (item.personName || (global.localStorage && localStorage.getItem("wdh_wm_custom_person_v1")) || "").trim() || user.displayName || user.email || "Petugas",
            userName: user.displayName || user.email || "Petugas",
            userEmail: user.email || "",
            dateKey: dateKeyVal,
            timeStr: timeStrVal,
            waktuLabel: item.capturedWib || (capParts ? ((item.mediaType === "video") ? capParts.waktuVideo : capParts.waktuPhoto) : ""),
            area: item.area || "Area Umum",
            mediaType: item.mediaType || "photo",
            status: "captured",
            driveUrl: "",
            photoUrl: "",
            hasDriveBackup: false,
            sessionLabel: "",
            note: item.note || "",
            headerTitle: item.headerTitle || "LAPORAN HARIAN",
            template: item.template || "armor_clean",
            coords: item.coords || "",
            address: item.address || "",
            mimeType: item.mimeType || "",
            fileName: item.fileName || "",
            fileSize: Number(item.fileSize || 0),
            sha256: item.sha256 || "",
            source: "watermark-saturnverfied",
            offlineMode: true,
            syncedOffline: Boolean(item.wasOffline),
            capturedAtMs: Number(item.capturedAtMs || Date.now()),
            capturedAt: Ts.fromMillis(Number(item.capturedAtMs || Date.now())),
            archivedAt: null,
            syncedAtMs: Date.now(),
            syncedAt: fv.serverTimestamp(),
            appVersion: "V1-r4"
          };

          await ctx.db
            .collection("photo_verifications")
            .doc(item.code)
            .set(payload, { merge: true });

          await global.WDHOfflineDB.updateRecord(item.code, {
            syncStatus: "synced",
            syncedAtMs: Date.now(),
            lastError: "",
            uid: user.uid
          });
          syncedCount++;
        } catch (err) {
          failedCount++;
          await global.WDHOfflineDB.updateRecord(item.code, {
            syncStatus: "failed",
            retryCount: Number(item.retryCount || 0) + 1,
            lastError: err && err.message ? err.message : "Gagal menulis ke Firestore."
          });
        }
      }

      emit({ type: "sync", state: "done", syncedCount, failedCount });
      return { syncedCount, failedCount, needsAuthCount };
    } catch (err) {
      emit({ type: "sync", state: "error", message: err && err.message ? err.message : String(err) });
      return { syncedCount, failedCount: pending.length, error: err && err.message };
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
    hasValidConfig,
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
