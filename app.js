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
        const areaStr = (opts.area !== undefined ? String(opts.area || "") : String(localStorage.getItem(WM_KEYS.customArea) || "")).trim();
        const noteStr = String(opts.note || "").trim();
        const areaDisplay = (opts.areaText !== undefined && opts.areaText !== null)
          ? String(opts.areaText).trim()
          : (noteStr ? (areaStr ? `${areaStr} | ${noteStr}` : noteStr) : areaStr);
        const savedPerson = (localStorage.getItem("wdh_wm_custom_person_v1") || "").trim();
        const personStr = String(opts.personName || savedPerson || opts.userName || "Petugas").trim();
        const codeStr = String(opts.verifyCode || opts.code || opts.kodeAsli || "WDH-00000000-XXXXXX").trim();
        const meta = {
          template: opts.template || core.getTemplate(),
          waktuText: opts.waktuText || (isVideo ? parts.waktuVideo : parts.waktuPhoto),
          personilText: areaStr ? (personStr + " • " + areaStr) : personStr,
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
    recentSelectBar: $("recentSelectBar"),
    recentSelectCount: $("recentSelectCount"),
    btnRecentSelectAll: $("btnRecentSelectAll"),
    btnRecentDeleteSelected: $("btnRecentDeleteSelected"),
    btnRecentShareWa: $("btnRecentShareWa"),
    btnRecentCancelSelect: $("btnRecentCancelSelect"),
    recentPhotosHint: $("recentPhotosHint"),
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
    // Modal Konfirmasi Keluar
    exitConfirmModal: $("exitConfirmModal"),
    exitConfirmDesc: $("exitConfirmDesc"),
    btnExitCancel: $("btnExitCancel"),
    btnExitConfirm: $("btnExitConfirm"),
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
    "Basement 1", "Basement 2", "Lt. 1", "Lt. 2", "Lt. 3", "Lt. 4",
    "Lt. 5", "Lt. 6", "Lt. 7", "Lt. 8", "Rooftop", "All Area"
  ];
  const NOTE_PRESETS = ["Cek Rutin"];
  const ZOOM_LEVELS = [1, 1.75, 2.5, 3.2];
  const HOLD_DELAY_MS = 450;
  const HOLD_MOVE_TOLERANCE_PX = 10;
  let recentObjectUrls = [];
  let recentItemsCache = [];
  let currentTab = "photo";
  let isRecentSelectMode = false;
  const selectedRecentCodes = new Set();
  let ignoreNextPopCount = 0;
  let allowNativeExitUntil = 0;
  let holdTimer = null;
  let holdTriggered = false;
  let holdStartX = 0;
  let holdStartY = 0;
  let activeHoldPointerId = null;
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
      `Waktu: ${rec.capturedWib}`
    ];
    const areaLine = formatAreaDisplay(rec.area || "", rec.note || "");
    if (areaLine) lines.push(`Area: ${areaLine}`);
    if (rec.address) lines.push(`Alamat: ${rec.address}`);
    if (rec.coords) lines.push(`GPS: ${rec.coords}`);
    lines.push(rec.syncStatus === "synced" ? "Status Kode: Tercatat di Server" : "Status Kode: Antrean Sinkron Offline");
    return lines.join("\n");
  }

  async function shareMediaToWhatsApp(entries) {
    const valid = (Array.isArray(entries) ? entries : []).filter((e) => e && e.blob);
    if (!valid.length) return;

    try {
      if (typeof File !== "undefined" && navigator.canShare && navigator.share) {
        const files = valid.map((e) => new File(
          [e.blob],
          e.fileName || "saturn-verified.jpg",
          { type: e.mimeType || e.blob.type || "image/jpeg" }
        ));
        if (navigator.canShare({ files })) {
          // Kirim murni file tanpa caption / teks otomatis
          await navigator.share({ files });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }

    // Fallback tanpa caption otomatis & tanpa membuka wa.me/?text=...
    valid.forEach((e, idx) => {
      const fn = e.fileName || "saturn-verified.jpg";
      if (idx === 0) triggerDownload(e.blob, fn);
      else setTimeout(() => triggerDownload(e.blob, fn), idx * 260);
    });
    toast(
      valid.length > 1
        ? `Browser belum mendukung kirim ${valid.length} file sekaligus. File diunduh — lampirkan manual di WhatsApp.`
        : "Browser belum mendukung Share WA langsung. File diunduh — lampirkan manual di WhatsApp.",
      4200
    );
  }

  async function shareTextToWhatsApp(rec) {
    const caption = buildShareCaption(rec);
    await copyText(caption);
    toast("Teks log disalin & membuka WhatsApp.", 3200);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(caption)}`;
    window.open(waUrl, "_blank", "noopener");
  }

  async function shareToWhatsApp(blob, fileName, mimeType, rec) {
    if (blob) {
      return shareMediaToWhatsApp([{ blob, fileName, mimeType }]);
    }
    if (rec) {
      return shareTextToWhatsApp(rec);
    }
  }

  // ---------------- Helper Dropdown Personil / Area / Keterangan ----------------
  function getPersonInputValue() {
    return (el.inputPersonName.value || "").trim();
  }

  function getAreaValue() {
    if (el.selectArea.value === "__custom__") {
      return (el.inputAreaCustom.value || "").trim();
    }
    return (el.selectArea.value || "").trim();
  }

  function setAreaValue(rawVal) {
    const v = String(rawVal || "").trim();
    if (!v) {
      el.selectArea.value = "";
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
    const a = String(area || "").trim();
    const n = String(note || "").trim();
    if (a && n) return `${a} | ${n}`;
    return a || n || "";
  }

  // ---------------- Inisialisasi URL Params ----------------
  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const savedPerson = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
    el.inputPersonName.value = savedPerson;

    const areaParam = params.get("area");
    if (areaParam !== null) {
      setAreaValue(areaParam);
      try {
        localStorage.setItem(window.WDHWatermark.KEYS.customArea, areaParam.trim());
      } catch (_) {}
    } else {
      setAreaValue(window.WDHWatermark.getSettings().area || "");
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
    currentTab = tab || "photo";
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      const active = btn.dataset.tab === currentTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    el.viewPhoto.hidden = currentTab !== "photo";
    el.viewVideo.hidden = currentTab !== "video";
    el.viewHistory.hidden = currentTab !== "history";
    const inHistory = currentTab === "history";
    el.inputMetaSection.hidden = inHistory;
    if (currentTab !== "video" && !isRecording && mediaStream) {
      stopCameraStream();
    }
    if (currentTab === "history") renderHistory();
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

    let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      // Fallback offline jika canvas.toBlob mengembalikan null di beberapa perangkat Android
      try {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        const parts = dataUrl.split(",");
        const binStr = atob(parts[1] || "");
        const len = binStr.length;
        const arr = new Uint8Array(len);
        for (let i = 0; i < len; i++) arr[i] = binStr.charCodeAt(i);
        blob = new Blob([arr], { type: "image/jpeg" });
      } catch (_) {}
    }
    if (!blob) {
      toast("Gagal membuat file gambar JPEG.");
      return;
    }

    const fileName = areaVal ? `${code}_${safeSlug(areaVal)}.jpg` : `${code}.jpg`;
    const localRecordFallback = {
      code,
      mediaType: "photo",
      mimeType: "image/jpeg",
      fileName,
      fileSize: blob.size,
      sha256: "",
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
    };

    // Set state & tampilkan tombol Share WA + auto-download lebih dulu
    // agar tidak pernah terblokir jika IndexedDB bermasalah di perangkat tertentu
    lastPhoto = { blob, fileName, code, record: localRecordFallback };
    el.btnSharePhotoWa.hidden = false;
    const downloaded = triggerDownload(blob, fileName);

    let sha256 = "";
    try {
      sha256 = await window.WDHSync.computeSha256(blob);
    } catch (_) {}

    let rec = localRecordFallback;
    try {
      rec = await window.WDHOfflineDB.saveRecord(Object.assign({}, localRecordFallback, { sha256 }));
      lastPhoto.record = rec;
    } catch (dbErr) {
      console.warn("Gagal simpan riwayat IndexedDB:", dbErr);
    }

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
    } catch (photoDbErr) {
      console.warn("Gagal simpan pratinjau Foto Terbaru:", photoDbErr);
    }

    toast(
      downloaded
        ? `Foto tersimpan ke Downloads & Foto Terbaru (${code}).`
        : "Foto siap di Share WA. Unduhan otomatis diblokir browser.",
      3400
    );

    try { await refreshRecentPhotos(); } catch (_) {}
    try { await refreshStatusAndHistory(); } catch (_) {}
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
      const fileName = areaVal ? `${currentVideoCode}_${safeSlug(areaVal)}.${ext}` : `${currentVideoCode}.${ext}`;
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
          ${(() => {
            const parts = [item.mediaType === "video" ? "VIDEO" : "FOTO"];
            const aText = formatAreaDisplay(item.area || "", item.note || "");
            if (aText) parts.push(escapeHtml(aText));
            if (item.capturedWib) parts.push(escapeHtml(item.capturedWib));
            if (kb) parts.push(kb);
            return parts.join(" • ");
          })()}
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

  function cancelHoldTimer() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    activeHoldPointerId = null;
  }

  function syncRecentSelectUI() {
    const validCodes = new Set(recentItemsCache.map((it) => it.code));
    for (const code of Array.from(selectedRecentCodes)) {
      if (!validCodes.has(code)) selectedRecentCodes.delete(code);
    }
    if (!recentItemsCache.length) {
      isRecentSelectMode = false;
      selectedRecentCodes.clear();
    }

    const total = recentItemsCache.length;
    const count = selectedRecentCodes.size;

    el.recentSelectBar.hidden = !isRecentSelectMode;
    el.recentPhotosHint.hidden = isRecentSelectMode || total === 0;
    el.recentPhotosGrid.classList.toggle("is-selecting", isRecentSelectMode);
    el.recentSelectCount.textContent = `${count} dipilih`;
    el.btnRecentShareWa.disabled = count === 0;
    el.btnRecentShareWa.textContent = count > 0 ? `Share WA (${count})` : "Share WA";
    el.btnRecentDeleteSelected.disabled = count === 0;
    el.btnRecentSelectAll.textContent = "Pilih Semua";
    el.btnRecentSelectAll.disabled = total === 0 || count === total;

    const thumbs = el.recentPhotosGrid.querySelectorAll(".recent-thumb");
    thumbs.forEach((btn) => {
      const code = btn.dataset.code || "";
      const selected = isRecentSelectMode && selectedRecentCodes.has(code);
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-pressed", isRecentSelectMode ? String(selected) : "false");
      const badge = btn.querySelector(".recent-thumb-check");
      if (badge) badge.textContent = selected ? "✓" : "";
    });
  }

  function enterRecentSelectMode(initialCode) {
    isRecentSelectMode = true;
    if (initialCode) selectedRecentCodes.add(initialCode);
    if (navigator.vibrate) {
      try { navigator.vibrate(25); } catch (_) {}
    }
    syncRecentSelectUI();
  }

  function exitRecentSelectMode() {
    cancelHoldTimer();
    isRecentSelectMode = false;
    selectedRecentCodes.clear();
    syncRecentSelectUI();
  }

  function toggleRecentSelection(code) {
    if (!code) return;
    if (selectedRecentCodes.has(code)) selectedRecentCodes.delete(code);
    else selectedRecentCodes.add(code);
    syncRecentSelectUI();
  }

  function toggleSelectAllRecent() {
    if (!recentItemsCache.length) return;
    if (selectedRecentCodes.size === recentItemsCache.length) return;
    for (const item of recentItemsCache) {
      if (item && item.code) selectedRecentCodes.add(item.code);
    }
    syncRecentSelectUI();
  }

  async function deleteSelectedRecentPhotos() {
    const validCodes = new Set(recentItemsCache.map((it) => it && it.code).filter(Boolean));
    const codes = Array.from(selectedRecentCodes).filter((code) => validCodes.has(code));
    if (!codes.length) {
      toast("Pilih minimal 1 foto dulu.");
      return;
    }
    const label = codes.length === 1 ? `foto ${codes[0]}` : `${codes.length} foto terpilih`;
    const ok = window.confirm(
      `Hapus ${label} dari daftar Foto Terbaru?\n\nSalinan di Galeri / Downloads HP dan catatan kode di server tetap aman.`
    );
    if (!ok) return;

    const results = await Promise.allSettled(
      codes.map((code) => window.WDHOfflineDB.deleteRecentPhoto(code))
    );
    const deletedCodes = new Set();
    let failedCount = 0;
    results.forEach((res, idx) => {
      if (res.status === "fulfilled") deletedCodes.add(codes[idx]);
      else failedCount++;
    });

    if (lastPhoto && deletedCodes.has(lastPhoto.code)) {
      lastPhoto = null;
      el.photoPreviewCanvas.hidden = true;
      el.photoPlaceholder.hidden = false;
      el.btnSharePhotoWa.hidden = true;
    }

    exitRecentSelectMode();
    await refreshRecentPhotos();

    if (deletedCodes.size && !failedCount) {
      toast(`${deletedCodes.size} foto dihapus dari tampilan Foto Terbaru.`);
    } else if (deletedCodes.size && failedCount) {
      toast(`${deletedCodes.size} foto dihapus, ${failedCount} gagal dihapus.`, 3400);
    } else {
      toast("Gagal menghapus foto terpilih.", 3400);
    }
  }

  async function shareSelectedRecentPhotos() {
    const chosen = recentItemsCache.filter((item) => item && item.blob && selectedRecentCodes.has(item.code));
    if (!chosen.length) {
      toast("Pilih minimal 1 foto dulu.");
      return;
    }
    const entries = chosen.map((item) => ({
      blob: item.blob,
      fileName: item.fileName || `${item.code}.jpg`,
      mimeType: item.mimeType || item.blob.type || "image/jpeg"
    }));
    await shareMediaToWhatsApp(entries);
  }

  async function refreshRecentPhotos() {
    if (!window.WDHOfflineDB || typeof window.WDHOfflineDB.getRecentPhotos !== "function") return;
    let items = [];
    try {
      items = await window.WDHOfflineDB.getRecentPhotos(20);
    } catch (_) {
      items = [];
    }

    recentItemsCache = items.filter((it) => it && it.blob && it.code);
    clearRecentObjectUrls();
    el.recentPhotosGrid.innerHTML = "";
    el.recentPhotosCount.textContent = String(recentItemsCache.length);
    el.recentPhotosEmpty.hidden = recentItemsCache.length > 0;

    for (const item of recentItemsCache) {
      const objUrl = URL.createObjectURL(item.blob);
      recentObjectUrls.push(objUrl);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-thumb";
      btn.dataset.code = item.code;
      btn.setAttribute("aria-label", `Foto ${item.code}`);

      const img = document.createElement("img");
      img.src = objUrl;
      img.alt = `${item.area || "Foto"} ${item.code}`;
      img.loading = "lazy";
      img.draggable = false;

      const check = document.createElement("span");
      check.className = "recent-thumb-check";
      check.setAttribute("aria-hidden", "true");

      btn.append(img, check);

      const areaText = formatAreaDisplay(item.area || "", item.note || "");
      if (areaText) {
        const meta = document.createElement("span");
        meta.className = "recent-thumb-meta";
        meta.textContent = areaText;
        btn.appendChild(meta);
      }

      btn.addEventListener("contextmenu", (ev) => ev.preventDefault());

      btn.addEventListener("pointerdown", (ev) => {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        holdTriggered = false;
        if (isRecentSelectMode) return;
        cancelHoldTimer();
        activeHoldPointerId = ev.pointerId;
        holdStartX = ev.clientX;
        holdStartY = ev.clientY;
        holdTimer = setTimeout(() => {
          holdTimer = null;
          activeHoldPointerId = null;
          holdTriggered = true;
          enterRecentSelectMode(item.code);
        }, HOLD_DELAY_MS);
      });

      btn.addEventListener("pointermove", (ev) => {
        if (!holdTimer || ev.pointerId !== activeHoldPointerId) return;
        const dist = Math.hypot(ev.clientX - holdStartX, ev.clientY - holdStartY);
        if (dist > HOLD_MOVE_TOLERANCE_PX) cancelHoldTimer();
      });

      btn.addEventListener("pointerup", (ev) => {
        if (ev.pointerId === activeHoldPointerId) cancelHoldTimer();
      });

      btn.addEventListener("pointercancel", (ev) => {
        if (ev.pointerId === activeHoldPointerId) cancelHoldTimer();
      });

      btn.addEventListener("pointerleave", (ev) => {
        if (ev.pointerType === "mouse" && ev.pointerId === activeHoldPointerId) cancelHoldTimer();
      });

      btn.addEventListener("click", (ev) => {
        if (holdTriggered) {
          holdTriggered = false;
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        if (isRecentSelectMode) {
          toggleRecentSelection(item.code);
        } else {
          openLightbox(item);
        }
      });

      el.recentPhotosGrid.appendChild(btn);
    }

    syncRecentSelectUI();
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
    const areaLine = formatAreaDisplay(item.area || "", item.note || "");
    const lbMetaParts = [];
    if (areaLine) lbMetaParts.push(areaLine);
    if (item.capturedWib) lbMetaParts.push(item.capturedWib);
    el.lightboxMeta.textContent = lbMetaParts.join(" • ");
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
    await shareMediaToWhatsApp([{
      blob: item.blob,
      fileName: item.fileName || `${item.code}.jpg`,
      mimeType: item.mimeType || "image/jpeg"
    }]);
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

    // Dropdown Area / Lokasi (kosong, Basement 1, Basement 2, Lt. 1–8, Rooftop, All Area + manual)
    const saveAreaSelection = () => {
      const isCustom = el.selectArea.value === "__custom__";
      el.inputAreaCustom.hidden = !isCustom;
      try {
        localStorage.setItem(window.WDHWatermark.KEYS.customArea, getAreaValue());
      } catch (_) {}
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
      shareMediaToWhatsApp([{
        blob: lastPhoto.blob,
        fileName: lastPhoto.fileName,
        mimeType: "image/jpeg"
      }]);
    });

    // Bar kontrol multiselect Foto Terbaru Diambil
    el.btnRecentSelectAll.addEventListener("click", toggleSelectAllRecent);
    el.btnRecentDeleteSelected.addEventListener("click", deleteSelectedRecentPhotos);
    el.btnRecentShareWa.addEventListener("click", shareSelectedRecentPhotos);
    el.btnRecentCancelSelect.addEventListener("click", exitRecentSelectMode);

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
    // Modal konfirmasi keluar aplikasi & navigasi tombol Kembali HP
    el.btnExitCancel.addEventListener("click", () => {
      closeExitConfirm();
      allowNativeExitUntil = 0;
      armBackGuard();
    });
    el.btnExitConfirm.addEventListener("click", performExitApp);
    el.exitConfirmModal.addEventListener("click", (ev) => {
      if (ev.target === el.exitConfirmModal) {
        closeExitConfirm();
        allowNativeExitUntil = 0;
        armBackGuard();
      }
    });
    const ensureGuardOnGesture = (ev) => {
      if (Date.now() < allowNativeExitUntil) return;
      if (ev && ev.target && el.exitConfirmModal.contains(ev.target)) return;
      if (!window.history.state || !window.history.state.wdhAppGuard) {
        armBackGuard();
      }
    };
    document.addEventListener("pointerdown", ensureGuardOnGesture, { capture: true, passive: true });
    document.addEventListener("click", ensureGuardOnGesture, { capture: true, passive: true });
    window.addEventListener("popstate", (ev) => {
      if (ignoreNextPopCount > 0) {
        ignoreNextPopCount--;
        return;
      }
      if (Date.now() < allowNativeExitUntil) return;
      if (ev.state && ev.state.wdhAppGuard) return;
      handleBackAction();
      armBackGuard();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!el.exitConfirmModal.hidden) closeExitConfirm();
      else if (!el.settingsModal.hidden) closeSettings(true);
      else if (!el.photoLightboxModal.hidden) closeLightbox();
      else if (isRecentSelectMode) exitRecentSelectMode();
      else if (currentTab !== "photo") {
        switchTab("photo");
        if (isRecording) toast("Rekaman masih berjalan di tab Rekam Video.");
      }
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
      shareMediaToWhatsApp([{
        blob: lastVideo.blob,
        fileName: lastVideo.fileName,
        mimeType: lastVideo.blob.type
      }]);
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
      if (Date.now() >= allowNativeExitUntil) armBackGuard();
    });
    window.addEventListener("storage", (ev) => {
      if (ev.key === PERSON_STORAGE_KEY && document.activeElement !== el.inputPersonName) {
        el.inputPersonName.value = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
        refreshStatusAndHistory();
      }
      if (ev.key === window.WDHWatermark.KEYS.customArea && document.activeElement !== el.inputAreaCustom) {
        setAreaValue(localStorage.getItem(window.WDHWatermark.KEYS.customArea) || "");
      }
    });
  }

  // ---------------- Navigasi Kembali (HP) & Konfirmasi Keluar ----------------
  function initBackGuardBase() {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    try {
      const st = window.history.state;
      if (!st || (!st.wdhAppBase && !st.wdhAppGuard)) {
        window.history.replaceState({ wdhAppBase: true }, "");
      }
    } catch (_) {}
    armBackGuard();
  }

  function armBackGuard() {
    if (Date.now() < allowNativeExitUntil) return;
    if (!window.history || typeof window.history.pushState !== "function") return;
    try {
      if (window.history.state && window.history.state.wdhAppGuard) return;
      window.history.pushState({ wdhAppGuard: true }, "");
    } catch (_) {}
  }

  function openExitConfirm() {
    if (el.exitConfirmDesc) {
      el.exitConfirmDesc.textContent = isRecording
        ? "Rekaman video masih berjalan. Yakin ingin keluar dari Saturn Verified Offline?"
        : "Yakin ingin keluar dari Saturn Verified Offline?";
    }
    el.exitConfirmModal.hidden = false;
  }

  function closeExitConfirm() {
    el.exitConfirmModal.hidden = true;
  }

  function handleBackAction() {
    if (!el.exitConfirmModal.hidden) {
      closeExitConfirm();
      return;
    }
    if (!el.settingsModal.hidden) {
      closeSettings(true);
      return;
    }
    if (!el.photoLightboxModal.hidden) {
      closeLightbox();
      return;
    }
    if (isRecentSelectMode) {
      exitRecentSelectMode();
      return;
    }
    if (currentTab !== "photo") {
      switchTab("photo");
      if (isRecording) {
        toast("Rekaman masih berjalan di tab Rekam Video.");
      }
      return;
    }
    openExitConfirm();
  }

  function performExitApp() {
    closeExitConfirm();
    allowNativeExitUntil = Date.now() + 4500;
    const onGuard = Boolean(window.history.state && window.history.state.wdhAppGuard);
    const hasPrevPage = window.history.length > (onGuard ? 2 : 1);

    if (hasPrevPage) {
      ignoreNextPopCount = 1;
      try {
        window.history.go(onGuard ? -2 : -1);
      } catch (_) {
        ignoreNextPopCount = 0;
        try { window.history.back(); } catch (__) {}
      }
      setTimeout(() => {
        if (document.visibilityState === "visible") {
          ignoreNextPopCount = 0;
          try { window.close(); } catch (_) {}
        }
      }, 450);
      return;
    }

    // Tab baru / PWA standalone tanpa halaman sebelumnya
    try { window.close(); } catch (_) {}
    setTimeout(() => {
      if (document.visibilityState === "visible") {
        if (onGuard) {
          ignoreNextPopCount = 1;
          try { window.history.back(); } catch (_) { ignoreNextPopCount = 0; }
        }
        toast("Tekan Kembali sekali lagi untuk keluar.", 3200);
      }
    }, 280);
  }

  function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js?v=20261227-1-r8").catch(() => {});
    });
  }

  // Boot
  applyUrlParams();
  initBackGuardBase();
  bindEvents();
  window.WDHWatermark.ensureBrandAssets();
  window.WDHWatermark.ensureCustomTopLogoLoaded();
  window.WDHSync.startAutoSync();
  refreshRecentPhotos();
  refreshStatusAndHistory();
  registerSw();
})();
