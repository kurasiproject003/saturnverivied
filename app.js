/**
 * app.js — Pengendali utama Saturn Verified Offline
 * Menangani: Mode Foto (native capture + galeri), Mode Video (live canvas + MediaRecorder),
 * Auto-download ke Downloads/Galeri, Web Share WA + fallback wa.me,
 * Antrean IndexedDB + sinkronisasi otomatis kode asli WDH ke Firestore.
 */
(function () {
  "use strict";

  // =========================================================================
  // Adapter: menjembatani window.WdhWatermark (asli V68 r5) ke antarmuka app.js
  // =========================================================================
  const WM_KEYS = {
    template: "wdh_wm_template_v2",
    helmetAlpha: "wdh_wm_helmet_alpha_v2",
    panelAlpha: "wdh_wm_panel_alpha_v1",
    cardScale: "wdh_wm_card_scale_v2",
    headerTitle: "wdh_wm_header_title_v1",
    showAddress: "wdh_wm_show_address_v1",
    showCoords: "wdh_wm_show_coords_v1",
    customAddress: "wdh_wm_custom_address_v1",
    customCoords: "wdh_wm_custom_coords_v1",
    customArea: "wdh_wm_custom_area_v1",
    customTopLogo: "wdh_wm_custom_top_logo_v1",
    topLogoAlpha: "wdh_wm_top_logo_alpha_v1"
  };

  let cachedLogos = null;
  let logosLoadingPromise = null;

  function loadAllLogos() {
    const core = window.WdhWatermark;
    if (!core || typeof core.loadLogos !== "function") return Promise.resolve({});
    if (!logosLoadingPromise) {
      logosLoadingPromise = core.loadLogos().then((res) => {
        cachedLogos = res || {};
        return cachedLogos;
      }).catch(() => {
        logosLoadingPromise = null;
        return cachedLogos || {};
      });
    }
    return logosLoadingPromise;
  }

  function formatDMS(lat, lng) {
    function toDms(deg, pos, neg) {
      const dir = deg >= 0 ? pos : neg;
      const abs = Math.abs(Number(deg) || 0);
      const d = Math.floor(abs);
      const minFloat = (abs - d) * 60;
      const m = Math.floor(minFloat);
      const s = ((minFloat - m) * 60).toFixed(1);
      return `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(4, "0")}"${dir}`;
    }
    return `${toDms(lat, "N", "S")}, ${toDms(lng, "E", "W")}`;
  }

  function getWmApi() {
    const core = window.WdhWatermark;
    if (!core) return null;
    return {
      KEYS: WM_KEYS,
      DEFAULT_HEADER_TITLE: "LAPORAN HARIAN",
      getTemplate: () => core.getTemplate(),
      setTemplate: (tpl) => core.setTemplate(tpl),
      getSettings: () => {
        const customAddr = core.getCustomAddress();
        const customCrds = core.getCustomCoords();
        const customLogo = core.getCustomTopLogo();
        const customArea = (localStorage.getItem(WM_KEYS.customArea) || "").trim();
        const customPerson = (localStorage.getItem("wdh_wm_custom_person_v1") || "").trim();
        return {
          template: core.getTemplate(),
          panelAlpha: core.getPanelAlpha(),
          helmetAlpha: core.getHelmetAlpha(),
          cardScale: core.getCardScale(),
          headerTitle: core.getHeaderTitle(),
          topLogo: customLogo,
          customTopLogo: customLogo,
          showTopLogo: typeof core.getShowTopLogo === "function" ? core.getShowTopLogo() : true,
          topLogoAlpha: 1,
          showAddress: core.getShowAddress(),
          showCoords: core.getShowCoords(),
          address: customAddr,
          customAddress: customAddr,
          coords: customCrds,
          customCoords: customCrds,
          area: customArea,
          personName: customPerson,
          customPersonName: customPerson
        };
      },
      applySettings: (patch = {}) => {
        if (patch.template !== undefined) core.setTemplate(patch.template);
        if (patch.headerTitle !== undefined) core.setHeaderTitle(patch.headerTitle);
        if (patch.panelAlpha !== undefined) core.setPanelAlpha(patch.panelAlpha);
        if (patch.helmetAlpha !== undefined) core.setHelmetAlpha(patch.helmetAlpha);
        if (patch.cardScale !== undefined) core.setCardScale(patch.cardScale);
        if (patch.showTopLogo !== undefined && typeof core.setShowTopLogo === "function") core.setShowTopLogo(Boolean(patch.showTopLogo));
        if (patch.topLogo !== undefined) core.setCustomTopLogo(patch.topLogo);
        if (patch.showAddress !== undefined) core.setShowAddress(patch.showAddress);
        if (patch.showCoords !== undefined) core.setShowCoords(patch.showCoords);
        if (patch.customAddress !== undefined) core.setCustomAddress(patch.customAddress);
        else if (patch.address !== undefined) core.setCustomAddress(patch.address);
        if (patch.customCoords !== undefined) core.setCustomCoords(patch.customCoords);
        else if (patch.coords !== undefined) core.setCustomCoords(patch.coords);
        if (patch.customTopLogo !== undefined) core.setCustomTopLogo(patch.customTopLogo);
        if (patch.area !== undefined) {
          localStorage.setItem(WM_KEYS.customArea, String(patch.area || "").trim());
        }
        if (patch.personName !== undefined || patch.customPersonName !== undefined) {
          const pVal = String((patch.personName !== undefined ? patch.personName : patch.customPersonName) || "").trim();
          try { localStorage.setItem("wdh_wm_custom_person_v1", pVal); } catch (_) {}
        }
        // Reset cached logo promise so top logo reloads on next draw
        logosLoadingPromise = null;
      },
      ensureBrandAssets: () => loadAllLogos(),
      ensureCustomTopLogoLoaded: () => {
        logosLoadingPromise = null;
        return loadAllLogos();
      },
      generateVerifyCode: (date) => core.generateVerifyCode(date),
      getWibParts: (date) => {
        const p = core.getJakartaParts(date);
        return {
          ...p,
          timeStr: p.timeHm,
          timeHms: p.timeHms,
          dateKey: p.dateKey,
          waktuPhoto: p.waktuPhoto,
          waktuVideo: p.waktuVideo
        };
      },
      formatDMS,
      draw: (ctx, w, h, opts = {}) => {
        const now = opts.now instanceof Date ? opts.now : (opts.date instanceof Date ? opts.date : new Date());
        const isVideo = Boolean(opts.includeSeconds || opts.isVideo);
        const parts = core.getJakartaParts(now);
        const areaStr = String(opts.area || localStorage.getItem(WM_KEYS.customArea) || "All Area").trim();
        const noteStr = String(opts.note || "").trim();
        const areaDisplay = opts.areaText ? String(opts.areaText).trim() : (noteStr ? `${areaStr} | ${noteStr}` : areaStr);
        const savedPerson = (localStorage.getItem("wdh_wm_custom_person_v1") || "").trim();
        const personStr = String(opts.personName || savedPerson || opts.userName || "Petugas").trim();
        const codeStr = String(opts.verifyCode || opts.code || opts.kodeAsli || "WDH-00000000-XXXXXX").trim();
        const meta = {
          template: opts.template || core.getTemplate(),
          waktuText: opts.waktuText || (isVideo ? parts.waktuVideo : parts.waktuPhoto),
          personilText: personStr + " • " + areaStr,
          areaText: areaDisplay,
          alamatText: opts.address || core.getCustomAddress() || core.DEFAULT_ADDRESS,
          kodeAsli: codeStr,
          headerTitle: opts.headerTitle || core.getHeaderTitle(),
          showAddress: typeof opts.showAddress === "boolean" ? opts.showAddress : core.getShowAddress(),
          showCoords: typeof opts.showCoords === "boolean" ? opts.showCoords : core.getShowCoords(),
          coordsText: opts.coords || core.getCustomCoords() || ""
        };
        core.draw(ctx, w, h, meta, cachedLogos || {});
      }
    };
  }
  window.WDHWatermark = getWmApi();


  const $ = (id) => document.getElementById(id);

  // Elemen utama
  const el = {
    btnBackMain: $("btnBackMain"),
    btnOpenSettings: $("btnOpenSettings"),
    netDot: $("netDot"),
    netLabel: $("netLabel"),
    pendingLabel: $("pendingLabel"),
    authLabel: $("authLabel"),
    btnSyncNow: $("btnSyncNow"),
    btnLoginGoogle: $("btnLoginGoogle"),
    configNotice: $("configNotice"),
    tabHistoryCount: $("tabHistoryCount"),
    inputMetaSection: $("inputMetaSection"),
    inputPersonName: $("inputPersonName"),
    selectArea: $("selectArea"),
    inputAreaCustom: $("inputAreaCustom"),
    selectNote: $("selectNote"),
    inputNoteCustom: $("inputNoteCustom"),
    // Foto
    viewPhoto: $("viewPhoto"),
    nativeCameraInput: $("nativeCameraInput"),
    photoPlaceholder: $("photoPlaceholder"),
    photoPreviewCanvas: $("photoPreviewCanvas"),
    btnTakePhoto: $("btnTakePhoto"),
    btnSharePhotoWa: $("btnSharePhotoWa"),
    // Foto Terbaru Diambil
    recentPhotosSection: $("recentPhotosSection"),
    recentPhotosCount: $("recentPhotosCount"),
    recentPhotosGrid: $("recentPhotosGrid"),
    recentPhotosEmpty: $("recentPhotosEmpty"),
    // Lightbox Foto Terbaru
    photoLightboxModal: $("photoLightboxModal"),
    lightboxTitle: $("lightboxTitle"),
    lightboxMeta: $("lightboxMeta"),
    btnCloseLightbox: $("btnCloseLightbox"),
    lightboxStage: $("lightboxStage"),
    lightboxImg: $("lightboxImg"),
    btnZoomOut: $("btnZoomOut"),
    lightboxZoomLabel: $("lightboxZoomLabel"),
    btnZoomIn: $("btnZoomIn"),
    btnLightboxShareWa: $("btnLightboxShareWa"),
    btnLightboxDelete: $("btnLightboxDelete"),
    // Video
    viewVideo: $("viewVideo"),
    recBadge: $("recBadge"),
    recTimer: $("recTimer"),
    videoPlaceholder: $("videoPlaceholder"),
    videoLiveCanvas: $("videoLiveCanvas"),
    videoPlayback: $("videoPlayback"),
    btnStartCam: $("btnStartCam"),
    btnRecordToggle: $("btnRecordToggle"),
    btnSwitchFacing: $("btnSwitchFacing"),
    btnStopCam: $("btnStopCam"),
    videoResultMeta: $("videoResultMeta"),
    videoVerifyCodeText: $("videoVerifyCodeText"),
    btnCopyVideoCode: $("btnCopyVideoCode"),
    videoStatusLine: $("videoStatusLine"),
    btnShareVideoWa: $("btnShareVideoWa"),
    btnSaveVideoAgain: $("btnSaveVideoAgain"),
    btnResetVideo: $("btnResetVideo"),
    // Riwayat
    viewHistory: $("viewHistory"),
    btnHistorySync: $("btnHistorySync"),
    btnClearSynced: $("btnClearSynced"),
    historyList: $("historyList"),
    historyEmpty: $("historyEmpty"),
    // Modal Pengaturan
    settingsModal: $("settingsModal"),
    btnCloseSettingsX: $("btnCloseSettingsX"),
    wmHeaderTitleInput: $("wmHeaderTitleInput"),
    btnResetHeaderTitle: $("btnResetHeaderTitle"),
    panelAlphaRange: $("panelAlphaRange"),
    panelAlphaVal: $("panelAlphaVal"),
    cardScaleRange: $("cardScaleRange"),
    cardScaleVal: $("cardScaleVal"),
    toggleShowTopLogo: $("toggleShowTopLogo"),
    wmTopLogoPreview: $("wmTopLogoPreview"),
    wmTopLogoFileInput: $("wmTopLogoFileInput"),
    btnPickTopLogo: $("btnPickTopLogo"),
    btnResetTopLogo: $("btnResetTopLogo"),
    toggleShowAddress: $("toggleShowAddress"),
    inputCustomAddress: $("inputCustomAddress"),
    toggleShowCoords: $("toggleShowCoords"),
    inputCustomCoords: $("inputCustomCoords"),
    btnRefreshGps: $("btnRefreshGps"),
    btnParseGmaps: $("btnParseGmaps"),
    btnResetSwCache: $("btnResetSwCache"),
    btnSignOut: $("btnSignOut"),
    btnCancelSettings: $("btnCancelSettings"),
    btnSaveSettings: $("btnSaveSettings"),
    toastBox: $("toastBox")
  };

  let toastTimer = null;
  let lastPhoto = null; // { blob, fileName, code, record, sourceBitmap/img }
  let lastVideo = null; // { blob, fileName, code, url, record }
  let mediaStream = null;
  let hiddenVideoEl = null;
  let rafId = null;
  let facingMode = "environment";
  let mediaRecorder = null;
  let recordedChunks = [];
  let isRecording = false;
  let recStartMs = 0;
  let recTimerInterval = null;
  let currentVideoCode = "";
  let activeSettingsSnapshot = null;
  let pendingLogoDraft = undefined; // undefined = tidak diubah, "" = reset, dataUrl = baru
  const NOTE_STORAGE_KEY = "wdh_saturn_last_note_v1";
  const PERSON_STORAGE_KEY = "wdh_wm_custom_person_v1";
  const AREA_PRESETS = [
    "Basement 1", "Lt. 1", "Lt. 2", "Lt. 3", "Lt. 4",
    "Lt. 5", "Lt. 6", "Lt. 7", "Lt. 8", "Rooftop", "All Area"
  ];
  const NOTE_PRESETS = ["Cek Rutin"];
  const ZOOM_LEVELS = [1, 1.75, 2.5, 3.2];
  let recentObjectUrls = [];
  let activeLightboxItem = null;
  let activeLightboxUrl = "";
  let activeZoom = 1;

  function toast(msg, ms = 2800) {
    el.toastBox.textContent = msg;
    el.toastBox.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toastBox.hidden = true;
    }, ms);
  }

  function safeSlug(text) {
    return String(text || "Area")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 28) || "Area";
  }

  function triggerDownload(blob, fileName) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    } catch (_) {
      return false;
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  function buildShareCaption(rec) {
    const lines = [
      `*${rec.headerTitle || "LAPORAN HARIAN"}* — Saturn Verified`,
      `Kode Asli: *${rec.code}*`,
      `Waktu: ${rec.capturedWib}`,
      `Area: ${rec.note ? `${rec.area || "All Area"} | ${rec.note}` : (rec.area || "All Area")}`
    ];
    if (rec.address) lines.push(`Alamat: ${rec.address}`);
    if (rec.coords) lines.push(`GPS: ${rec.coords}`);
    lines.push(rec.syncStatus === "synced" ? "Status Kode: Tercatat di Server" : "Status Kode: Antrean Sinkron Offline");
    return lines.join("\n");
  }

  async function shareToWhatsApp(blob, fileName, mimeType, rec) {
    const caption = buildShareCaption(rec);
    try {
      if (blob && typeof File !== "undefined" && navigator.canShare) {
        const fileObj = new File([blob], fileName, { type: mimeType || blob.type });
        if (navigator.canShare({ files: [fileObj] })) {
          await navigator.share({
            files: [fileObj],
            text: caption,
            title: `Saturn Verified ${rec.code}`
          });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    // Fallback bila browser tidak mendukung Web Share file
    await copyText(caption);
    if (blob) triggerDownload(blob, fileName);
    toast("Caption disalin & file diunduh. Lampirkan file dari folder Downloads di WhatsApp.", 4200);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(caption)}`;
    window.open(waUrl, "_blank", "noopener");
  }

  // ---------------- Helper Dropdown Personil / Area / Keterangan ----------------
  function getPersonInputValue() {
    return (el.inputPersonName.value || "").trim();
  }

  function getAreaValue() {
    if (el.selectArea.value === "__custom__") {
      return (el.inputAreaCustom.value || "").trim() || "All Area";
    }
    return (el.selectArea.value || "Basement 1").trim();
  }

  function setAreaValue(rawVal) {
    const v = String(rawVal || "").trim();
    if (!v) {
      el.selectArea.value = "Basement 1";
      el.inputAreaCustom.hidden = true;
      el.inputAreaCustom.value = "";
      return;
    }
    if (AREA_PRESETS.includes(v)) {
      el.selectArea.value = v;
      el.inputAreaCustom.hidden = true;
      el.inputAreaCustom.value = "";
    } else {
      el.selectArea.value = "__custom__";
      el.inputAreaCustom.hidden = false;
      el.inputAreaCustom.value = v;
    }
  }

  function getNoteValue() {
    if (el.selectNote.value === "__custom__") {
      return (el.inputNoteCustom.value || "").trim();
    }
    return (el.selectNote.value || "").trim();
  }

  function setNoteValue(rawVal) {
    const v = String(rawVal || "").trim();
    if (!v) {
      el.selectNote.value = "";
      el.inputNoteCustom.hidden = true;
      el.inputNoteCustom.value = "";
      return;
    }
    if (NOTE_PRESETS.includes(v)) {
      el.selectNote.value = v;
      el.inputNoteCustom.hidden = true;
      el.inputNoteCustom.value = "";
    } else {
      el.selectNote.value = "__custom__";
      el.inputNoteCustom.hidden = false;
      el.inputNoteCustom.value = v;
    }
  }

  function formatAreaDisplay(area, note) {
    const a = String(area || "All Area").trim();
    const n = String(note || "").trim();
    return n ? `${a} | ${n}` : a;
  }

  // ---------------- Inisialisasi URL Params ----------------
  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const savedPerson = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
    el.inputPersonName.value = savedPerson;

    const areaParam = params.get("area");
    if (areaParam) {
      setAreaValue(areaParam);
      try {
        localStorage.setItem(window.WDHWatermark.KEYS.customArea, areaParam.trim());
      } catch (_) {}
    } else {
      setAreaValue(window.WDHWatermark.getSettings().area || "Basement 1");
    }

    const noteParam = params.get("note");
    if (noteParam !== null) {
      setNoteValue(noteParam);
      try {
        localStorage.setItem(NOTE_STORAGE_KEY, noteParam.trim());
      } catch (_) {}
    } else {
      setNoteValue(localStorage.getItem(NOTE_STORAGE_KEY) || "");
    }

    const from = params.get("from");
    if (from === "main" || from === "index" || from === "lapor") {
      el.btnBackMain.hidden = false;
      el.btnBackMain.href = from === "lapor" ? "../monitoring-cs-inkes/lapor.html" : "../monitoring-cs-inkes/";
    }
    const mode = params.get("mode");
    if (mode === "video") switchTab("video");
    else if (mode === "history") switchTab("history");
  }

  // ---------------- Tab & Preset ----------------
  function switchTab(tab) {
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    el.viewPhoto.hidden = tab !== "photo";
    el.viewVideo.hidden = tab !== "video";
    el.viewHistory.hidden = tab !== "history";
    const inHistory = tab === "history";
    el.inputMetaSection.hidden = inHistory;
    if (tab !== "video" && !isRecording && mediaStream) {
      stopCameraStream();
    }
    if (tab === "history") renderHistory();
  }

  // ---------------- Mode FOTO ----------------
  async function loadPhotoFile(file) {
    if (!file) return;
    await window.WDHWatermark.ensureCustomTopLogoLoaded();
    window.WDHWatermark.ensureBrandAssets();

    let srcObj = null;
    let srcW = 0;
    let srcH = 0;
    let cleanup = () => {};

    if (window.createImageBitmap) {
      try {
        srcObj = await createImageBitmap(file, { imageOrientation: "from-image" });
        srcW = srcObj.width;
        srcH = srcObj.height;
        cleanup = () => srcObj.close && srcObj.close();
      } catch (_) {
        srcObj = null;
      }
    }
    if (!srcObj) {
      const objUrl = URL.createObjectURL(file);
      srcObj = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Gagal membaca foto."));
        img.src = objUrl;
      });
      srcW = srcObj.naturalWidth || srcObj.width;
      srcH = srcObj.naturalHeight || srcObj.height;
      cleanup = () => URL.revokeObjectURL(objUrl);
    }

    // Batasi sisi panjang maks 2560px agar hemat RAM pada ponsel
    const maxEdge = 2560;
    const ratio = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const outW = Math.max(1, Math.round(srcW * ratio));
    const outH = Math.max(1, Math.round(srcH * ratio));

    const canvas = el.photoPreviewCanvas;
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(srcObj, 0, 0, outW, outH);
    cleanup();

    const now = new Date();
    const code = window.WDHWatermark.generateVerifyCode(now);
    const settings = window.WDHWatermark.getSettings();
    const areaVal = getAreaValue();
    const noteVal = getNoteValue();
    const customPerson = getPersonInputValue();
    const user = window.WDHSync.getUser();
    const wib = window.WDHWatermark.getWibParts(now);
    const activePersonName = customPerson || (user ? (user.displayName || user.email || "") : "") || "Petugas";

    // Simpan area murni (tanpa "| Keterangan") agar tetap kompatibel dengan web utama monitoring
    try {
      localStorage.setItem(window.WDHWatermark.KEYS.customArea, areaVal);
      if (customPerson) localStorage.setItem(PERSON_STORAGE_KEY, customPerson);
      localStorage.setItem(NOTE_STORAGE_KEY, noteVal);
    } catch (_) {}

    window.WDHWatermark.draw(ctx, outW, outH, {
      template: settings.template,
      panelAlpha: settings.panelAlpha,
      helmetAlpha: settings.helmetAlpha,
      topLogoAlpha: settings.topLogoAlpha,
      cardScale: settings.cardScale,
      headerTitle: settings.headerTitle,
      area: areaVal,
      note: noteVal,
      areaText: formatAreaDisplay(areaVal, noteVal),
      personName: activePersonName,
      userName: user ? (user.displayName || user.email || "") : "",
      address: settings.customAddress,
      coords: settings.customCoords,
      showAddress: settings.showAddress,
      showCoords: settings.showCoords,
      verifyCode: code,
      now,
      includeSeconds: false,
      isSynced: false
    });

    el.photoPlaceholder.hidden = true;
    canvas.hidden = false;

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      toast("Gagal membuat file gambar JPEG.");
      return;
    }

    const fileName = `${code}_${safeSlug(areaVal)}.jpg`;
    const sha256 = await window.WDHSync.computeSha256(blob);

    const rec = await window.WDHOfflineDB.saveRecord({
      code,
      mediaType: "photo",
      mimeType: "image/jpeg",
      fileName,
      fileSize: blob.size,
      sha256,
      area: areaVal,
      note: noteVal,
      personName: activePersonName,
      headerTitle: settings.headerTitle,
      template: settings.template,
      coords: settings.showCoords ? settings.customCoords : "",
      address: settings.showAddress ? settings.customAddress : "",
      capturedAtMs: now.getTime(),
      capturedWib: wib.fullWib,
      wasOffline: !navigator.onLine,
      syncStatus: "pending_sync"
    });

    // Simpan juga salinan lokal untuk strip "Foto Terbaru Diambil" (terpisah dari DB web utama)
    try {
      if (typeof window.WDHOfflineDB.saveRecentPhoto === "function") {
        await window.WDHOfflineDB.saveRecentPhoto({
          code,
          blob,
          mimeType: "image/jpeg",
          fileName,
          fileSize: blob.size,
          area: areaVal,
          note: noteVal,
          personName: activePersonName,
          headerTitle: settings.headerTitle,
          coords: settings.showCoords ? settings.customCoords : "",
          address: settings.showAddress ? settings.customAddress : "",
          capturedAtMs: now.getTime(),
          capturedWib: wib.fullWib
        });
      }
    } catch (_) {}

    lastPhoto = { blob, fileName, code, record: rec };

    const downloaded = triggerDownload(blob, fileName);
    el.btnSharePhotoWa.hidden = false;
    toast(
      downloaded
        ? `Foto tersimpan ke Downloads & Foto Terbaru (${code}).`
        : "Foto ditambahkan ke Foto Terbaru. Unduhan otomatis diblokir browser.",
      3400
    );

    await refreshRecentPhotos();
    await refreshStatusAndHistory();
    if (navigator.onLine) {
      await window.WDHSync.syncPending();
      await refreshStatusAndHistory();
      const updated = (await window.WDHOfflineDB.getAllRecords()).find((r) => r.code === code);
      if (updated && updated.syncStatus === "synced") {
        lastPhoto.record = updated;
        toast(`Tersimpan & kode ${code} tercatat di server.`, 2800);
      }
    }
  }

  // ---------------- Mode VIDEO ----------------
  async function startCameraStream() {
    stopCameraStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast("Kamera WebRTC tidak didukung browser ini.");
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true
      });
    } catch (_) {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false
        });
        toast("Mikrofon tidak diizinkan — merekam tanpa suara.");
      } catch (err) {
        toast("Izin kamera ditolak: " + (err.message || err));
        return;
      }
    }

    await window.WDHWatermark.ensureCustomTopLogoLoaded();
    window.WDHWatermark.ensureBrandAssets();

    hiddenVideoEl = document.createElement("video");
    hiddenVideoEl.muted = true;
    hiddenVideoEl.playsInline = true;
    hiddenVideoEl.srcObject = mediaStream;
    await hiddenVideoEl.play();

    el.videoPlaceholder.hidden = true;
    el.videoPlayback.hidden = true;
    el.videoResultMeta.hidden = true;
    el.videoLiveCanvas.hidden = false;
    el.btnStartCam.hidden = true;
    el.btnRecordToggle.hidden = false;
    el.btnSwitchFacing.hidden = false;
    el.btnStopCam.hidden = false;
    currentVideoCode = window.WDHWatermark.generateVerifyCode(new Date());

    const drawLoop = () => {
      if (!hiddenVideoEl || !mediaStream) return;
      const vw = hiddenVideoEl.videoWidth || 1280;
      const vh = hiddenVideoEl.videoHeight || 720;
      if (el.videoLiveCanvas.width !== vw || el.videoLiveCanvas.height !== vh) {
        el.videoLiveCanvas.width = vw;
        el.videoLiveCanvas.height = vh;
      }
      const ctx = el.videoLiveCanvas.getContext("2d");
      ctx.drawImage(hiddenVideoEl, 0, 0, vw, vh);

      const settings = window.WDHWatermark.getSettings();
      const areaVal = getAreaValue();
      const noteVal = getNoteValue();
      const customPerson = getPersonInputValue();
      const user = window.WDHSync.getUser();
      const activePersonName = customPerson || (user ? (user.displayName || user.email || "") : "") || "Petugas";
      window.WDHWatermark.draw(ctx, vw, vh, {
        template: settings.template,
        panelAlpha: settings.panelAlpha,
        helmetAlpha: settings.helmetAlpha,
        topLogoAlpha: settings.topLogoAlpha,
        cardScale: settings.cardScale,
        headerTitle: settings.headerTitle,
        area: areaVal,
        note: noteVal,
        areaText: formatAreaDisplay(areaVal, noteVal),
        personName: activePersonName,
        userName: user ? (user.displayName || user.email || "") : "",
        address: settings.customAddress,
        coords: settings.customCoords,
        showAddress: settings.showAddress,
        showCoords: settings.showCoords,
        verifyCode: currentVideoCode,
        now: new Date(),
        includeSeconds: true,
        isSynced: false
      });
      rafId = requestAnimationFrame(drawLoop);
    };
    drawLoop();
  }

  function stopCameraStream() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    if (hiddenVideoEl) {
      hiddenVideoEl.srcObject = null;
      hiddenVideoEl = null;
    }
    isRecording = false;
    clearInterval(recTimerInterval);
    el.recBadge.hidden = true;
    el.btnRecordToggle.textContent = "● Mulai Rekam";
    el.btnRecordToggle.hidden = true;
    el.btnSwitchFacing.hidden = true;
    el.btnStopCam.hidden = true;
    el.btnStartCam.hidden = false;
    if (!lastVideo) {
      el.videoLiveCanvas.hidden = true;
      el.videoPlaceholder.hidden = false;
    }
  }

  function pickVideoMime() {
    const candidates = [
      "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm"
    ];
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
    return candidates.find((c) => MediaRecorder.isTypeSupported(c)) || "";
  }

  function toggleRecording() {
    if (!mediaStream) return;
    if (isRecording) {
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      }
      return;
    }

    const canvasStream = el.videoLiveCanvas.captureStream(30);
    // Gabungkan audio mic jika ada
    const audioTracks = mediaStream.getAudioTracks();
    if (audioTracks.length) {
      canvasStream.addTrack(audioTracks[0]);
    }

    const recNow = new Date();
    currentVideoCode = window.WDHWatermark.generateVerifyCode(recNow);
    const mimeType = pickVideoMime();
    recordedChunks = [];

    try {
      mediaRecorder = mimeType
        ? new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 2500000 })
        : new MediaRecorder(canvasStream);
    } catch (err) {
      toast("MediaRecorder gagal dimulai: " + (err.message || err));
      return;
    }

    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
    };

    mediaRecorder.onstop = async () => {
      isRecording = false;
      clearInterval(recTimerInterval);
      el.recBadge.hidden = true;
      el.btnRecordToggle.textContent = "● Mulai Rekam";

      const actualMime = (mediaRecorder && mediaRecorder.mimeType) || mimeType || "video/webm";
      const ext = actualMime.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(recordedChunks, { type: actualMime });
      const settings = window.WDHWatermark.getSettings();
      const areaVal = getAreaValue();
      const noteVal = getNoteValue();
      const wib = window.WDHWatermark.getWibParts(recNow);
      const fileName = `${currentVideoCode}_${safeSlug(areaVal)}.${ext}`;
      const sha256 = await window.WDHSync.computeSha256(blob);

      const rec = await window.WDHOfflineDB.saveRecord({
        code: currentVideoCode,
        mediaType: "video",
        mimeType: actualMime,
        fileName,
        fileSize: blob.size,
        sha256,
        area: areaVal,
        note: noteVal,
        personName: getPersonInputValue() || ((window.WDHSync.getUser() && (window.WDHSync.getUser().displayName || window.WDHSync.getUser().email)) || "") || "Petugas",
        headerTitle: settings.headerTitle,
        template: settings.template,
        coords: settings.showCoords ? settings.customCoords : "",
        address: settings.showAddress ? settings.customAddress : "",
        capturedAtMs: recNow.getTime(),
        capturedWib: wib.fullWib,
        wasOffline: !navigator.onLine,
        syncStatus: "pending_sync"
      });

      if (lastVideo && lastVideo.url) URL.revokeObjectURL(lastVideo.url);
      const playbackUrl = URL.createObjectURL(blob);
      lastVideo = { blob, fileName, code: currentVideoCode, url: playbackUrl, record: rec };

      stopCameraStream();
      el.videoLiveCanvas.hidden = true;
      el.videoPlaceholder.hidden = true;
      el.videoPlayback.src = playbackUrl;
      el.videoPlayback.hidden = false;

      const downloaded = triggerDownload(blob, fileName);
      el.videoVerifyCodeText.textContent = currentVideoCode;
      el.videoResultMeta.hidden = false;
      el.videoStatusLine.textContent = downloaded
        ? `Video tersimpan otomatis ke Downloads (${fileName}). ${navigator.onLine ? "Mencatat kode ke server…" : "Menunggu jaringan untuk mencatat kode."}`
        : "Tekan Simpan Ulang bila unduhan otomatis diblokir browser.";

      await refreshStatusAndHistory();
      if (navigator.onLine) {
        await window.WDHSync.syncPending();
        await refreshStatusAndHistory();
        const updatedVid = (await window.WDHOfflineDB.getAllRecords()).find((r) => r.code === lastVideo.code);
        if (updatedVid && updatedVid.syncStatus === "synced") {
          lastVideo.record = updatedVid;
          el.videoStatusLine.textContent = `Video tersimpan ke Downloads & kode ${lastVideo.code} tercatat di server.`;
        }
      }
    };

    mediaRecorder.start(500);
    isRecording = true;
    recStartMs = Date.now();
    el.recBadge.hidden = false;
    el.recTimer.textContent = "00:00";
    el.btnRecordToggle.textContent = "■ Hentikan Rekam";
    recTimerInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - recStartMs) / 1000);
      const m = String(Math.floor(sec / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      el.recTimer.textContent = `${m}:${s}`;
    }, 500);
  }

  // ---------------- Status & Riwayat ----------------
  async function refreshStatusAndHistory() {
    const online = navigator.onLine;
    el.netDot.className = "dot " + (online ? "is-ok" : "is-off");
    el.netLabel.textContent = online ? "Online" : "Offline";

    const cfgOk = window.WDHSync.hasValidConfig();
    el.configNotice.hidden = cfgOk;

    const user = window.WDHSync.getUser();
    if (user) {
      const pName = (localStorage.getItem("wdh_wm_custom_person_v1") || "").trim();
      el.authLabel.textContent = `Akun: ${pName || user.displayName || user.email || "Aktif"}`;
      el.btnLoginGoogle.hidden = true;
      el.btnSignOut.hidden = false;
    } else {
      el.authLabel.textContent = cfgOk ? "Akun: Belum login" : "Akun: Mode Lokal";
      el.btnLoginGoogle.hidden = !(cfgOk && online);
      el.btnSignOut.hidden = true;
    }

    const all = await window.WDHOfflineDB.getAllRecords();
    const pendingCount = all.filter((r) => r.syncStatus !== "synced").length;
    el.pendingLabel.textContent = `Antrean: ${pendingCount}`;
    el.tabHistoryCount.textContent = String(all.length);

    if (!el.viewHistory.hidden) {
      renderHistoryList(all);
    }
  }

  async function renderHistory() {
    const all = await window.WDHOfflineDB.getAllRecords();
    renderHistoryList(all);
  }

  function statusBadgeMeta(status) {
    if (status === "synced") return { cls: "is-synced", text: "Tercatat di Server" };
    if (status === "needs_auth") return { cls: "is-auth", text: "Menunggu Login" };
    if (status === "failed") return { cls: "is-failed", text: "Gagal — Coba Lagi" };
    return { cls: "is-pending", text: "Menunggu Jaringan" };
  }

  function renderHistoryList(items) {
    el.historyList.innerHTML = "";
    if (!items.length) {
      el.historyEmpty.hidden = false;
      return;
    }
    el.historyEmpty.hidden = true;
    for (const item of items) {
      const badge = statusBadgeMeta(item.syncStatus);
      const row = document.createElement("div");
      row.className = "history-item";
      const kb = item.fileSize ? `${(item.fileSize / 1024).toFixed(item.fileSize > 1048576 ? 0 : 1)} KB` : "";
      row.innerHTML = `
        <div class="history-top">
          <span class="history-code">${item.code}</span>
          <span class="sync-badge ${badge.cls}">${badge.text}</span>
        </div>
        <div class="history-sub">
          ${item.mediaType === "video" ? "VIDEO" : "FOTO"} • ${escapeHtml(formatAreaDisplay(item.area || "All Area", item.note || ""))} • ${escapeHtml(item.capturedWib || "")}${kb ? " • " + kb : ""}
        </div>
        ${item.lastError && item.syncStatus !== "synced" ? `<div class="history-sub" style="color:#fda4af;">${escapeHtml(item.lastError)}</div>` : ""}
      `;
      const actions = document.createElement("div");
      actions.className = "history-actions";

      const btnCopy = document.createElement("button");
      btnCopy.type = "button";
      btnCopy.className = "btn-bare is-cyan";
      btnCopy.textContent = "Salin Kode";
      btnCopy.onclick = async () => {
        await copyText(item.code);
        toast("Kode disalin: " + item.code);
      };

      const btnWa = document.createElement("button");
      btnWa.type = "button";
      btnWa.className = "btn-bare is-gold";
      btnWa.textContent = "Kirim Teks WA";
      btnWa.onclick = () => shareToWhatsApp(null, "", "", item);

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn-bare is-danger";
      btnDel.textContent = "Hapus Log";
      btnDel.onclick = async () => {
        await window.WDHOfflineDB.deleteRecord(item.code);
        await refreshStatusAndHistory();
        toast("Log lokal dihapus (file di Galeri tetap aman).");
      };

      actions.append(btnCopy, btnWa, btnDel);
      row.appendChild(actions);
      el.historyList.appendChild(row);
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  // ---------------- Foto Terbaru Diambil & Lightbox ----------------
  function clearRecentObjectUrls() {
    for (const url of recentObjectUrls) {
      try { URL.revokeObjectURL(url); } catch (_) {}
    }
    recentObjectUrls = [];
  }

  async function refreshRecentPhotos() {
    if (!window.WDHOfflineDB || typeof window.WDHOfflineDB.getRecentPhotos !== "function") return;
    let items = [];
    try {
      items = await window.WDHOfflineDB.getRecentPhotos(20);
    } catch (_) {
      items = [];
    }

    clearRecentObjectUrls();
    el.recentPhotosGrid.innerHTML = "";
    el.recentPhotosCount.textContent = String(items.length);
    el.recentPhotosEmpty.hidden = items.length > 0;

    for (const item of items) {
      if (!item || !item.blob) continue;
      const objUrl = URL.createObjectURL(item.blob);
      recentObjectUrls.push(objUrl);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-thumb";
      btn.setAttribute("aria-label", `Buka foto ${item.code}`);

      const img = document.createElement("img");
      img.src = objUrl;
      img.alt = `${item.area || "Foto"} ${item.code}`;
      img.loading = "lazy";

      const meta = document.createElement("span");
      meta.className = "recent-thumb-meta";
      meta.textContent = formatAreaDisplay(item.area || "All Area", item.note || "");

      btn.append(img, meta);
      btn.addEventListener("click", () => openLightbox(item));
      el.recentPhotosGrid.appendChild(btn);
    }
  }

  function applyLightboxZoom(nextZoom) {
    const z = Math.max(1, Math.min(3.5, nextZoom));
    activeZoom = z;
    el.lightboxZoomLabel.textContent = `${Math.round(z * 100)}%`;
    el.lightboxStage.classList.toggle("is-zoomed", z > 1.01);
    el.lightboxImg.style.width = z > 1.01 ? `${Math.round(z * 100)}%` : "100%";
  }

  function openLightbox(item) {
    if (!item || !item.blob) return;
    closeLightbox();
    activeLightboxItem = item;
    activeLightboxUrl = URL.createObjectURL(item.blob);
    el.lightboxImg.src = activeLightboxUrl;
    el.lightboxTitle.textContent = item.code || "Pratinjau Foto";
    const areaLine = formatAreaDisplay(item.area || "All Area", item.note || "");
    el.lightboxMeta.textContent = `${areaLine}${item.capturedWib ? " • " + item.capturedWib : ""}`;
    applyLightboxZoom(1);
    el.lightboxStage.scrollTop = 0;
    el.lightboxStage.scrollLeft = 0;
    el.photoLightboxModal.hidden = false;
  }

  function closeLightbox() {
    el.photoLightboxModal.hidden = true;
    el.lightboxImg.removeAttribute("src");
    if (activeLightboxUrl) {
      try { URL.revokeObjectURL(activeLightboxUrl); } catch (_) {}
      activeLightboxUrl = "";
    }
    activeLightboxItem = null;
    applyLightboxZoom(1);
  }

  async function shareLightboxPhoto() {
    if (!activeLightboxItem) return;
    const item = activeLightboxItem;
    let rec = null;
    try {
      const all = await window.WDHOfflineDB.getAllRecords();
      rec = all.find((r) => r.code === item.code) || null;
    } catch (_) {}
    if (!rec) {
      rec = {
        code: item.code,
        headerTitle: item.headerTitle || "LAPORAN HARIAN",
        capturedWib: item.capturedWib || "",
        area: item.area || "All Area",
        note: item.note || "",
        address: item.address || "",
        coords: item.coords || "",
        syncStatus: "pending_sync"
      };
    }
    await shareToWhatsApp(item.blob, item.fileName || `${item.code}.jpg`, item.mimeType || "image/jpeg", rec);
  }

  async function deleteLightboxPhoto() {
    if (!activeLightboxItem) return;
    const item = activeLightboxItem;
    const ok = window.confirm(
      `Hapus foto ${item.code} dari daftar Foto Terbaru?\n\nSalinan di Galeri / Downloads HP dan catatan kode di server tetap aman.`
    );
    if (!ok) return;
    try {
      await window.WDHOfflineDB.deleteRecentPhoto(item.code);
    } catch (err) {
      toast("Gagal menghapus foto: " + (err.message || err));
      return;
    }
    if (lastPhoto && lastPhoto.code === item.code) {
      lastPhoto = null;
      el.photoPreviewCanvas.hidden = true;
      el.photoPlaceholder.hidden = false;
      el.btnSharePhotoWa.hidden = true;
    }
    closeLightbox();
    await refreshRecentPhotos();
    toast("Foto dihapus dari tampilan Foto Terbaru.");
  }

  // ---------------- Modal Pengaturan (Snapshot & Batal bersih) ----------------
  function openSettings() {
    const s = window.WDHWatermark.getSettings();
    activeSettingsSnapshot = Object.assign({}, s);
    pendingLogoDraft = undefined;

    el.wmHeaderTitleInput.value = s.headerTitle;
    el.panelAlphaRange.value = String(Math.round(s.panelAlpha * 100));
    el.panelAlphaVal.textContent = `${Math.round(s.panelAlpha * 100)}%`;
    el.cardScaleRange.value = String(Math.round(s.cardScale * 100));
    el.cardScaleVal.textContent = `${Math.round(s.cardScale * 100)}%`;
    el.toggleShowTopLogo.checked = s.showTopLogo !== false;
    el.toggleShowAddress.checked = s.showAddress;
    el.inputCustomAddress.value = s.customAddress;
    el.toggleShowCoords.checked = s.showCoords;
    el.inputCustomCoords.value = s.customCoords;

    if (s.customTopLogo) {
      el.wmTopLogoPreview.src = s.customTopLogo;
      el.wmTopLogoPreview.hidden = false;
    } else {
      el.wmTopLogoPreview.hidden = true;
    }

    el.settingsModal.hidden = false;
  }

  function closeSettings(restore) {
    if (restore && activeSettingsSnapshot) {
      window.WDHWatermark.applySettings(activeSettingsSnapshot);
    }
    pendingLogoDraft = undefined;
    el.settingsModal.hidden = true;
  }

  async function saveSettings() {
    const patch = {
      headerTitle: el.wmHeaderTitleInput.value.trim() || window.WDHWatermark.DEFAULT_HEADER_TITLE,
      panelAlpha: Number(el.panelAlphaRange.value) / 100,
      cardScale: Number(el.cardScaleRange.value) / 100,
      showTopLogo: el.toggleShowTopLogo.checked,
      showAddress: el.toggleShowAddress.checked,
      customAddress: el.inputCustomAddress.value.trim(),
      showCoords: el.toggleShowCoords.checked,
      customCoords: el.inputCustomCoords.value.trim()
    };
    if (pendingLogoDraft !== undefined) {
      patch.customTopLogo = pendingLogoDraft;
    }
    window.WDHWatermark.applySettings(patch);
    await window.WDHWatermark.ensureCustomTopLogoLoaded();
    el.settingsModal.hidden = true;
    toast("Pengaturan watermark disimpan.");
  }

  function parseGmapsCoords(text) {
    const str = String(text || "");
    const m =
      str.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ||
      str.match(/[?&](?:q|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ||
      str.match(/(-?\d+\.\d{4,})\s*,\s*(-?\d+\.\d{4,})/);
    if (!m) return null;
    const lat = parseFloat(m[1]);
    const lng = parseFloat(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  }

  async function fetchGps() {
    if (!navigator.geolocation) {
      toast("Geolocation tidak tersedia di perangkat ini.");
      return;
    }
    toast("Mengambil lokasi GPS…");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        el.inputCustomCoords.value = window.WDHWatermark.formatDMS(latitude, longitude);
        el.toggleShowCoords.checked = true;
        toast("Koordinat GPS diperbarui.");
        if (navigator.onLine && !el.inputCustomAddress.value.trim()) {
          try {
            const resp = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const json = await resp.json();
            if (json && json.display_name) {
              el.inputCustomAddress.value = json.display_name;
              el.toggleShowAddress.checked = true;
            }
          } catch (_) {}
        }
      },
      (err) => toast("GPS gagal: " + (err.message || err)),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  }

  // ---------------- Event Bindings ----------------
  function bindEvents() {
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Nama Personil (di luar setting, di atas Area)
    const syncPersonInput = () => {
      const val = getPersonInputValue();
      try {
        if (val) localStorage.setItem(PERSON_STORAGE_KEY, val);
        else localStorage.removeItem(PERSON_STORAGE_KEY);
      } catch (_) {}
      refreshStatusAndHistory();
    };
    el.inputPersonName.addEventListener("input", syncPersonInput);
    el.inputPersonName.addEventListener("change", syncPersonInput);

    // Dropdown Area / Lokasi (Basement 1 s/d Rooftop + manual fallback)
    const saveAreaSelection = () => {
      const isCustom = el.selectArea.value === "__custom__";
      el.inputAreaCustom.hidden = !isCustom;
      if (!isCustom) {
        try {
          localStorage.setItem(window.WDHWatermark.KEYS.customArea, getAreaValue());
        } catch (_) {}
      } else if (el.inputAreaCustom.value.trim()) {
        try {
          localStorage.setItem(window.WDHWatermark.KEYS.customArea, el.inputAreaCustom.value.trim());
        } catch (_) {}
      }
    };
    el.selectArea.addEventListener("change", () => {
      saveAreaSelection();
      if (el.selectArea.value === "__custom__") el.inputAreaCustom.focus();
    });
    el.inputAreaCustom.addEventListener("input", saveAreaSelection);

    // Dropdown Keterangan Opsional (Cek Rutin + manual fallback)
    const saveNoteSelection = () => {
      const isCustom = el.selectNote.value === "__custom__";
      el.inputNoteCustom.hidden = !isCustom;
      try {
        localStorage.setItem(NOTE_STORAGE_KEY, getNoteValue());
      } catch (_) {}
    };
    el.selectNote.addEventListener("change", () => {
      saveNoteSelection();
      if (el.selectNote.value === "__custom__") el.inputNoteCustom.focus();
    });
    el.inputNoteCustom.addEventListener("input", saveNoteSelection);

    // Foto (tanpa tombol Pilih dari Galeri; hanya Ambil Foto & Share WA)
    el.btnTakePhoto.addEventListener("click", () => el.nativeCameraInput.click());
    el.nativeCameraInput.addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (f) loadPhotoFile(f).catch((err) => toast("Gagal memproses foto: " + err.message));
    });
    el.btnSharePhotoWa.addEventListener("click", () => {
      if (!lastPhoto) return;
      shareToWhatsApp(lastPhoto.blob, lastPhoto.fileName, "image/jpeg", lastPhoto.record);
    });

    // Lightbox Foto Terbaru (Zoom / Share WA / Hapus)
    el.btnCloseLightbox.addEventListener("click", closeLightbox);
    el.photoLightboxModal.addEventListener("click", (ev) => {
      if (ev.target === el.photoLightboxModal) closeLightbox();
    });
    el.lightboxImg.addEventListener("click", () => {
      applyLightboxZoom(activeZoom > 1.05 ? 1 : 2.2);
    });
    el.btnZoomIn.addEventListener("click", () => {
      const next = ZOOM_LEVELS.find((lvl) => lvl > activeZoom + 0.05) || ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
      applyLightboxZoom(next);
    });
    el.btnZoomOut.addEventListener("click", () => {
      const prevList = ZOOM_LEVELS.filter((lvl) => lvl < activeZoom - 0.05);
      applyLightboxZoom(prevList.length ? prevList[prevList.length - 1] : 1);
    });
    el.btnLightboxShareWa.addEventListener("click", shareLightboxPhoto);
    el.btnLightboxDelete.addEventListener("click", deleteLightboxPhoto);
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !el.photoLightboxModal.hidden) closeLightbox();
    });

    // Video
    el.btnStartCam.addEventListener("click", () => startCameraStream());
    el.btnRecordToggle.addEventListener("click", () => toggleRecording());
    el.btnSwitchFacing.addEventListener("click", () => {
      facingMode = facingMode === "environment" ? "user" : "environment";
      startCameraStream();
    });
    el.btnStopCam.addEventListener("click", () => stopCameraStream());
    el.btnCopyVideoCode.addEventListener("click", async () => {
      if (!lastVideo) return;
      await copyText(lastVideo.code);
      toast("Kode disalin: " + lastVideo.code);
    });
    el.btnSaveVideoAgain.addEventListener("click", () => {
      if (!lastVideo) return;
      triggerDownload(lastVideo.blob, lastVideo.fileName);
      toast("Video disimpan ulang ke folder Downloads.");
    });
    el.btnShareVideoWa.addEventListener("click", () => {
      if (!lastVideo) return;
      shareToWhatsApp(lastVideo.blob, lastVideo.fileName, lastVideo.blob.type, lastVideo.record);
    });
    el.btnResetVideo.addEventListener("click", () => {
      if (lastVideo && lastVideo.url) URL.revokeObjectURL(lastVideo.url);
      lastVideo = null;
      el.videoPlayback.hidden = true;
      el.videoResultMeta.hidden = true;
      startCameraStream();
    });

    // Sync & Auth
    const doSync = async () => {
      const res = await window.WDHSync.syncPending();
      await refreshStatusAndHistory();
      if (res && res.syncedCount > 0) toast(`${res.syncedCount} kode asli berhasil tercatat di server.`);
      else if (res && res.needsAuthCount > 0) toast("Silakan Masuk Google untuk mencatat kode ke server.");
      else if (res && res.reason === "offline") toast("Perangkat masih offline. Kode aman di antrean.");
      else if (res && res.reason === "config_missing") toast("Salin firebase-config.js dari monitoring-cs-inkes dulu.");
      else toast("Semua kode sudah tersinkron.");
    };
    el.btnSyncNow.addEventListener("click", doSync);
    el.btnHistorySync.addEventListener("click", doSync);
    el.btnLoginGoogle.addEventListener("click", async () => {
      try {
        await window.WDHSync.signInWithGoogle();
        await refreshStatusAndHistory();
        toast("Login berhasil & antrean disinkronkan.");
      } catch (err) {
        toast("Login gagal: " + (err.message || err), 3800);
      }
    });
    el.btnClearSynced.addEventListener("click", async () => {
      const n = await window.WDHOfflineDB.clearSyncedRecords();
      await refreshStatusAndHistory();
      toast(n ? `${n} log tersinkron dibersihkan.` : "Tidak ada log tersinkron.");
    });

    // Pengaturan Modal
    el.btnOpenSettings.addEventListener("click", openSettings);
    el.btnCloseSettingsX.addEventListener("click", () => closeSettings(true));
    el.btnCancelSettings.addEventListener("click", () => closeSettings(true));
    el.btnSaveSettings.addEventListener("click", saveSettings);
    el.btnResetHeaderTitle.addEventListener("click", () => {
      el.wmHeaderTitleInput.value = window.WDHWatermark.DEFAULT_HEADER_TITLE;
    });
    el.panelAlphaRange.addEventListener("input", () => {
      el.panelAlphaVal.textContent = `${el.panelAlphaRange.value}%`;
    });
    el.cardScaleRange.addEventListener("input", () => {
      el.cardScaleVal.textContent = `${el.cardScaleRange.value}%`;
    });
    el.btnPickTopLogo.addEventListener("click", () => el.wmTopLogoFileInput.click());
    el.wmTopLogoFileInput.addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!f) return;
      const objUrl = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const maxDim = 512;
        const sc = Math.min(1, maxDim / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * sc));
        c.height = Math.max(1, Math.round(img.height * sc));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        let dataUrl = "";
        try {
          dataUrl = c.toDataURL("image/webp", 0.88);
        } catch (_) {}
        if (!dataUrl || !dataUrl.startsWith("data:image/webp")) {
          dataUrl = c.toDataURL("image/png");
        }
        URL.revokeObjectURL(objUrl);
        pendingLogoDraft = dataUrl;
        el.wmTopLogoPreview.src = dataUrl;
        el.wmTopLogoPreview.hidden = false;
        toast("Logo dimuat — tekan Terapkan untuk menyimpan.");
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        toast("File logo gagal dibaca.");
      };
      img.src = objUrl;
    });
    el.btnResetTopLogo.addEventListener("click", () => {
      pendingLogoDraft = "";
      el.wmTopLogoPreview.hidden = true;
      toast("Logo akan dihapus saat menekan Terapkan.");
    });
    el.btnRefreshGps.addEventListener("click", fetchGps);
    el.btnParseGmaps.addEventListener("click", () => {
      const coords = parseGmapsCoords(el.inputCustomCoords.value);
      if (!coords) {
        toast("Format tautan/koordinat Google Maps tidak dikenali.");
        return;
      }
      el.inputCustomCoords.value = window.WDHWatermark.formatDMS(coords.lat, coords.lng);
      el.toggleShowCoords.checked = true;
      toast("Koordinat berhasil dibaca.");
    });
    el.btnSignOut.addEventListener("click", async () => {
      await window.WDHSync.signOut();
      await refreshStatusAndHistory();
      toast("Berhasil keluar akun.");
    });
    el.btnResetSwCache.addEventListener("click", async () => {
      try {
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => (k.startsWith("watermark-saturnverfied") ? caches.delete(k) : null)));
        }
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch (_) {}
      location.reload();
    });

    // Sync event dari modul sync.js & storage lintas tab
    window.WDHSync.onChange(() => refreshStatusAndHistory());
    window.addEventListener("pageshow", () => {
      window.WDHWatermark.ensureCustomTopLogoLoaded();
      refreshRecentPhotos();
      refreshStatusAndHistory();
    });
    window.addEventListener("storage", (ev) => {
      if (ev.key === PERSON_STORAGE_KEY && document.activeElement !== el.inputPersonName) {
        el.inputPersonName.value = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
        refreshStatusAndHistory();
      }
      if (ev.key === window.WDHWatermark.KEYS.customArea && document.activeElement !== el.inputAreaCustom) {
        setAreaValue(localStorage.getItem(window.WDHWatermark.KEYS.customArea) || "Basement 1");
      }
    });
  }

  function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js?v=20261226-1-r5").catch(() => {});
    });
  }

  // Boot
  applyUrlParams();
  bindEvents();
  window.WDHWatermark.ensureBrandAssets();
  window.WDHWatermark.ensureCustomTopLogoLoaded();
  window.WDHSync.startAutoSync();
  refreshRecentPhotos();
  refreshStatusAndHistory();
  registerSw();
})();
