/**
 * offline-db.js — Wrapper IndexedDB khusus repo watermark-saturnverfied.
 * Menggunakan nama DB terpisah agar tidak pernah bentrok dengan monitoring-cs-inkes.
 */
(function (global) {
  "use strict";

  const DB_NAME = "wdh_saturn_offline_db_v1";
  const DB_VERSION = 2;
  const STORE_QUEUE = "verify_queue";
  const STORE_PHOTOS = "recent_photos";
  const MAX_RECENT_PHOTOS = 20;

  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in global)) {
        reject(new Error("IndexedDB tidak didukung browser ini."));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          const store = db.createObjectStore(STORE_QUEUE, { keyPath: "code" });
          store.createIndex("by_sync_status", "syncStatus", { unique: false });
          store.createIndex("by_captured_ms", "capturedAtMs", { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          const photoStore = db.createObjectStore(STORE_PHOTOS, { keyPath: "code" });
          photoStore.createIndex("by_captured_ms", "capturedAtMs", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error("Gagal membuka IndexedDB."));
      };
    });
    return dbPromise;
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Transaksi IndexedDB gagal."));
      tx.onabort = () => reject(tx.error || new Error("Transaksi IndexedDB dibatalkan."));
    });
  }

  async function saveRecord(record) {
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    const entry = Object.assign(
      {
        syncStatus: "pending_sync", // pending_sync | synced | failed | needs_auth
        retryCount: 0,
        lastError: "",
        syncedAtMs: 0,
        createdAtMs: Date.now()
      },
      record
    );
    store.put(entry);
    await txDone(tx);
    return entry;
  }

  async function updateRecord(code, patch) {
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    const existing = await new Promise((resolve, reject) => {
      const req = store.get(code);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (!existing) {
      await txDone(tx);
      return null;
    }
    const updated = Object.assign({}, existing, patch);
    store.put(updated);
    await txDone(tx);
    return updated;
  }

  async function getAllRecords() {
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const store = tx.objectStore(STORE_QUEUE);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (b.capturedAtMs || 0) - (a.capturedAtMs || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function getPendingRecords() {
    const all = await getAllRecords();
    return all.filter((r) => r.syncStatus !== "synced");
  }

  async function deleteRecord(code) {
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).delete(code);
    await txDone(tx);
  }

  async function clearSyncedRecords() {
    const all = await getAllRecords();
    const synced = all.filter((r) => r.syncStatus === "synced");
    if (!synced.length) return 0;
    const db = await openDb();
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    for (const item of synced) {
      store.delete(item.code);
    }
    await txDone(tx);
    return synced.length;
  }

  // ---------------- Foto Terbaru (Pratinjau Lokal di IndexedDB) ----------------
  async function saveRecentPhoto(photo) {
    const db = await openDb();
    const tx = db.transaction(STORE_PHOTOS, "readwrite");
    const store = tx.objectStore(STORE_PHOTOS);
    const entry = Object.assign(
      {
        capturedAtMs: Date.now(),
        mimeType: "image/jpeg"
      },
      photo
    );
    store.put(entry);
    await txDone(tx);

    // Pangkas otomatis agar penyimpanan HP tetap ringan (hanya hapus pratinjau lokal tertua)
    try {
      const list = await getRecentPhotos(200);
      if (list.length > MAX_RECENT_PHOTOS) {
        const toDrop = list.slice(MAX_RECENT_PHOTOS);
        const pruneTx = db.transaction(STORE_PHOTOS, "readwrite");
        const pruneStore = pruneTx.objectStore(STORE_PHOTOS);
        for (const old of toDrop) {
          pruneStore.delete(old.code);
        }
        await txDone(pruneTx);
      }
    } catch (_) {}
    return entry;
  }

  async function getRecentPhotos(limit = MAX_RECENT_PHOTOS) {
    const db = await openDb();
    const tx = db.transaction(STORE_PHOTOS, "readonly");
    const store = tx.objectStore(STORE_PHOTOS);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (b.capturedAtMs || 0) - (a.capturedAtMs || 0));
        resolve(limit > 0 ? list.slice(0, limit) : list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function getRecentPhoto(code) {
    const db = await openDb();
    const tx = db.transaction(STORE_PHOTOS, "readonly");
    const store = tx.objectStore(STORE_PHOTOS);
    return new Promise((resolve, reject) => {
      const req = store.get(code);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteRecentPhoto(code) {
    const db = await openDb();
    const tx = db.transaction(STORE_PHOTOS, "readwrite");
    tx.objectStore(STORE_PHOTOS).delete(code);
    await txDone(tx);
  }

  global.WDHOfflineDB = {
    DB_NAME,
    DB_VERSION,
    MAX_RECENT_PHOTOS,
    openDb,
    saveRecord,
    updateRecord,
    getAllRecords,
    getPendingRecords,
    deleteRecord,
    clearSyncedRecords,
    saveRecentPhoto,
    getRecentPhotos,
    getRecentPhoto,
    deleteRecentPhoto
  };
})(window);
