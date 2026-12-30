/**
 * app.js — Pengendali utama SATURN CAM Offline (V2-r15)
 * Pembaruan V2-r15 (build 20261230-2-r15):
 * - Mode Hybrid Kamera Foto: tombol utama "Aktifkan Kamera" membuka kamera live WebRTC
 *   fullscreen sehingga watermark Saturn Verified tampil langsung saat membidik.
 * - Tambah tombol orientasi Landscape / Potret (#btnPhotoOrient) di HUD Foto dengan
 *   requestFullscreen + screen.orientation.lock("landscape") dan crop 16:9 / potret.
 * - Fallback Kamera Bawaan HP (HD/HDR) tetap tersedia via #btnNativePhoto (layar utama)
 *   dan pintasan #btnHudNativePhoto (dock kamera live); stream kamera live otomatis
 *   dilepas sebelum membuka kamera bawaan OS.
 * Pembaruan sebelumnya V2-r14 (build 20261230-2-r14):
 * - Mode hybrid logo di atas judul: Upload Galeri/Storage (resize maks 512px,
 *   transparansi terjaga, 100% offline), Tempel clipboard, dan Hapus.
 * - Pencarian logo online langsung di dalam aplikasi (Wikimedia Commons +
 *   Wikipedia Indonesia tanpa API key, serta opsi Google Custom Search API),
 *   auto-import URL gambar langsung, dan pintasan Google Images.
 * - Default pengguna baru kosong (`wdh_wm_show_top_logo_v3` = false,
 *   `wdh_wm_custom_top_logo_v2` = "") tanpa fallback ke logo InKes.
 * Pembaruan sebelumnya V2-r13 (build 20261230-2-r13):
 * - Kolom alamat (#inputCustomAddress) dan koordinat GPS (#inputCustomCoords)
 *   dikunci readonly (tanpa keyboard/edit manual); hanya bisa diisi lewat
 *   Cari Alamat Terdekat, Ambil GPS, atau dikosongkan dengan tombol Kosongkan.
 * - Penjagaan nilai terkunci di memori saat Terapkan agar edit manual lewat DOM
 *   tidak dapat masuk ke pengaturan watermark.
 * Pembaruan sebelumnya V2-r12 (build 20261230-2-r12):
 * - Daftar hasil pencarian alamat dibuat dropdown buka–tutup (auto-buka saat hasil
 *   ditemukan, auto-tutup setelah salah satu alamat dipilih).
 * Pembaruan sebelumnya V2-r11 (build 20261230-2-r11):
 * - Penyelarasan tombol Share WA Lightbox (#btnLightboxShareWa) ke gaya teks hijau polos
 *   .btn-wa-text + ikon SVG WhatsApp tanpa kotak.
 * - Sinkronisasi tag build ke 20261230-2-r11 (APP_VERSION sync.js & cache SW ikut naik).
 *
 * Pembaruan V2-r10 (build 20261228-2-r10):
 * - Share WA video langsung (strip ;codecs=... dari MIME agar navigator.canShare/share
 *   menerima file video di Android/ColorOS) + tampilan tombol disamakan persis dengan
 *   Share WA mode Foto (.btn-wa-text hijau polos + ikon SVG WhatsApp tanpa kotak).
 * - Fullscreen kamera video aktif di mode Potret maupun Landscape (dock kontrol di luar
 *   area watermark Saturn Verified).
 * - Tombol mode Foto & Video dipindahkan ke sisi kiri & kanan tombol "Aktifkan Kamera"
 *   secara seragam di tab Foto maupun Rekam Video.
 * - Subjudul header "Kamera HP & Mode Offline" dihapus.
 *
 * Pembaruan V2-r9 (build 20261228-2-r9): Rebranding SATURN CAM, tombol Potret responsif,
 * swipe 1:1 halus + preload, pencatatan kode asli murni latar belakang, hapus latar merah
 * watermark, Cari Alamat Terdekat (teks polos), dan default Area Gedung InKes.
 * Pembaruan V2-r8 (build 20261228-2-r8): Multi-WA di header, overlay cepat 400ms, swipe next/prev.
 * Pembaruan V2-r7 (build 20261228-2-r7): Tombol orientasi Landscape / Potret (#btnVideoOrient).
 * Pembaruan V2-r6 (build 20261228-2-r6): Aktifkan Kamera tab Foto langsung ke Kamera HP bawaan.
 * Pembaruan V2-r5 (build 20261227-2-r5): Flash/Torch & perbaikan auto-rotation.
 */
(function () {
  "use strict";

  // =========================================================================
  // Adapter: menjembatani window.WdhWatermark (V68 r5) ke antarmuka app.js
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
    showTopLogo: "wdh_wm_show_top_logo_v3",
    customTopLogo: "wdh_wm_custom_top_logo_v2",
    topLogoScale: "wdh_wm_top_logo_scale_v1"
  };

  const LOCKED_TEMPLATE = "armor_clean";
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
      getTemplate: () => LOCKED_TEMPLATE,
      setTemplate: () => LOCKED_TEMPLATE,
      getSettings: () => {
        const customAddr = core.getCustomAddress();
        const customCrds = core.getCustomCoords();
        const customArea = (localStorage.getItem(WM_KEYS.customArea) || "").trim();
        const customPerson = (localStorage.getItem("wdh_wm_custom_person_v1") || "").trim();
        return {
          template: LOCKED_TEMPLATE,
          panelAlpha: 0,
          helmetAlpha: 0,
          cardScale: core.getCardScale(),
          headerTitle: core.getHeaderTitle(),
          showTopLogo: typeof core.getShowTopLogo === "function" ? core.getShowTopLogo() : false,
          customTopLogo: typeof core.getCustomTopLogo === "function" ? core.getCustomTopLogo() : "",
          topLogoScale: typeof core.getTopLogoScale === "function" ? core.getTopLogoScale() : 1.0,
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
        if (patch.headerTitle !== undefined) core.setHeaderTitle(patch.headerTitle);
        if (patch.panelAlpha !== undefined && typeof core.setPanelAlpha === "function") core.setPanelAlpha(0);
        if (patch.cardScale !== undefined) core.setCardScale(patch.cardScale);
        if (patch.customTopLogo !== undefined && typeof core.setCustomTopLogo === "function") {
          core.setCustomTopLogo(patch.customTopLogo);
          if (cachedLogos) cachedLogos.topLogo = null;
        }
        if (patch.showTopLogo !== undefined && typeof core.setShowTopLogo === "function") core.setShowTopLogo(Boolean(patch.showTopLogo));
        if (patch.topLogoScale !== undefined && typeof core.setTopLogoScale === "function") core.setTopLogoScale(patch.topLogoScale);
        if (patch.showAddress !== undefined) core.setShowAddress(patch.showAddress);
        if (patch.showCoords !== undefined) core.setShowCoords(patch.showCoords);
        if (patch.customAddress !== undefined) core.setCustomAddress(patch.customAddress);
        else if (patch.address !== undefined) core.setCustomAddress(patch.address);
        if (patch.customCoords !== undefined) core.setCustomCoords(patch.customCoords);
        else if (patch.coords !== undefined) core.setCustomCoords(patch.coords);
        if (patch.area !== undefined) {
          localStorage.setItem(WM_KEYS.customArea, String(patch.area || "").trim());
        }
        if (patch.personName !== undefined || patch.customPersonName !== undefined) {
          const pVal = String((patch.personName !== undefined ? patch.personName : patch.customPersonName) || "").trim();
          try { localStorage.setItem("wdh_wm_custom_person_v1", pVal); } catch (_) {}
        }
      },
      ensureBrandAssets: () => loadAllLogos(),
      ensureCustomTopLogoLoaded: (forceReload) => {
        if (typeof core.ensureCustomTopLogoLoaded !== "function") return Promise.resolve(null);
        return core.ensureCustomTopLogoLoaded(forceReload).then((img) => {
          if (cachedLogos) cachedLogos.topLogo = img || null;
          return img || null;
        });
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
          template: LOCKED_TEMPLATE,
          waktuText: opts.waktuText || (isVideo ? parts.waktuVideo : parts.waktuPhoto),
          personilText: areaStr ? (personStr + " • " + areaStr) : personStr,
          areaText: areaDisplay,
          alamatText: opts.address || core.getCustomAddress() || core.DEFAULT_ADDRESS,
          kodeAsli: codeStr,
          headerTitle: opts.headerTitle || core.getHeaderTitle(),
          showAddress: typeof opts.showAddress === "boolean" ? opts.showAddress : core.getShowAddress(),
          showCoords: typeof opts.showCoords === "boolean" ? opts.showCoords : core.getShowCoords(),
          coordsText: opts.coords || core.getCustomCoords() || "",
          isLivePreview: Boolean(opts.isLivePreview),
          freshLuma: Boolean(opts.freshLuma)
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
    // Foto (Hybrid: Kamera Live Watermark + Landscape/Potret + fallback Kamera HP HD/HDR)
    viewPhoto: $("viewPhoto"),
    nativeCameraInput: $("nativeCameraInput"),
    photoStageCard: $("photoStageCard"),
    photoStageViewport: $("photoStageViewport"),
    camHudTop: $("camHudTop"),
    camHudBottom: $("camHudBottom"),
    btnHudAspect: $("btnHudAspect"),
    btnPhotoOrient: $("btnPhotoOrient"),
    btnHudNativePhoto: $("btnHudNativePhoto"),
    btnHudSwitchVideo: $("btnHudSwitchVideo"),
    btnHudSettings: $("btnHudSettings"),
    hudSelectArea: $("hudSelectArea"),
    hudSelectNote: $("hudSelectNote"),
    hudCustomRow: $("hudCustomRow"),
    hudCustomAreaInput: $("hudCustomAreaInput"),
    hudCustomNoteInput: $("hudCustomNoteInput"),
    btnHudCustomDone: $("btnHudCustomDone"),
    btnHudLastThumb: $("btnHudLastThumb"),
    hudLastThumbImg: $("hudLastThumbImg"),
    hudLastThumbIcon: $("hudLastThumbIcon"),
    photoMainActions: $("photoMainActions"),
    photoPlaceholder: $("photoPlaceholder"),
    photoLiveCanvas: $("photoLiveCanvas"),
    photoPreviewCanvas: $("photoPreviewCanvas"),
    photoShutterFlash: $("photoShutterFlash"),
    photoResultOverlay: $("photoResultOverlay"),
    photoOverlayImg: $("photoOverlayImg"),
    photoOverlayCode: $("photoOverlayCode"),
    photoOverlayHint: $("photoOverlayHint"),
    photoOverlayFill: $("photoOverlayFill"),
    btnSnapPhoto: $("btnSnapPhoto"),
    btnSwitchPhotoFacing: $("btnSwitchPhotoFacing"),
    btnStopPhotoCam: $("btnStopPhotoCam"),
    btnToggleFlash: $("btnToggleFlash"),
    btnTakePhoto: $("btnTakePhoto"),
    btnNativePhoto: $("btnNativePhoto"),
    photoFallbackRow: $("photoFallbackRow"),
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
    btnLightboxDownload: $("btnLightboxDownload"),
    btnLightboxShareWa: $("btnLightboxShareWa"),
    btnLightboxDelete: $("btnLightboxDelete"),
    // Video
    viewVideo: $("viewVideo"),
    videoStageCard: $("videoStageCard"),
    videoActionRow: $("videoActionRow"),
    recBadge: $("recBadge"),
    recTimer: $("recTimer"),
    videoPlaceholder: $("videoPlaceholder"),
    videoLiveCanvas: $("videoLiveCanvas"),
    videoPlayback: $("videoPlayback"),
    btnStartCam: $("btnStartCam"),
    btnRecordToggle: $("btnRecordToggle"),
    btnVideoFlash: $("btnVideoFlash"),
    btnSwitchFacing: $("btnSwitchFacing"),
    btnVideoOrient: $("btnVideoOrient"),
    btnStopCam: $("btnStopCam"),
    videoResultMeta: $("videoResultMeta"),
    videoVerifyCodeText: $("videoVerifyCodeText"),
    btnCopyVideoCode: $("btnCopyVideoCode"),
    videoStatusLine: $("videoStatusLine"),
    btnShareVideoWa: $("btnShareVideoWa"),
    btnSaveVideoAgain: $("btnSaveVideoAgain"),
    btnResetVideo: $("btnResetVideo"),
    // Riwayat (legacy, tidak ditampilkan di UI)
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
    cardScaleRange: $("cardScaleRange"),
    cardScaleVal: $("cardScaleVal"),
    toggleShowTopLogo: $("toggleShowTopLogo"),
    topLogoPreviewBox: $("topLogoPreviewBox"),
    topLogoPreviewImg: $("topLogoPreviewImg"),
    topLogoPreviewEmpty: $("topLogoPreviewEmpty"),
    topLogoPreviewLabel: $("topLogoPreviewLabel"),
    topLogoPreviewMeta: $("topLogoPreviewMeta"),
    btnUploadTopLogo: $("btnUploadTopLogo"),
    btnPasteTopLogo: $("btnPasteTopLogo"),
    btnClearTopLogo: $("btnClearTopLogo"),
    inputUploadTopLogo: $("inputUploadTopLogo"),
    inputTopLogoSearch: $("inputTopLogoSearch"),
    btnSearchTopLogo: $("btnSearchTopLogo"),
    btnOpenGoogleLogoSearch: $("btnOpenGoogleLogoSearch"),
    topLogoSearchStatus: $("topLogoSearchStatus"),
    btnToggleTopLogoResults: $("btnToggleTopLogoResults"),
    topLogoResultsToggleLabel: $("topLogoResultsToggleLabel"),
    topLogoSearchResults: $("topLogoSearchResults"),
    googleLogoApiDetails: $("googleLogoApiDetails"),
    inputGoogleCseKey: $("inputGoogleCseKey"),
    inputGoogleCseCx: $("inputGoogleCseCx"),
    btnClearGoogleApi: $("btnClearGoogleApi"),
    topLogoScaleRange: $("topLogoScaleRange"),
    topLogoScaleVal: $("topLogoScaleVal"),
    toggleShowAddress: $("toggleShowAddress"),
    inputCustomAddress: $("inputCustomAddress"),
    btnClearCustomAddress: $("btnClearCustomAddress"),
    inputAddressSearch: $("inputAddressSearch"),
    btnFindNearbyAddress: $("btnFindNearbyAddress"),
    addressSearchStatus: $("addressSearchStatus"),
    btnToggleNearbyResults: $("btnToggleNearbyResults"),
    nearbyResultsToggleLabel: $("nearbyResultsToggleLabel"),
    addressSearchResults: $("addressSearchResults"),
    toggleShowCoords: $("toggleShowCoords"),
    inputCustomCoords: $("inputCustomCoords"),
    btnRefreshGps: $("btnRefreshGps"),
    btnClearCustomCoords: $("btnClearCustomCoords"),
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

  const NOTE_STORAGE_KEY = "wdh_saturn_last_note_v1";
  const PERSON_STORAGE_KEY = "wdh_wm_custom_person_v1";
  const DEFAULT_AREA = "Gedung InKes";
  const AREA_DEFAULT_MIGRATION_KEY = "wdh_area_default_r9_v1";
  const AREA_PRESETS = [
    "Gedung InKes", "Basement 1", "Basement 2", "Lt. 1", "Lt. 2", "Lt. 3", "Lt. 4",
    "Lt. 5", "Lt. 6", "Lt. 7", "Lt. 8", "Rooftop", "All Area"
  ];
  const NOTE_PRESETS = ["Cek Rutin"];
  const ZOOM_LEVELS = [1, 1.75, 2.5, 3.2];
  const HOLD_DELAY_MS = 450;
  const HOLD_MOVE_TOLERANCE_PX = 10;
  const ASPECT_MODE_KEY = "wdh_saturn_photo_aspect_v1";
  const OVERLAY_GUARD_MS = 400;
  const OVERLAY_DISMISS_AFTER_MS = 0;
  const MAX_MEMORY_PHOTOS = 20;
  const LIVE_PREVIEW_MAX_EDGE = 1280;
  const CAPTURE_MAX_EDGE = 2560;
  const JPEG_CAPTURE_QUALITY = 0.90;

  let toastTimer = null;
  let lastPhoto = null;
  let lastVideo = null;

  // State Kamera Live WebRTC (Mode FOTO)
  let photoMediaStream = null;
  let photoHiddenVideoEl = null;
  let photoRafId = null;
  let photoLoopPaused = false;
  let photoSnapCanvas = null;
  let photoFacingMode = "environment";
  let photoAspectMode = (() => {
    try {
      const saved = localStorage.getItem(ASPECT_MODE_KEY);
      return saved === "original" ? "original" : "full";
    } catch (_) {
      return "full";
    }
  })();
  let photoOrientMode = "auto"; // "auto" | "landscape" | "portrait"
  let photoEnteredFullscreen = false;
  let photoOrientSwitchSeq = 0;
  let photoOrientUnlockTimer = null;
  let lastPhotoOrientBtnState = "";
  let lastPhotoCanvasW = 0;
  let lastPhotoCanvasH = 0;
  let cachedLiveMeta = null;
  let hudLastThumbUrl = "";
  let photoLivePreviewCode = "";
  let resumePhotoCamOnVisible = false;
  let isCapturingPhoto = false;
  let torchEnabled = false;

  // State Overlay Guard hasil foto
  let photoOverlayUrl = "";
  let photoOverlayOpenedAtMs = 0;
  let photoOverlayAutoTimer = null;
  let photoOverlayHintTimer = null;
  let pendingSyncAfterOverlay = null;
  let pendingSyncCode = "";

  // State Kamera Live WebRTC (Mode VIDEO)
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
  let videoOrientMode = "auto"; // "auto" | "landscape" | "portrait"
  let videoEnteredFullscreen = false;
  let isProgrammaticFsExit = false;
  let fsExitSafetyTimer = null;
  let orientSwitchSeq = 0;
  let orientUnlockTimer = null;
  let lastOrientBtnState = "";
  let lastVideoCanvasW = 0;
  let lastVideoCanvasH = 0;

  // State Pengaturan, Riwayat & Lightbox
  let activeSettingsSnapshot = null;
  let lockedCustomAddress = "";
  let lockedCustomCoords = "";
  const GCSE_KEY_STORAGE = "wdh_saturn_gcse_key_v1";
  const GCSE_CX_STORAGE = "wdh_saturn_gcse_cx_v1";
  const MAX_LOGO_FILE_BYTES = 15 * 1024 * 1024;
  let draftTopLogoDataUrl = "";
  let draftTopLogoSourceLabel = "";
  let logoSearchSeq = 0;
  let recentObjectUrls = [];
  const recentUrlByCode = new Map();
  const preloadedUrlSet = new Set();
  let recentItemsCache = [];
  let lastKnownGps = null;
  let nearbySearchSeq = 0;
  let memoryFallbackPhotos = [];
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
  let activeLightboxIndex = -1;
  let activeLightboxUrl = "";
  let activeZoom = 1;
  let activePreviewItem = null;
  let previewDrawSeq = 0;
  let previewSwipeStartX = 0;
  let previewSwipeStartY = 0;
  let previewSwipeStartMs = 0;
  let previewSwipePointerId = null;
  let previewSwipeTracking = false;
  let previewSwipeHorizontal = false;
  let previewSwiped = false;
  let previewSwipedResetTimer = null;
  let previewSlideTimer = null;
  let lightboxSwipeStartX = 0;
  let lightboxSwipeStartY = 0;
  let lightboxSwipeStartMs = 0;
  let lightboxSwipePointerId = null;
  let lightboxSwipeTracking = false;
  let lightboxSwipeHorizontal = false;
  let lightboxSwiped = false;
  let lightboxSwipedResetTimer = null;
  let lightboxSlideTimer = null;
  let lightboxActiveUrlOwnedByCache = false;

  function toast(msg, ms = 2600) {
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

  function normalizeShareMime(rawMime, fileName) {
    const base = String(rawMime || "").split(";")[0].trim().toLowerCase();
    if (base && base !== "application/octet-stream") return base;
    const fn = String(fileName || "").toLowerCase();
    if (fn.endsWith(".mp4")) return "video/mp4";
    if (fn.endsWith(".webm")) return "video/webm";
    if (fn.endsWith(".png")) return "image/png";
    return "image/jpeg";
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
      if (typeof File !== "undefined" && navigator.share) {
        const files = valid.map((e) => {
          const fn = e.fileName || "saturn-verified.jpg";
          const cleanMime = normalizeShareMime(e.mimeType || e.blob.type, fn);
          const cleanBlob = (e.blob.type && e.blob.type.includes(";"))
            ? new Blob([e.blob], { type: cleanMime })
            : e.blob;
          return new File([cleanBlob], fn, { type: cleanMime });
        });
        const canShareFiles = typeof navigator.canShare === "function"
          ? navigator.canShare({ files })
          : true;
        if (canShareFiles) {
          await navigator.share({ files });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      console.warn("Share WA langsung gagal:", err);
    }

    valid.forEach((e, idx) => {
      const fn = e.fileName || "saturn-verified.jpg";
      if (idx === 0) triggerDownload(e.blob, fn);
      else setTimeout(() => triggerDownload(e.blob, fn), idx * 260);
    });
    const isVideoShare = valid.some((e) => normalizeShareMime(e.mimeType || e.blob.type, e.fileName).startsWith("video/"));
    toast(
      valid.length > 1
        ? `Browser belum mendukung kirim ${valid.length} file sekaligus. File diunduh — lampirkan manual di WhatsApp.`
        : (isVideoShare
          ? "Browser belum mendukung Share WA langsung untuk format video ini. Video diunduh — lampirkan manual di WhatsApp."
          : "Browser belum mendukung Share WA langsung. File diunduh — lampirkan manual di WhatsApp."),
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
    if (blob) return shareMediaToWhatsApp([{ blob, fileName, mimeType }]);
    if (rec) return shareTextToWhatsApp(rec);
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function canvasToJpegBlob(canvas, quality = 0.92) {
    return new Promise((resolve) => {
      try {
        canvas.toBlob((b) => {
          if (b) return resolve(b);
          try {
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            const parts = dataUrl.split(",");
            const binStr = atob(parts[1] || "");
            const len = binStr.length;
            const arr = new Uint8Array(len);
            for (let i = 0; i < len; i++) arr[i] = binStr.charCodeAt(i);
            resolve(new Blob([arr], { type: "image/jpeg" }));
          } catch (_) {
            resolve(null);
          }
        }, "image/jpeg", quality);
      } catch (_) {
        resolve(null);
      }
    });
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

  function addMemoryFallbackPhoto(entry) {
    if (!entry || !entry.code || !entry.blob) return;
    memoryFallbackPhotos = [entry, ...memoryFallbackPhotos.filter((x) => x.code !== entry.code)].slice(0, MAX_MEMORY_PHOTOS);
  }

  function removeMemoryFallbackPhoto(code) {
    memoryFallbackPhotos = memoryFallbackPhotos.filter((x) => x.code !== code);
  }

  // ---------------- Helper V2 r1: HUD Sync, Meta Cache, Crop & Thumb ----------------
  function refreshLiveMetaCache() {
    const settings = window.WDHWatermark.getSettings();
    const areaVal = getAreaValue();
    const noteVal = getNoteValue();
    const customPerson = getPersonInputValue();
    const user = window.WDHSync.getUser();
    const userName = user ? (user.displayName || user.email || "") : "";
    cachedLiveMeta = {
      settings,
      areaVal,
      noteVal,
      areaText: formatAreaDisplay(areaVal, noteVal),
      personName: customPerson || userName || "Petugas",
      userName
    };
  }

  function populateHudSelectOptions() {
    if (el.hudSelectArea && el.selectArea) {
      el.hudSelectArea.innerHTML = el.selectArea.innerHTML;
      const optEmpty = el.hudSelectArea.querySelector('option[value=""]');
      if (optEmpty) optEmpty.textContent = "Area: (Kosong)";
    }
    if (el.hudSelectNote && el.selectNote) {
      el.hudSelectNote.innerHTML = el.selectNote.innerHTML;
      const optEmpty = el.hudSelectNote.querySelector('option[value=""]');
      if (optEmpty) optEmpty.textContent = "Ket: (Kosong)";
    }
  }

  function syncHudMetaFromMain() {
    if (el.hudSelectArea && el.selectArea) {
      el.hudSelectArea.value = el.selectArea.value;
    }
    if (el.hudSelectNote && el.selectNote) {
      el.hudSelectNote.value = el.selectNote.value;
    }
    if (el.hudCustomAreaInput && el.inputAreaCustom) {
      el.hudCustomAreaInput.value = el.inputAreaCustom.value;
    }
    if (el.hudCustomNoteInput && el.inputNoteCustom) {
      el.hudCustomNoteInput.value = el.inputNoteCustom.value;
    }
    refreshLiveMetaCache();
  }

  function updateHudAspectUI() {
    const isFull = photoAspectMode === "full";
    if (el.btnHudAspect) {
      el.btnHudAspect.textContent = isFull ? "Penuh" : "Asli";
      el.btnHudAspect.setAttribute("aria-label", isFull ? "Rasio pratinjau: Penuh. Ketuk untuk Asli." : "Rasio pratinjau: Asli. Ketuk untuk Penuh.");
    }
    const fs = el.photoStageCard.classList.contains("is-fullscreen");
    el.photoStageCard.classList.toggle("is-aspect-full", fs && isFull);
    el.photoStageCard.classList.toggle("is-aspect-original", fs && !isFull);
  }

  function setPhotoCamFullscreen(active) {
    el.photoStageCard.classList.toggle("is-fullscreen", active);
    document.body.classList.toggle("is-photo-cam-active", active);
    if (el.camHudTop) el.camHudTop.hidden = !active;
    if (el.camHudBottom) el.camHudBottom.hidden = !active;
    if (el.photoMainActions) el.photoMainActions.hidden = active;
    if (el.photoFallbackRow) el.photoFallbackRow.hidden = active;
    if (!active && el.hudCustomRow) {
      el.hudCustomRow.hidden = true;
      if (el.hudCustomAreaInput) el.hudCustomAreaInput.hidden = true;
      if (el.hudCustomNoteInput) el.hudCustomNoteInput.hidden = true;
    }
    updateHudAspectUI();
    if (active) {
      syncHudMetaFromMain();
      updateHudLastThumb();
    }
  }

  function computePhotoCrop(vw, vh, viewW, viewH, aspectMode, orientMode = "auto") {
    if (!vw || !vh) {
      return { sx: 0, sy: 0, sw: vw, sh: vh };
    }
    if (orientMode === "landscape") {
      if (aspectMode === "original" && vw > vh) {
        return { sx: 0, sy: 0, sw: vw, sh: vh };
      }
      return computeExactCoverCrop(vw, vh, 16, 9);
    }
    if (orientMode === "portrait") {
      if (aspectMode === "original") {
        return vw <= vh ? { sx: 0, sy: 0, sw: vw, sh: vh } : computeExactCoverCrop(vw, vh, 3, 4);
      }
      const baseRatio = (viewW && viewH) ? (Math.min(viewW, viewH) / Math.max(viewW, viewH)) : (9 / 16);
      let targetRatio = baseRatio;
      const srcRatio = vw / vh;
      const ratioDiff = Math.max(srcRatio / baseRatio, baseRatio / srcRatio);
      if (ratioDiff > 2.2) {
        targetRatio = srcRatio > baseRatio ? srcRatio / 1.85 : srcRatio * 1.85;
      }
      if (vw > vh && targetRatio > 0.75) targetRatio = 0.75;
      if (srcRatio > targetRatio) {
        const sw = Math.max(1, Math.round(vh * targetRatio));
        const sx = Math.max(0, Math.round((vw - sw) / 2));
        return { sx, sy: 0, sw, sh: vh };
      }
      const sh = Math.max(1, Math.round(vw / targetRatio));
      const sy = Math.max(0, Math.round((vh - sh) / 2));
      return { sx: 0, sy, sw: vw, sh };
    }
    if (aspectMode !== "full" || !viewW || !viewH) {
      return { sx: 0, sy: 0, sw: vw, sh: vh };
    }
    const srcRatio = vw / vh;
    const dstRatio = viewW / viewH;
    const ratioDiff = Math.max(srcRatio / dstRatio, dstRatio / srcRatio);
    let targetRatio = dstRatio;
    if (ratioDiff > 2.2) {
      targetRatio = srcRatio > dstRatio ? srcRatio / 1.85 : srcRatio * 1.85;
    }
    if (srcRatio > targetRatio) {
      const sw = Math.max(1, Math.round(vh * targetRatio));
      const sx = Math.max(0, Math.round((vw - sw) / 2));
      return { sx, sy: 0, sw, sh: vh };
    }
    const sh = Math.max(1, Math.round(vw / targetRatio));
    const sy = Math.max(0, Math.round((vh - sh) / 2));
    return { sx: 0, sy, sw: vw, sh };
  }

  function getLatestSharePhotoItem() {
    if (lastPhoto && lastPhoto.blob) return lastPhoto;
    if (recentItemsCache.length && recentItemsCache[0] && recentItemsCache[0].blob) {
      return recentItemsCache[0];
    }
    return null;
  }

  function updateSharePhotoWaVisibility() {
    if (!el.btnRecentShareWa) return;
    const total = recentItemsCache.length || ((lastPhoto && lastPhoto.blob) ? 1 : 0);
    const count = isRecentSelectMode ? selectedRecentCodes.size : total;
    el.btnRecentShareWa.hidden = isRecentSelectMode ? false : total === 0;
    el.btnRecentShareWa.disabled = count === 0;
    const span = el.btnRecentShareWa.querySelector("span");
    const label = count > 0 ? `Share WA (${count})` : "Share WA";
    if (span) span.textContent = label;
    else el.btnRecentShareWa.textContent = label;
  }

  function updateHudLastThumb(overrideBlob = null) {
    if (!el.hudLastThumbImg || !el.hudLastThumbIcon) return;
    const latest = overrideBlob ? { blob: overrideBlob } : getLatestSharePhotoItem();
    if (hudLastThumbUrl) {
      try { URL.revokeObjectURL(hudLastThumbUrl); } catch (_) {}
      hudLastThumbUrl = "";
    }
    if (latest && latest.blob) {
      hudLastThumbUrl = URL.createObjectURL(latest.blob);
      el.hudLastThumbImg.src = hudLastThumbUrl;
      el.hudLastThumbImg.hidden = false;
      el.hudLastThumbIcon.hidden = true;
    } else {
      el.hudLastThumbImg.removeAttribute("src");
      el.hudLastThumbImg.hidden = true;
      el.hudLastThumbIcon.hidden = false;
    }
  }

  // ---------------- Kontrol Flash / Torch (Kamera Live Foto & Video) ----------------
  function getActiveStreamAndFacing() {
    if (currentTab === "video") {
      return { stream: mediaStream, facing: facingMode };
    }
    return { stream: photoMediaStream, facing: photoFacingMode };
  }

  function getLiveVideoTrackFromStream(stream) {
    if (!stream || typeof stream.getVideoTracks !== "function") return null;
    return stream.getVideoTracks().find((t) => t.readyState === "live") || null;
  }

  function updateTorchButtonsUI() {
    const isOn = Boolean(torchEnabled);
    if (el.btnToggleFlash) {
      el.btnToggleFlash.setAttribute("aria-pressed", String(isOn));
      el.btnToggleFlash.setAttribute("aria-label", isOn ? "Matikan Flash" : "Nyalakan Flash");
      el.btnToggleFlash.classList.toggle("is-torch-on", isOn);
    }
    if (el.btnVideoFlash) {
      el.btnVideoFlash.setAttribute("aria-pressed", String(isOn));
      el.btnVideoFlash.setAttribute("aria-label", isOn ? "Matikan Flash" : "Nyalakan Flash");
      el.btnVideoFlash.classList.toggle("is-torch-on", isOn);
      const labelSpan = el.btnVideoFlash.querySelector("span");
      if (labelSpan) labelSpan.textContent = isOn ? "Flash ON" : "Flash";
    }
  }

  function syncTorchAvailabilityForTrack(track, facing) {
    torchEnabled = false;
    const isFront = facing === "user";
    let explicitlyUnsupported = isFront;
    if (!isFront && track && typeof track.getCapabilities === "function") {
      try {
        const caps = track.getCapabilities();
        if (caps && "torch" in caps && !caps.torch) {
          explicitlyUnsupported = true;
        }
      } catch (_) {}
    }
    [el.btnToggleFlash, el.btnVideoFlash].forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle("is-torch-unsupported", explicitlyUnsupported);
      btn.title = isFront
        ? "Flash tidak tersedia di kamera depan"
        : (explicitlyUnsupported ? "Perangkat tidak mendukung flash/torch" : "Flash / Torch Kamera");
    });
    updateTorchButtonsUI();
  }

  function turnOffTorchOnStream(stream) {
    if (torchEnabled) {
      const track = getLiveVideoTrackFromStream(stream);
      if (track && typeof track.applyConstraints === "function") {
        try {
          const p = track.applyConstraints({ advanced: [{ torch: false }] });
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch (_) {}
      }
    }
    torchEnabled = false;
    updateTorchButtonsUI();
  }

  async function toggleTorch() {
    const { stream, facing } = getActiveStreamAndFacing();
    const track = getLiveVideoTrackFromStream(stream);
    if (!track) {
      toast("Aktifkan kamera dulu untuk menyalakan flash.", 1800);
      return;
    }
    if (facing === "user") {
      toast("Flash tidak tersedia di kamera depan.", 1800);
      return;
    }
    if (typeof track.getCapabilities === "function") {
      try {
        const caps = track.getCapabilities();
        if (caps && "torch" in caps && !caps.torch) {
          toast("Perangkat tidak mendukung flash/torch pada kamera ini.", 2200);
          return;
        }
      } catch (_) {}
    }
    const next = !torchEnabled;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      torchEnabled = next;
      updateTorchButtonsUI();
      toast(torchEnabled ? "Flash menyala" : "Flash mati", 1100);
    } catch (_) {
      torchEnabled = false;
      updateTorchButtonsUI();
      toast("Flash/torch tidak didukung browser atau perangkat ini.", 2400);
    }
  }

  function schedulePhotoLoop() {
    if (!photoHiddenVideoEl || !photoMediaStream || photoLoopPaused) return;
    if (photoRafId) cancelAnimationFrame(photoRafId);
    photoRafId = requestAnimationFrame(drawPhotoLoopStep);
  }

  function drawPhotoLoopStep() {
    photoRafId = null;
    if (!photoHiddenVideoEl || !photoMediaStream || photoLoopPaused) return;
    if (photoHiddenVideoEl.readyState < 2 || !photoHiddenVideoEl.videoWidth || !photoHiddenVideoEl.videoHeight) {
      photoRafId = requestAnimationFrame(drawPhotoLoopStep);
      return;
    }
    const vw = photoHiddenVideoEl.videoWidth;
    const vh = photoHiddenVideoEl.videoHeight;
    const vp = el.photoStageViewport;
    const viewW = vp ? vp.clientWidth : el.photoLiveCanvas.clientWidth;
    const viewH = vp ? vp.clientHeight : el.photoLiveCanvas.clientHeight;
    const crop = computePhotoCrop(vw, vh, viewW, viewH, photoAspectMode, photoOrientMode);

    const previewRatio = Math.min(1, LIVE_PREVIEW_MAX_EDGE / Math.max(crop.sw, crop.sh));
    const pw = Math.max(1, Math.round(crop.sw * previewRatio));
    const ph = Math.max(1, Math.round(crop.sh * previewRatio));
    lastPhotoCanvasW = pw;
    lastPhotoCanvasH = ph;
    syncPhotoOrientButtonUI(
      photoOrientMode === "landscape" ? true : (photoOrientMode === "portrait" ? false : pw > ph)
    );
    if (el.photoLiveCanvas.width !== pw || el.photoLiveCanvas.height !== ph) {
      el.photoLiveCanvas.width = pw;
      el.photoLiveCanvas.height = ph;
    }

    const ctx = el.photoLiveCanvas.getContext("2d");
    ctx.save();
    if (photoFacingMode === "user") {
      ctx.translate(pw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(photoHiddenVideoEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, pw, ph);
    ctx.restore();

    if (!cachedLiveMeta) refreshLiveMetaCache();
    const lm = cachedLiveMeta;
    const s = lm.settings;

    window.WDHWatermark.draw(ctx, pw, ph, {
      template: LOCKED_TEMPLATE,
      panelAlpha: 0,
      cardScale: s.cardScale,
      headerTitle: s.headerTitle,
      area: lm.areaVal,
      note: lm.noteVal,
      areaText: lm.areaText,
      personName: lm.personName,
      userName: lm.userName,
      address: s.customAddress,
      coords: s.customCoords,
      showAddress: s.showAddress,
      showCoords: s.showCoords,
      verifyCode: photoLivePreviewCode,
      now: new Date(),
      includeSeconds: false,
      isSynced: false,
      isLivePreview: true
    });
    photoRafId = requestAnimationFrame(drawPhotoLoopStep);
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
        localStorage.setItem(AREA_DEFAULT_MIGRATION_KEY, "1");
      } catch (_) {}
    } else {
      let savedAreaRaw = null;
      let migrated = false;
      try {
        savedAreaRaw = localStorage.getItem(window.WDHWatermark.KEYS.customArea);
        migrated = localStorage.getItem(AREA_DEFAULT_MIGRATION_KEY) === "1";
      } catch (_) {}
      const savedArea = (savedAreaRaw || "").trim();
      if (savedAreaRaw === null || (!migrated && !savedArea)) {
        setAreaValue(DEFAULT_AREA);
        try {
          localStorage.setItem(window.WDHWatermark.KEYS.customArea, DEFAULT_AREA);
          localStorage.setItem(AREA_DEFAULT_MIGRATION_KEY, "1");
        } catch (_) {}
      } else {
        setAreaValue(savedArea);
      }
    }

    const noteParam = params.get("note");
    if (noteParam !== null) {
      setNoteValue(noteParam);
      try { localStorage.setItem(NOTE_STORAGE_KEY, noteParam.trim()); } catch (_) {}
    } else {
      setNoteValue(localStorage.getItem(NOTE_STORAGE_KEY) || "");
    }

    const from = params.get("from");
    if (from === "main" || from === "index" || from === "lapor") {
      el.btnBackMain.hidden = false;
      el.btnBackMain.href = from === "lapor" ? "../monitoring-cs-inkes/lapor.html" : "../monitoring-cs-inkes/";
    }
    populateHudSelectOptions();
    syncHudMetaFromMain();

    const mode = params.get("mode");
    if (mode === "video") switchTab("video");
  }

  // ---------------- Tab / Mode Switch (kiri–kanan tombol Aktifkan Kamera) ----------------
  function switchTab(tab) {
    currentTab = (tab === "video") ? "video" : "photo";
    document.querySelectorAll(".mode-tab, .mode-switch-btn").forEach((btn) => {
      const active = btn.dataset.tab === currentTab;
      btn.classList.toggle("is-active", active);
      if (btn.classList.contains("mode-switch-btn")) {
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      } else {
        btn.setAttribute("aria-selected", active ? "true" : "false");
      }
    });
    if (el.viewPhoto) el.viewPhoto.hidden = currentTab !== "photo";
    if (el.viewVideo) el.viewVideo.hidden = currentTab !== "video";
    if (el.viewHistory) el.viewHistory.hidden = true;
    if (el.inputMetaSection) el.inputMetaSection.hidden = false;

    if (currentTab !== "photo") {
      stopPhotoCameraStream(false);
    }
    if (currentTab !== "video" && !isRecording && mediaStream) {
      stopCameraStream();
    }
    syncVideoFullscreenUI();
  }

  // ---------------- Overlay Guard & Sinkronisasi Setelah Overlay Tertutup ----------------
  function triggerShutterFlash() {
    if (!el.photoShutterFlash) return;
    el.photoShutterFlash.hidden = false;
    el.photoShutterFlash.classList.remove("is-flashing");
    void el.photoShutterFlash.offsetWidth;
    el.photoShutterFlash.classList.add("is-flashing");
    setTimeout(() => {
      if (el.photoShutterFlash) {
        el.photoShutterFlash.classList.remove("is-flashing");
        el.photoShutterFlash.hidden = true;
      }
    }, 220);
  }

  function showPhotoResultOverlay(blob, code, savedToDb) {
    clearTimeout(photoOverlayAutoTimer);
    clearTimeout(photoOverlayHintTimer);
    if (photoOverlayUrl) {
      try { URL.revokeObjectURL(photoOverlayUrl); } catch (_) {}
      photoOverlayUrl = "";
    }
    photoOverlayUrl = URL.createObjectURL(blob);
    el.photoOverlayImg.src = photoOverlayUrl;
    el.photoOverlayCode.textContent = code || "WDH-";
    el.photoOverlayFill.classList.remove("is-running");
    void el.photoOverlayFill.offsetWidth;
    el.photoOverlayFill.classList.add("is-running");

    photoOverlayOpenedAtMs = Date.now();
    el.photoResultOverlay.hidden = false;
    el.photoOverlayHint.textContent = "Otomatis lanjut…";
    photoOverlayAutoTimer = setTimeout(() => {
      dismissPhotoOverlay(true);
    }, OVERLAY_GUARD_MS);
  }

  function runDeferredSyncAfterOverlay() {
    const shaPromise = pendingSyncAfterOverlay;
    const code = pendingSyncCode;
    pendingSyncAfterOverlay = null;
    pendingSyncCode = "";
    if (!navigator.onLine) return;

    (async () => {
      if (shaPromise) {
        try {
          await Promise.race([
            shaPromise,
            new Promise((resolve) => setTimeout(resolve, 2000))
          ]);
        } catch (_) {}
      }
      await window.WDHSync.syncPending();
      await refreshStatusAndHistory();
      if (code) {
        try {
          const all = await window.WDHOfflineDB.getAllRecords();
          const updated = all.find((r) => r.code === code);
          if (updated && updated.syncStatus === "synced") {
            if (lastPhoto && lastPhoto.code === code) lastPhoto.record = updated;
          } else if (updated && updated.syncStatus === "needs_auth") {
            console.warn("Kode menunggu izin Firestore / Login Google:", code);
          }
        } catch (_) {}
      }
    })();
  }

  function dismissPhotoOverlay(force = false) {
    if (el.photoResultOverlay.hidden) return false;
    if (!force && (Date.now() - photoOverlayOpenedAtMs) < OVERLAY_DISMISS_AFTER_MS) {
      return false;
    }
    clearTimeout(photoOverlayAutoTimer);
    clearTimeout(photoOverlayHintTimer);
    photoOverlayAutoTimer = null;
    photoOverlayHintTimer = null;
    el.photoResultOverlay.hidden = true;
    el.photoOverlayImg.removeAttribute("src");
    el.photoOverlayFill.classList.remove("is-running");
    if (photoOverlayUrl) {
      try { URL.revokeObjectURL(photoOverlayUrl); } catch (_) {}
      photoOverlayUrl = "";
    }
    isCapturingPhoto = false;
    photoLoopPaused = false;
    if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = false;
    el.btnTakePhoto.disabled = false;
    if (photoHiddenVideoEl && photoMediaStream) {
      schedulePhotoLoop();
    }
    runDeferredSyncAfterOverlay();
    return true;
  }

  // ---------------- Simpan & Proses Hasil Foto ----------------
  async function finalizeCapturedPhoto(canvas, now, code, fromLiveCamera) {
    const settings = window.WDHWatermark.getSettings();
    const areaVal = getAreaValue();
    const noteVal = getNoteValue();
    const customPerson = getPersonInputValue();
    const user = window.WDHSync.getUser();
    const wib = window.WDHWatermark.getWibParts(now);
    const activePersonName = customPerson || (user ? (user.displayName || user.email || "") : "") || "Petugas";

    try {
      localStorage.setItem(window.WDHWatermark.KEYS.customArea, areaVal);
      if (customPerson) localStorage.setItem(PERSON_STORAGE_KEY, customPerson);
      localStorage.setItem(NOTE_STORAGE_KEY, noteVal);
    } catch (_) {}

    const outW = canvas.width;
    const outH = canvas.height;
    const ctx = canvas.getContext("2d");

    window.WDHWatermark.draw(ctx, outW, outH, {
      template: LOCKED_TEMPLATE,
      panelAlpha: 0,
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
      isSynced: false,
      isLivePreview: false,
      freshLuma: true
    });

    if (!fromLiveCamera) {
      el.photoPlaceholder.hidden = true;
      el.photoLiveCanvas.hidden = true;
      el.photoPreviewCanvas.hidden = false;
    }

    const blob = await canvasToJpegBlob(canvas, JPEG_CAPTURE_QUALITY);
    if (!blob) {
      toast("Gagal membuat file gambar JPEG.");
      isCapturingPhoto = false;
      photoLoopPaused = false;
      if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = false;
      el.btnTakePhoto.disabled = false;
      if (photoHiddenVideoEl && photoMediaStream) schedulePhotoLoop();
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
      template: LOCKED_TEMPLATE,
      coords: settings.showCoords ? settings.customCoords : "",
      address: settings.showAddress ? settings.customAddress : "",
      capturedAtMs: now.getTime(),
      capturedWib: wib.waktuPhoto,
      wasOffline: !navigator.onLine,
      syncStatus: "pending_sync"
    };

    lastPhoto = { blob, fileName, code, record: localRecordFallback };
    if (!fromLiveCamera) {
      previewDrawSeq++;
      activePreviewItem = {
        code,
        blob,
        fileName,
        mimeType: "image/jpeg",
        area: areaVal,
        note: noteVal,
        capturedWib: wib.waktuPhoto
      };
    }
    updateSharePhotoWaVisibility();
    updateHudLastThumb(blob);

    if (!fromLiveCamera) {
      triggerShutterFlash();
      if (navigator.vibrate) {
        try { navigator.vibrate(20); } catch (_) {}
      }
    }
    showPhotoResultOverlay(blob, code, null);

    if (fromLiveCamera) {
      photoLivePreviewCode = window.WDHWatermark.generateVerifyCode(new Date());
    }

    const photoEntry = {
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
      capturedWib: wib.waktuPhoto
    };

    const dbAndShaJob = (async () => {
      const [queueRes, photoRes] = await Promise.allSettled([
        window.WDHOfflineDB.saveRecord(localRecordFallback),
        typeof window.WDHOfflineDB.saveRecentPhoto === "function"
          ? window.WDHOfflineDB.saveRecentPhoto(photoEntry)
          : Promise.reject(new Error("saveRecentPhoto unavailable"))
      ]);

      let savedQueueDb = false;
      if (queueRes.status === "fulfilled") {
        savedQueueDb = true;
        if (lastPhoto && lastPhoto.code === code) lastPhoto.record = queueRes.value;
      } else {
        console.warn("Gagal simpan antrean IndexedDB:", queueRes.reason);
      }

      let savedPhotoDb = false;
      if (photoRes.status === "fulfilled") {
        savedPhotoDb = true;
      } else {
        console.warn("Gagal simpan Foto Terbaru IndexedDB (pakai fallback memori):", photoRes.reason);
        addMemoryFallbackPhoto(photoEntry);
      }

      if (!el.photoResultOverlay.hidden && el.photoOverlayCode.textContent === code) {
        el.photoOverlayHint.textContent = (savedQueueDb && savedPhotoDb)
          ? "Tersimpan lokal"
          : "Tersimpan sementara (memori)";
      }

      refreshRecentPhotos().catch(() => {});
      refreshStatusAndHistory().catch(() => {});

      if (!savedQueueDb || !savedPhotoDb) {
        toast("IndexedDB terbatas — foto tetap aman di memori sesi ini.", 3200);
      }

      try {
        const hash = await window.WDHSync.computeSha256(blob);
        if (hash && savedQueueDb) {
          await window.WDHOfflineDB.updateRecord(code, { sha256: hash });
          if (lastPhoto && lastPhoto.code === code && lastPhoto.record) {
            lastPhoto.record.sha256 = hash;
          }
        }
      } catch (_) {}
    })();

    pendingSyncAfterOverlay = dbAndShaJob;
    pendingSyncCode = code;
  }

  // ---------------- Mode FOTO: Helper Kamera Live WebRTC ----------------
  async function startPhotoCameraStream(silentOnFail = false, keepFullscreen = false) {
    stopCameraStream();
    stopPhotoCameraStream(false, keepFullscreen);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (keepFullscreen) setPhotoCamFullscreen(false);
      if (!silentOnFail) toast("Kamera live tidak didukung — gunakan tombol Kamera HP.");
      return false;
    }
    try {
      photoMediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: photoFacingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });
    } catch (_) {
      try {
        photoMediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: photoFacingMode } },
          audio: false
        });
      } catch (err) {
        if (keepFullscreen) setPhotoCamFullscreen(false);
        if (!silentOnFail) toast("Kamera live ditolak (" + (err.message || err) + ") — gunakan Kamera HP.");
        return false;
      }
    }

    await window.WDHWatermark.ensureCustomTopLogoLoaded();
    window.WDHWatermark.ensureBrandAssets();

    photoHiddenVideoEl = document.createElement("video");
    photoHiddenVideoEl.muted = true;
    photoHiddenVideoEl.playsInline = true;
    photoHiddenVideoEl.srcObject = photoMediaStream;
    try {
      await photoHiddenVideoEl.play();
    } catch (err) {
      stopPhotoCameraStream(false, false);
      if (!silentOnFail) toast("Gagal menyalakan pratinjau kamera live.");
      return false;
    }

    photoLivePreviewCode = window.WDHWatermark.generateVerifyCode(new Date());
    photoLoopPaused = false;
    el.photoPlaceholder.hidden = true;
    el.photoPreviewCanvas.hidden = true;
    el.photoLiveCanvas.hidden = false;
    if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = false;
    syncTorchAvailabilityForTrack(getLiveVideoTrackFromStream(photoMediaStream), photoFacingMode);
    setPhotoCamFullscreen(true);
    schedulePhotoLoop();
    return true;
  }

  function stopPhotoCameraStream(clearResumeFlag = true, keepFullscreen = false) {
    if (clearResumeFlag) resumePhotoCamOnVisible = false;
    photoLoopPaused = false;
    if (photoRafId) {
      cancelAnimationFrame(photoRafId);
      photoRafId = null;
    }
    if (photoMediaStream) {
      turnOffTorchOnStream(photoMediaStream);
      photoMediaStream.getTracks().forEach((t) => t.stop());
      photoMediaStream = null;
    } else if (torchEnabled && currentTab !== "video") {
      torchEnabled = false;
      updateTorchButtonsUI();
    }
    if (photoHiddenVideoEl) {
      photoHiddenVideoEl.srcObject = null;
      photoHiddenVideoEl = null;
    }
    if (!keepFullscreen) {
      photoOrientMode = "auto";
      lastPhotoOrientBtnState = "";
      lastPhotoCanvasW = 0;
      lastPhotoCanvasH = 0;
      exitPhotoFullscreenAndUnlock(false);
      setPhotoCamFullscreen(false);
      el.photoLiveCanvas.hidden = true;
      if (el.photoPreviewCanvas.hidden) {
        el.photoPlaceholder.hidden = false;
      }
    }
  }

  function syncPhotoOrientButtonUI(isLandscapeActive) {
    if (!el.btnPhotoOrient) return;
    const key = isLandscapeActive ? "land" : "port";
    if (key === lastPhotoOrientBtnState) return;
    lastPhotoOrientBtnState = key;
    el.btnPhotoOrient.setAttribute("aria-pressed", isLandscapeActive ? "true" : "false");
    el.btnPhotoOrient.setAttribute(
      "aria-label",
      isLandscapeActive ? "Kembali ke mode Potret" : "Ubah foto ke mode Landscape"
    );
    el.btnPhotoOrient.title = isLandscapeActive ? "Kembali ke mode Potret" : "Ubah ke mode Landscape";
    const span = el.btnPhotoOrient.querySelector("span");
    if (span) span.textContent = isLandscapeActive ? "Potret" : "Landscape";
  }

  function exitPhotoFullscreenAndUnlock(forcePortraitLock = false) {
    clearTimeout(photoOrientUnlockTimer);
    const unlockOrient = () => {
      try {
        if (window.screen && window.screen.orientation && typeof window.screen.orientation.unlock === "function") {
          window.screen.orientation.unlock();
        }
      } catch (_) {}
    };
    const finishExitFs = () => {
      if (document.fullscreenElement && (photoEnteredFullscreen || forcePortraitLock)) {
        isProgrammaticFsExit = true;
        photoEnteredFullscreen = false;
        clearTimeout(fsExitSafetyTimer);
        fsExitSafetyTimer = setTimeout(() => { isProgrammaticFsExit = false; }, 700);
        const p = document.exitFullscreen ? document.exitFullscreen() : null;
        if (p && typeof p.then === "function") {
          withTimeout(p, 800).catch(() => {}).finally(() => {
            clearTimeout(fsExitSafetyTimer);
            isProgrammaticFsExit = false;
          });
        } else {
          clearTimeout(fsExitSafetyTimer);
          isProgrammaticFsExit = false;
        }
      } else {
        photoEnteredFullscreen = false;
      }
    };

    if (forcePortraitLock && window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
      withTimeout(window.screen.orientation.lock("portrait"), 650)
        .catch(() => {})
        .finally(() => {
          finishExitFs();
          photoOrientUnlockTimer = setTimeout(unlockOrient, 450);
        });
    } else {
      unlockOrient();
      finishExitFs();
    }
  }

  async function setPhotoOrientationMode(nextMode, silent = false) {
    if (!photoMediaStream || isCapturingPhoto) return;
    const seq = ++photoOrientSwitchSeq;
    clearTimeout(photoOrientUnlockTimer);

    if (nextMode === "landscape") {
      photoOrientMode = "landscape";
      lastPhotoOrientBtnState = "";
      syncPhotoOrientButtonUI(true);

      let locked = false;
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl && typeof rootEl.requestFullscreen === "function") {
        try {
          await withTimeout(rootEl.requestFullscreen({ navigationUI: "hide" }), 800);
          photoEnteredFullscreen = true;
        } catch (_) {
          if (seq !== photoOrientSwitchSeq) return;
          try {
            await withTimeout(rootEl.requestFullscreen(), 700);
            photoEnteredFullscreen = true;
          } catch (_) {
            photoEnteredFullscreen = false;
          }
        }
      }
      if (seq !== photoOrientSwitchSeq) return;
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
        try {
          await withTimeout(window.screen.orientation.lock("landscape"), 800);
          locked = true;
        } catch (_) {
          locked = false;
        }
      }
      if (seq !== photoOrientSwitchSeq) return;
      if (!silent) {
        toast(locked ? "Mode Landscape layar penuh aktif." : "Mode Landscape aktif (rasio 16:9).", 2000);
      }
    } else {
      photoOrientMode = "portrait";
      lastPhotoOrientBtnState = "";
      syncPhotoOrientButtonUI(false);
      exitPhotoFullscreenAndUnlock(true);
      if (!silent) toast("Mode Potret layar penuh aktif.", 1800);
    }
  }

  async function captureLivePhoto() {
    if (!photoHiddenVideoEl || !photoMediaStream) return;
    if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;
    isCapturingPhoto = true;
    photoLoopPaused = true;
    if (photoRafId) {
      cancelAnimationFrame(photoRafId);
      photoRafId = null;
    }
    if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = true;
    el.btnTakePhoto.disabled = true;

    triggerShutterFlash();
    if (navigator.vibrate) {
      try { navigator.vibrate(20); } catch (_) {}
    }

    try {
      const vw = photoHiddenVideoEl.videoWidth || el.photoLiveCanvas.width || 1280;
      const vh = photoHiddenVideoEl.videoHeight || el.photoLiveCanvas.height || 720;
      const vp = el.photoStageViewport;
      const viewW = vp ? vp.clientWidth : el.photoLiveCanvas.clientWidth;
      const viewH = vp ? vp.clientHeight : el.photoLiveCanvas.clientHeight;
      const crop = computePhotoCrop(vw, vh, viewW, viewH, photoAspectMode, photoOrientMode);

      const ratio = Math.min(1, CAPTURE_MAX_EDGE / Math.max(crop.sw, crop.sh));
      const outW = Math.max(1, Math.round(crop.sw * ratio));
      const outH = Math.max(1, Math.round(crop.sh * ratio));

      if (!photoSnapCanvas) photoSnapCanvas = document.createElement("canvas");
      if (photoSnapCanvas.width !== outW || photoSnapCanvas.height !== outH) {
        photoSnapCanvas.width = outW;
        photoSnapCanvas.height = outH;
      }
      const sctx = photoSnapCanvas.getContext("2d");
      sctx.save();
      if (photoFacingMode === "user") {
        sctx.translate(outW, 0);
        sctx.scale(-1, 1);
      }
      sctx.drawImage(photoHiddenVideoEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
      sctx.restore();

      const now = new Date();
      const code = window.WDHWatermark.generateVerifyCode(now);
      await finalizeCapturedPhoto(photoSnapCanvas, now, code, true);
    } catch (err) {
      isCapturingPhoto = false;
      photoLoopPaused = false;
      if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = false;
      el.btnTakePhoto.disabled = false;
      if (photoHiddenVideoEl && photoMediaStream) schedulePhotoLoop();
      toast("Gagal menjepret foto: " + (err.message || err));
    }
  }

  // ---------------- Mode FOTO Utama: Kamera Bawaan HP ----------------
  async function loadPhotoFile(file) {
    if (!file || isCapturingPhoto) return;
    if (photoMediaStream) stopPhotoCameraStream(true, false);
    isCapturingPhoto = true;
    el.btnTakePhoto.disabled = true;
    if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = true;

    try {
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

      const maxEdge = 2560;
      const ratio = Math.min(1, maxEdge / Math.max(srcW, srcH));
      const outW = Math.max(1, Math.round(srcW * ratio));
      const outH = Math.max(1, Math.round(srcH * ratio));

      const canvas = el.photoPreviewCanvas;
      canvas.width = outW;
      canvas.height = outH;
      canvas.getContext("2d").drawImage(srcObj, 0, 0, outW, outH);
      cleanup();

      const now = new Date();
      const code = window.WDHWatermark.generateVerifyCode(now);
      await finalizeCapturedPhoto(canvas, now, code, false);
    } catch (err) {
      isCapturingPhoto = false;
      el.btnTakePhoto.disabled = false;
      if (el.btnSnapPhoto) el.btnSnapPhoto.disabled = false;
      toast("Gagal memproses foto: " + (err.message || err));
    }
  }

  // ---------------- Switch Cepat HUD Foto -> Mode Rekam Video ----------------
  async function switchPhotoCamToVideoMode() {
    if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;
    const hadPhotoCam = Boolean(photoMediaStream);
    facingMode = photoFacingMode;
    if (el.btnHudSwitchVideo) el.btnHudSwitchVideo.disabled = true;
    if (el.btnSwitchPhotoFacing) el.btnSwitchPhotoFacing.disabled = true;
    try {
      toast("Beralih ke Mode Rekam Video…", 1300);
      switchTab("video");
      if (hadPhotoCam) {
        await new Promise((resolve) => setTimeout(resolve, 140));
      }
      if (currentTab === "video") {
        await startCameraStream();
      }
    } finally {
      if (el.btnHudSwitchVideo) el.btnHudSwitchVideo.disabled = false;
      if (el.btnSwitchPhotoFacing) el.btnSwitchPhotoFacing.disabled = false;
    }
  }

  // ---------------- Mode VIDEO (Fullscreen Potret & Landscape V2 r10) ----------------
  function computeExactCoverCrop(srcW, srcH, dstW, dstH) {
    if (!srcW || !srcH || !dstW || !dstH) {
      return { sx: 0, sy: 0, sw: srcW, sh: srcH };
    }
    const srcRatio = srcW / srcH;
    const dstRatio = dstW / dstH;
    if (Math.abs(srcRatio - dstRatio) < 0.01) {
      return { sx: 0, sy: 0, sw: srcW, sh: srcH };
    }
    if (srcRatio > dstRatio) {
      const sw = Math.max(1, Math.round(srcH * dstRatio));
      const sx = Math.max(0, Math.round((srcW - sw) / 2));
      return { sx, sy: 0, sw, sh: srcH };
    }
    const sh = Math.max(1, Math.round(srcW / dstRatio));
    const sy = Math.max(0, Math.round((srcH - sh) / 2));
    return { sx: 0, sy, sw: srcW, sh };
  }

  function computeVideoTargetSize(vw, vh) {
    if (videoOrientMode === "landscape") {
      return { outW: 1280, outH: 720 };
    }
    if (videoOrientMode === "portrait") {
      return vw > vh ? { outW: 720, outH: 1280 } : { outW: vw, outH: vh };
    }
    // Mode auto: bila layar HP potret namun sensor mengirim landscape, center-crop 720x1280 agar fullscreen penuh
    if (window.innerHeight > window.innerWidth && vw > vh) {
      return { outW: 720, outH: 1280 };
    }
    return { outW: vw, outH: vh };
  }

  function syncVideoOrientButtonUI(isLandscapeActive) {
    if (!el.btnVideoOrient) return;
    const key = isLandscapeActive ? "land" : "port";
    if (key === lastOrientBtnState) return;
    lastOrientBtnState = key;
    el.btnVideoOrient.setAttribute("aria-pressed", isLandscapeActive ? "true" : "false");
    el.btnVideoOrient.setAttribute(
      "aria-label",
      isLandscapeActive ? "Kembali ke mode Potret" : "Ubah video ke mode Landscape"
    );
    el.btnVideoOrient.title = isLandscapeActive ? "Kembali ke mode Potret" : "Ubah ke mode Landscape";
    const span = el.btnVideoOrient.querySelector("span");
    if (span) span.textContent = isLandscapeActive ? "Potret" : "Landscape";
  }

  function syncVideoFullscreenUI() {
    const active = Boolean(currentTab === "video" && mediaStream);
    const isLand = Boolean(active && videoOrientMode === "landscape");
    document.body.classList.toggle("is-video-cam-fs", active);
    document.body.classList.toggle("is-video-landscape-fs", isLand);
    if (el.videoStageCard) el.videoStageCard.classList.toggle("is-video-fullscreen", active);
    if (el.videoActionRow) el.videoActionRow.classList.toggle("is-video-fs-dock", active);
  }

  function withTimeout(promise, ms) {
    if (!promise || typeof promise.then !== "function") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), ms);
      promise.then(
        (v) => { clearTimeout(t); resolve(v); },
        (e) => { clearTimeout(t); reject(e); }
      );
    });
  }

  function setVideoOrientLockedUI(locked) {
    if (!el.btnVideoOrient) return;
    el.btnVideoOrient.disabled = false;
    el.btnVideoOrient.setAttribute("aria-disabled", locked ? "true" : "false");
    el.btnVideoOrient.classList.toggle("is-locked", Boolean(locked));
  }

  function exitVideoFullscreenAndUnlock(forcePortraitLock = false) {
    clearTimeout(orientUnlockTimer);
    syncVideoFullscreenUI();

    const unlockOrient = () => {
      try {
        if (window.screen && window.screen.orientation && typeof window.screen.orientation.unlock === "function") {
          window.screen.orientation.unlock();
        }
      } catch (_) {}
    };

    const finishExitFs = () => {
      if (document.fullscreenElement && (videoEnteredFullscreen || forcePortraitLock)) {
        isProgrammaticFsExit = true;
        videoEnteredFullscreen = false;
        clearTimeout(fsExitSafetyTimer);
        fsExitSafetyTimer = setTimeout(() => { isProgrammaticFsExit = false; }, 700);
        const p = document.exitFullscreen ? document.exitFullscreen() : null;
        if (p && typeof p.then === "function") {
          withTimeout(p, 800)
            .catch(() => {})
            .finally(() => {
              clearTimeout(fsExitSafetyTimer);
              isProgrammaticFsExit = false;
            });
        } else {
          clearTimeout(fsExitSafetyTimer);
          isProgrammaticFsExit = false;
        }
      } else {
        videoEnteredFullscreen = false;
      }
    };

    if (forcePortraitLock && window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
      withTimeout(window.screen.orientation.lock("portrait"), 650)
        .catch(() => {})
        .finally(() => {
          finishExitFs();
          orientUnlockTimer = setTimeout(unlockOrient, 450);
        });
    } else {
      unlockOrient();
      finishExitFs();
    }
  }

  async function setVideoOrientationMode(nextMode, silent = false) {
    if (isRecording) {
      if (!silent) toast("Hentikan rekaman dulu sebelum mengubah orientasi.", 2400);
      return;
    }
    if (!mediaStream) return;
    const seq = ++orientSwitchSeq;
    clearTimeout(orientUnlockTimer);

    if (nextMode === "landscape") {
      videoOrientMode = "landscape";
      lastOrientBtnState = "";
      syncVideoOrientButtonUI(true);
      syncVideoFullscreenUI();

      let locked = false;
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl && typeof rootEl.requestFullscreen === "function") {
        try {
          await withTimeout(rootEl.requestFullscreen({ navigationUI: "hide" }), 800);
          videoEnteredFullscreen = true;
        } catch (_) {
          if (seq !== orientSwitchSeq) return;
          try {
            await withTimeout(rootEl.requestFullscreen(), 700);
            videoEnteredFullscreen = true;
          } catch (_) {
            videoEnteredFullscreen = false;
          }
        }
      }
      if (seq !== orientSwitchSeq) return;
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
        try {
          await withTimeout(window.screen.orientation.lock("landscape"), 800);
          locked = true;
        } catch (_) {
          locked = false;
        }
      }
      if (seq !== orientSwitchSeq) return;
      if (!silent) {
        toast(
          locked
            ? "Mode Landscape layar penuh aktif (1280×720)."
            : "Mode Landscape aktif (kanvas 1280×720).",
          2200
        );
      }
    } else {
      videoOrientMode = "portrait";
      lastOrientBtnState = "";
      syncVideoOrientButtonUI(false);
      exitVideoFullscreenAndUnlock(true);
      if (!silent) {
        toast("Mode Potret layar penuh aktif.", 1800);
      }
    }
  }

  async function startCameraStream(preserveOrient = false) {
    stopPhotoCameraStream(false);
    stopCameraStream(preserveOrient);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (preserveOrient) {
        videoOrientMode = "auto";
        exitVideoFullscreenAndUnlock();
      }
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
        if (preserveOrient) {
          videoOrientMode = "auto";
          exitVideoFullscreenAndUnlock();
          el.btnStartCam.hidden = false;
          if (el.btnVideoOrient) el.btnVideoOrient.hidden = true;
          if (!lastVideo) {
            el.videoLiveCanvas.hidden = true;
            el.videoPlaceholder.hidden = false;
          }
        }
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
    if (el.btnVideoFlash) el.btnVideoFlash.hidden = false;
    el.btnSwitchFacing.hidden = false;
    if (el.btnVideoOrient) {
      el.btnVideoOrient.hidden = false;
      setVideoOrientLockedUI(false);
    }
    el.btnStopCam.hidden = false;
    syncVideoFullscreenUI();
    lastOrientBtnState = "";
    if (videoOrientMode === "landscape") syncVideoOrientButtonUI(true);
    else if (videoOrientMode === "portrait") syncVideoOrientButtonUI(false);
    syncTorchAvailabilityForTrack(getLiveVideoTrackFromStream(mediaStream), facingMode);
    currentVideoCode = window.WDHWatermark.generateVerifyCode(new Date());

    const drawLoop = () => {
      if (!hiddenVideoEl || !mediaStream) return;
      if (hiddenVideoEl.readyState < 2 || !hiddenVideoEl.videoWidth || !hiddenVideoEl.videoHeight) {
        rafId = requestAnimationFrame(drawLoop);
        return;
      }
      const vw = hiddenVideoEl.videoWidth;
      const vh = hiddenVideoEl.videoHeight;
      const { outW, outH } = computeVideoTargetSize(vw, vh);
      lastVideoCanvasW = outW;
      lastVideoCanvasH = outH;
      if (el.videoLiveCanvas.width !== outW || el.videoLiveCanvas.height !== outH) {
        el.videoLiveCanvas.width = outW;
        el.videoLiveCanvas.height = outH;
      }
      syncVideoOrientButtonUI(videoOrientMode === "landscape" ? true : (videoOrientMode === "portrait" ? false : outW > outH));
      const crop = computeExactCoverCrop(vw, vh, outW, outH);
      const ctx = el.videoLiveCanvas.getContext("2d");
      ctx.save();
      if (facingMode === "user") {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(hiddenVideoEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
      ctx.restore();

      const settings = window.WDHWatermark.getSettings();
      const areaVal = getAreaValue();
      const noteVal = getNoteValue();
      const customPerson = getPersonInputValue();
      const user = window.WDHSync.getUser();
      const activePersonName = customPerson || (user ? (user.displayName || user.email || "") : "") || "Petugas";
      window.WDHWatermark.draw(ctx, outW, outH, {
        template: LOCKED_TEMPLATE,
        panelAlpha: 0,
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

  function stopCameraStream(preserveOrient = false) {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    if (mediaStream) {
      turnOffTorchOnStream(mediaStream);
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    } else if (torchEnabled && currentTab === "video") {
      torchEnabled = false;
      updateTorchButtonsUI();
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
    if (el.btnVideoFlash) el.btnVideoFlash.hidden = true;
    el.btnSwitchFacing.hidden = true;
    if (el.btnVideoOrient) {
      setVideoOrientLockedUI(false);
      if (!preserveOrient) el.btnVideoOrient.hidden = true;
    }
    el.btnStopCam.hidden = true;
    el.btnStartCam.hidden = false;
    if (!preserveOrient) {
      videoOrientMode = "auto";
      lastOrientBtnState = "";
      lastVideoCanvasW = 0;
      lastVideoCanvasH = 0;
      exitVideoFullscreenAndUnlock();
    }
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
      setVideoOrientLockedUI(false);

      const rawMime = (mediaRecorder && mediaRecorder.mimeType) || mimeType || "video/webm";
      const ext = rawMime.includes("mp4") ? "mp4" : "webm";
      const cleanMime = normalizeShareMime(rawMime, ext === "mp4" ? "video.mp4" : "video.webm");
      const blob = new Blob(recordedChunks, { type: cleanMime });
      const settings = window.WDHWatermark.getSettings();
      const areaVal = getAreaValue();
      const noteVal = getNoteValue();
      const wib = window.WDHWatermark.getWibParts(recNow);
      const fileName = areaVal ? `${currentVideoCode}_${safeSlug(areaVal)}.${ext}` : `${currentVideoCode}.${ext}`;

      const fallbackRec = {
        code: currentVideoCode,
        mediaType: "video",
        mimeType: cleanMime,
        fileName,
        fileSize: blob.size,
        sha256: "",
        area: areaVal,
        note: noteVal,
        personName: getPersonInputValue() || ((window.WDHSync.getUser() && (window.WDHSync.getUser().displayName || window.WDHSync.getUser().email)) || "") || "Petugas",
        headerTitle: settings.headerTitle,
        template: LOCKED_TEMPLATE,
        coords: settings.showCoords ? settings.customCoords : "",
        address: settings.showAddress ? settings.customAddress : "",
        capturedAtMs: recNow.getTime(),
        capturedWib: wib.waktuVideo,
        wasOffline: !navigator.onLine,
        syncStatus: "pending_sync"
      };

      let rec = fallbackRec;
      try {
        rec = await window.WDHOfflineDB.saveRecord(fallbackRec);
      } catch (dbErr) {
        console.warn("Gagal simpan riwayat video:", dbErr);
      }

      if (lastVideo && lastVideo.url) URL.revokeObjectURL(lastVideo.url);
      const playbackUrl = URL.createObjectURL(blob);
      lastVideo = { blob, fileName, mimeType: cleanMime, code: currentVideoCode, url: playbackUrl, record: rec };

      stopCameraStream();
      el.videoLiveCanvas.hidden = true;
      el.videoPlaceholder.hidden = true;
      el.videoPlayback.src = playbackUrl;
      el.videoPlayback.hidden = false;
      el.videoVerifyCodeText.textContent = currentVideoCode;
      el.videoResultMeta.hidden = false;
      el.videoStatusLine.textContent = "Video siap dibagikan ke WhatsApp atau disimpan manual (Simpan Video).";

      (async () => {
        try {
          const hash = await window.WDHSync.computeSha256(blob);
          if (hash) await window.WDHOfflineDB.updateRecord(lastVideo.code, { sha256: hash });
        } catch (_) {}
        await refreshStatusAndHistory();
        if (navigator.onLine) {
          await window.WDHSync.syncPending();
          await refreshStatusAndHistory();
          try {
            const updatedVid = (await window.WDHOfflineDB.getAllRecords()).find((r) => r.code === lastVideo.code);
            if (updatedVid && updatedVid.syncStatus === "synced") {
              lastVideo.record = updatedVid;
              el.videoStatusLine.textContent = `Kode ${lastVideo.code} tercatat di server. Tekan Share WA atau Simpan Video.`;
            }
          } catch (_) {}
        }
      })();
    };

    mediaRecorder.start(500);
    isRecording = true;
    recStartMs = Date.now();
    el.recBadge.hidden = false;
    el.recTimer.textContent = "00:00";
    el.btnRecordToggle.textContent = "■ Hentikan Rekam";
    setVideoOrientLockedUI(true);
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
      const pName = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
      el.authLabel.textContent = `Akun: ${pName || user.displayName || user.email || "Aktif"}`;
      el.btnLoginGoogle.hidden = true;
      el.btnSignOut.hidden = false;
    } else if (cfgOk) {
      const shortId = typeof window.WDHSync.getGuestDeviceShort === "function" ? window.WDHSync.getGuestDeviceShort() : "LOKAL";
      el.authLabel.textContent = `Mode: Tamu (${shortId})`;
      el.btnLoginGoogle.hidden = !online;
      el.btnSignOut.hidden = true;
    } else {
      el.authLabel.textContent = "Mode: Lokal";
      el.btnLoginGoogle.hidden = true;
      el.btnSignOut.hidden = true;
    }

    let all = [];
    try {
      all = await window.WDHOfflineDB.getAllRecords();
    } catch (_) {
      all = [];
    }
    const pendingCount = all.filter((r) => r.syncStatus !== "synced").length;
    if (el.pendingLabel) el.pendingLabel.textContent = `Antrean: ${pendingCount}`;
    if (el.tabHistoryCount) el.tabHistoryCount.textContent = String(all.length);

    if (el.viewHistory && !el.viewHistory.hidden) {
      renderHistoryList(all);
    }
  }

  async function renderHistory() {
    let all = [];
    try {
      all = await window.WDHOfflineDB.getAllRecords();
    } catch (_) {}
    renderHistoryList(all);
  }

  function statusBadgeMeta(status) {
    if (status === "synced") return { cls: "is-synced", text: "Tercatat di Server" };
    if (status === "needs_auth") return { cls: "is-auth", text: "Perlu Izin / Login" };
    if (status === "failed") return { cls: "is-failed", text: "Gagal — Coba Lagi" };
    return { cls: "is-pending", text: "Menunggu Sinkron" };
  }

  function renderHistoryList(items) {
    if (!el.historyList || !el.historyEmpty) return;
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
      const metaParts = [item.mediaType === "video" ? "VIDEO" : "FOTO"];
      const aText = formatAreaDisplay(item.area || "", item.note || "");
      if (aText) metaParts.push(escapeHtml(aText));
      if (item.capturedWib) metaParts.push(escapeHtml(item.capturedWib));
      if (kb) metaParts.push(kb);
      if (item.authMode === "guest_local") metaParts.push("Tamu");

      row.innerHTML = `
        <div class="history-top">
          <span class="history-code">${escapeHtml(item.code)}</span>
          <span class="sync-badge ${badge.cls}">${badge.text}</span>
        </div>
        <div class="history-sub">${metaParts.join(" • ")}</div>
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
        try { await window.WDHOfflineDB.deleteRecord(item.code); } catch (_) {}
        await refreshStatusAndHistory();
        toast("Log lokal dihapus (file di perangkat tetap aman).");
      };

      actions.append(btnCopy, btnWa, btnDel);
      row.appendChild(actions);
      el.historyList.appendChild(row);
    }
  }

  // ---------------- Foto Terbaru Diambil & Lightbox ----------------
  function clearRecentObjectUrls(activeCodesSet = null) {
    if (activeCodesSet) {
      for (const [code, url] of recentUrlByCode.entries()) {
        if (!activeCodesSet.has(code)) {
          try { URL.revokeObjectURL(url); } catch (_) {}
          recentUrlByCode.delete(code);
          preloadedUrlSet.delete(url);
        }
      }
      recentObjectUrls = Array.from(recentUrlByCode.values());
      return;
    }
    for (const url of recentUrlByCode.values()) {
      try { URL.revokeObjectURL(url); } catch (_) {}
    }
    recentUrlByCode.clear();
    preloadedUrlSet.clear();
    recentObjectUrls = [];
  }

  function getOrCreatePhotoUrl(item) {
    if (!item || !item.blob) return { url: "", cached: false };
    if (item.code && recentUrlByCode.has(item.code)) {
      return { url: recentUrlByCode.get(item.code), cached: true };
    }
    const url = URL.createObjectURL(item.blob);
    if (item.code && recentItemsCache.some((it) => it && it.code === item.code)) {
      recentUrlByCode.set(item.code, url);
      recentObjectUrls = Array.from(recentUrlByCode.values());
      return { url, cached: true };
    }
    return { url, cached: false };
  }

  function preloadAdjacentPhotos(idx) {
    const len = recentItemsCache.length;
    if (len < 2 || idx < 0) return;
    const indices = [((idx - 1) % len + len) % len, (idx + 1) % len];
    for (const i of indices) {
      const it = recentItemsCache[i];
      if (!it || !it.blob) continue;
      const { url } = getOrCreatePhotoUrl(it);
      if (!url || preloadedUrlSet.has(url)) continue;
      preloadedUrlSet.add(url);
      const preImg = new Image();
      preImg.decoding = "async";
      preImg.src = url;
    }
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
    updateSharePhotoWaVisibility();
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
      `Hapus ${label} dari daftar Foto Terbaru?\n\nCatatan kode verifikasi di server tetap aman.`
    );
    if (!ok) return;

    const results = await Promise.allSettled(
      codes.map((code) => {
        removeMemoryFallbackPhoto(code);
        return window.WDHOfflineDB.deleteRecentPhoto(code);
      })
    );
    const deletedCodes = new Set();
    let failedCount = 0;
    results.forEach((res, idx) => {
      if (res.status === "fulfilled") deletedCodes.add(codes[idx]);
      else failedCount++;
    });

    if (lastPhoto && deletedCodes.has(lastPhoto.code)) {
      lastPhoto = null;
    }
    if (activePreviewItem && deletedCodes.has(activePreviewItem.code)) {
      activePreviewItem = null;
      previewDrawSeq++;
      el.photoPreviewCanvas.hidden = true;
      if (!photoMediaStream) el.photoPlaceholder.hidden = false;
    } else if (!lastPhoto && !activePreviewItem) {
      el.photoPreviewCanvas.hidden = true;
      if (!photoMediaStream) el.photoPlaceholder.hidden = false;
    }
    updateSharePhotoWaVisibility();

    exitRecentSelectMode();
    await refreshRecentPhotos();

    if (deletedCodes.size && !failedCount) {
      toast(`${deletedCodes.size} foto dihapus dari Foto Terbaru.`);
    } else if (deletedCodes.size && failedCount) {
      toast(`${deletedCodes.size} foto dihapus, ${failedCount} gagal dihapus.`, 3400);
    } else {
      toast("Gagal menghapus foto terpilih.", 3400);
    }
  }

  async function shareSelectedRecentPhotos() {
    let chosen = isRecentSelectMode
      ? recentItemsCache.filter((item) => item && item.blob && selectedRecentCodes.has(item.code))
      : recentItemsCache.filter((item) => item && item.blob);
    if (!isRecentSelectMode && !chosen.length && lastPhoto && lastPhoto.blob) {
      chosen = [lastPhoto];
    }
    if (!chosen.length) {
      toast(isRecentSelectMode ? "Pilih minimal 1 foto dulu." : "Belum ada foto untuk dibagikan.");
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
    let dbItems = [];
    if (window.WDHOfflineDB && typeof window.WDHOfflineDB.getRecentPhotos === "function") {
      try {
        dbItems = await window.WDHOfflineDB.getRecentPhotos(MAX_MEMORY_PHOTOS);
      } catch (_) {
        dbItems = [];
      }
    }

    const mergedMap = new Map();
    for (const it of [...dbItems, ...memoryFallbackPhotos]) {
      if (it && it.blob && it.code && !mergedMap.has(it.code)) {
        mergedMap.set(it.code, it);
      }
    }
    recentItemsCache = Array.from(mergedMap.values())
      .sort((a, b) => (b.capturedAtMs || 0) - (a.capturedAtMs || 0))
      .slice(0, MAX_MEMORY_PHOTOS);

    const activeCodes = new Set(recentItemsCache.map((it) => it.code));
    clearRecentObjectUrls(activeCodes);
    el.recentPhotosGrid.innerHTML = "";
    el.recentPhotosCount.textContent = String(recentItemsCache.length);
    el.recentPhotosEmpty.hidden = recentItemsCache.length > 0;
    updateSharePhotoWaVisibility();
    updateHudLastThumb();

    for (const item of recentItemsCache) {
      let objUrl = recentUrlByCode.get(item.code);
      if (!objUrl) {
        objUrl = URL.createObjectURL(item.blob);
        recentUrlByCode.set(item.code, objUrl);
      }
      recentObjectUrls = Array.from(recentUrlByCode.values());

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-thumb";
      btn.dataset.code = item.code;
      btn.setAttribute("aria-label", `Foto ${item.code}`);

      const img = document.createElement("img");
      img.src = objUrl;
      img.alt = `${item.area || "Foto"} ${item.code}`;
      img.loading = "eager";
      img.decoding = "async";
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
        if (isRecentSelectMode) toggleRecentSelection(item.code);
        else openLightbox(item);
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

  function resetLightboxTransform() {
    clearTimeout(lightboxSlideTimer);
    lightboxSlideTimer = null;
    el.lightboxImg.style.transition = "";
    el.lightboxImg.style.transform = "";
    el.lightboxImg.style.opacity = "";
  }

  function populateLightboxMeta(item, safeIdx, len) {
    const posLabel = len > 1 && safeIdx >= 0 ? ` (${safeIdx + 1}/${len})` : "";
    el.lightboxTitle.textContent = (item.code || "Pratinjau Foto") + posLabel;
    const areaLine = formatAreaDisplay(item.area || "", item.note || "");
    const lbMetaParts = [];
    if (areaLine) lbMetaParts.push(areaLine);
    if (item.capturedWib) lbMetaParts.push(item.capturedWib);
    el.lightboxMeta.textContent = lbMetaParts.join(" • ");
  }

  function releaseActiveLightboxTempUrl() {
    if (activeLightboxUrl && !lightboxActiveUrlOwnedByCache) {
      try { URL.revokeObjectURL(activeLightboxUrl); } catch (_) {}
    }
    activeLightboxUrl = "";
    lightboxActiveUrlOwnedByCache = false;
  }

  function openLightboxAtIndex(idx, slideDir = 0) {
    if (!Array.isArray(recentItemsCache) || !recentItemsCache.length) return;
    const len = recentItemsCache.length;
    const safeIdx = ((idx % len) + len) % len;
    const item = recentItemsCache[safeIdx];
    if (!item || !item.blob) return;

    const swapAndShow = () => {
      releaseActiveLightboxTempUrl();
      const { url, cached } = getOrCreatePhotoUrl(item);
      activeLightboxIndex = safeIdx;
      activeLightboxItem = item;
      activeLightboxUrl = url;
      lightboxActiveUrlOwnedByCache = cached;
      el.lightboxImg.src = url;
      populateLightboxMeta(item, safeIdx, len);
      applyLightboxZoom(1);
      el.lightboxStage.scrollTop = 0;
      el.lightboxStage.scrollLeft = 0;
      el.photoLightboxModal.hidden = false;
      preloadAdjacentPhotos(safeIdx);

      if (slideDir !== 0) {
        el.lightboxImg.style.transition = "none";
        el.lightboxImg.style.transform = `translate3d(${slideDir > 0 ? 58 : -58}px, 0, 0)`;
        el.lightboxImg.style.opacity = "0.28";
        void el.lightboxImg.offsetWidth;
        el.lightboxImg.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms ease";
        el.lightboxImg.style.transform = "translate3d(0, 0, 0)";
        el.lightboxImg.style.opacity = "1";
      } else {
        resetLightboxTransform();
      }
    };

    clearTimeout(lightboxSlideTimer);
    if (!el.photoLightboxModal.hidden && slideDir !== 0) {
      el.lightboxImg.style.transition = "transform 130ms cubic-bezier(0.32, 0, 0.67, 0), opacity 110ms ease";
      el.lightboxImg.style.transform = `translate3d(${slideDir > 0 ? -96 : 96}px, 0, 0)`;
      el.lightboxImg.style.opacity = "0.18";
      lightboxSlideTimer = setTimeout(swapAndShow, 125);
    } else {
      swapAndShow();
    }
  }

  function openLightbox(item) {
    if (!item || !item.blob) return;
    const idx = recentItemsCache.findIndex((it) => it && it.code === item.code);
    if (idx >= 0) { openLightboxAtIndex(idx, 0); return; }
    resetLightboxTransform();
    releaseActiveLightboxTempUrl();
    const { url, cached } = getOrCreatePhotoUrl(item);
    activeLightboxIndex = -1;
    activeLightboxItem = item;
    activeLightboxUrl = url;
    lightboxActiveUrlOwnedByCache = cached;
    el.lightboxImg.src = url;
    populateLightboxMeta(item, -1, 1);
    applyLightboxZoom(1);
    el.lightboxStage.scrollTop = 0;
    el.lightboxStage.scrollLeft = 0;
    el.photoLightboxModal.hidden = false;
  }

  function stepLightbox(delta) {
    if (recentItemsCache.length < 2 || activeLightboxIndex < 0) return;
    openLightboxAtIndex(activeLightboxIndex + delta, delta >= 0 ? 1 : -1);
  }

  function resetPreviewCanvasTransform() {
    clearTimeout(previewSlideTimer);
    previewSlideTimer = null;
    el.photoPreviewCanvas.style.transition = "";
    el.photoPreviewCanvas.style.transform = "";
    el.photoPreviewCanvas.style.opacity = "";
  }

  function showPreviewItemAtIndex(idx, slideDir = 0) {
    if (!Array.isArray(recentItemsCache) || !recentItemsCache.length) return;
    const len = recentItemsCache.length;
    const safeIdx = ((idx % len) + len) % len;
    const item = recentItemsCache[safeIdx];
    if (!item || !item.blob) return;
    const seq = ++previewDrawSeq;
    const { url, cached } = getOrCreatePhotoUrl(item);
    const img = new Image();
    img.decoding = "async";

    const paintFrame = () => {
      if (seq !== previewDrawSeq || photoMediaStream) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return;
      const canvas = el.photoPreviewCanvas;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      activePreviewItem = item;
      el.photoPlaceholder.hidden = true;
      el.photoLiveCanvas.hidden = true;
      canvas.hidden = false;
      preloadAdjacentPhotos(safeIdx);
      if (slideDir !== 0) {
        canvas.style.transition = "none";
        canvas.style.transform = `translate3d(${slideDir > 0 ? 52 : -52}px, 0, 0)`;
        canvas.style.opacity = "0.28";
        void canvas.offsetWidth;
        canvas.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms ease";
        canvas.style.transform = "translate3d(0, 0, 0)";
        canvas.style.opacity = "1";
      } else {
        resetPreviewCanvasTransform();
      }
    };

    clearTimeout(previewSlideTimer);
    let slideOutDone = slideDir === 0;
    let imgDone = false;
    const maybePaint = () => {
      if (slideOutDone && imgDone) paintFrame();
    };
    if (slideDir !== 0) {
      el.photoPreviewCanvas.style.transition = "transform 130ms cubic-bezier(0.32, 0, 0.67, 0), opacity 110ms ease";
      el.photoPreviewCanvas.style.transform = `translate3d(${slideDir > 0 ? -88 : 88}px, 0, 0)`;
      el.photoPreviewCanvas.style.opacity = "0.18";
      previewSlideTimer = setTimeout(() => { slideOutDone = true; maybePaint(); }, 125);
    }

    img.onload = () => {
      if (!cached) { try { URL.revokeObjectURL(url); } catch (_) {} }
      imgDone = true;
      maybePaint();
    };
    img.onerror = () => {
      if (!cached) { try { URL.revokeObjectURL(url); } catch (_) {} }
      resetPreviewCanvasTransform();
    };
    img.src = url;
  }

  function stepPreviewPhoto(delta) {
    if (photoMediaStream || el.photoPreviewCanvas.hidden || !el.photoResultOverlay.hidden) return;
    if (recentItemsCache.length < 2) return;
    const current = activePreviewItem || lastPhoto;
    let curIdx = current ? recentItemsCache.findIndex((it) => it && it.code === current.code) : 0;
    if (curIdx < 0) curIdx = 0;
    showPreviewItemAtIndex(curIdx + delta, delta >= 0 ? 1 : -1);
  }

  function closeLightbox() {
    el.photoLightboxModal.hidden = true;
    resetLightboxTransform();
    el.lightboxImg.removeAttribute("src");
    releaseActiveLightboxTempUrl();
    activeLightboxItem = null;
    activeLightboxIndex = -1;
    lightboxSwipeTracking = false;
    lightboxSwipeHorizontal = false;
    lightboxSwipePointerId = null;
    applyLightboxZoom(1);
  }

  function downloadLightboxPhoto() {
    if (!activeLightboxItem || !activeLightboxItem.blob) return;
    const fn = activeLightboxItem.fileName || `${activeLightboxItem.code}.jpg`;
    const ok = triggerDownload(activeLightboxItem.blob, fn);
    toast(ok ? `Mengunduh ${fn}` : "Unduhan diblokir browser.");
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
      `Hapus foto ${item.code} dari daftar Foto Terbaru?\n\nCatatan kode verifikasi di server tetap aman.`
    );
    if (!ok) return;
    removeMemoryFallbackPhoto(item.code);
    try {
      await window.WDHOfflineDB.deleteRecentPhoto(item.code);
    } catch (err) {
      toast("Gagal menghapus foto: " + (err.message || err));
      return;
    }
    if (lastPhoto && lastPhoto.code === item.code) {
      lastPhoto = null;
    }
    if (activePreviewItem && activePreviewItem.code === item.code) {
      activePreviewItem = null;
      previewDrawSeq++;
      el.photoPreviewCanvas.hidden = true;
      if (!photoMediaStream) el.photoPlaceholder.hidden = false;
    }
    updateSharePhotoWaVisibility();
    closeLightbox();
    await refreshRecentPhotos();
    toast("Foto dihapus dari Foto Terbaru.");
  }

  // ---------------- Modal Pengaturan ----------------
  function syncLockedLocationFields() {
    if (el.inputCustomAddress) {
      el.inputCustomAddress.readOnly = true;
      el.inputCustomAddress.value = lockedCustomAddress;
    }
    if (el.btnClearCustomAddress) {
      el.btnClearCustomAddress.disabled = !lockedCustomAddress;
    }
    if (el.inputCustomCoords) {
      el.inputCustomCoords.readOnly = true;
      el.inputCustomCoords.value = lockedCustomCoords;
    }
    if (el.btnClearCustomCoords) {
      el.btnClearCustomCoords.disabled = !lockedCustomCoords;
    }
  }

  function setLockedCustomAddress(val) {
    lockedCustomAddress = String(val == null ? "" : val).trim();
    syncLockedLocationFields();
  }

  function setLockedCustomCoords(val) {
    lockedCustomCoords = String(val == null ? "" : val).trim();
    syncLockedLocationFields();
  }

  function syncNearbySelectedHighlight() {
    if (!el.addressSearchResults) return;
    const currentAddrLow = lockedCustomAddress.toLowerCase();
    el.addressSearchResults.querySelectorAll(".nearby-result-item").forEach((n) => {
      const act = Boolean(currentAddrLow && (n.textContent || "").trim().toLowerCase() === currentAddrLow);
      n.classList.toggle("is-selected", act);
      n.setAttribute("aria-selected", act ? "true" : "false");
    });
  }

  // ---------------- Mode Hybrid Logo (V2-r14) ----------------
  function estimateDataUrlBytes(dataUrl) {
    const s = String(dataUrl || "");
    const comma = s.indexOf(",");
    if (comma < 0) return 0;
    const b64 = s.slice(comma + 1);
    const pad = b64.endsWith("==") ? 2 : (b64.endsWith("=") ? 1 : 0);
    return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
  }

  function formatBytesCompact(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function renderTopLogoPreview() {
    const hasLogo = Boolean(draftTopLogoDataUrl);
    if (el.topLogoPreviewBox) {
      el.topLogoPreviewBox.classList.toggle("is-empty", !hasLogo);
    }
    if (el.topLogoPreviewImg) {
      if (hasLogo) {
        el.topLogoPreviewImg.src = draftTopLogoDataUrl;
        el.topLogoPreviewImg.hidden = false;
      } else {
        el.topLogoPreviewImg.removeAttribute("src");
        el.topLogoPreviewImg.hidden = true;
      }
    }
    if (el.topLogoPreviewEmpty) {
      el.topLogoPreviewEmpty.hidden = hasLogo;
    }
    if (el.btnClearTopLogo) {
      el.btnClearTopLogo.disabled = !hasLogo;
    }
    if (el.topLogoPreviewLabel) {
      el.topLogoPreviewLabel.textContent = hasLogo
        ? (draftTopLogoSourceLabel || "Logo kustom siap dipakai")
        : "Belum ada logo dipilih";
    }
    if (el.topLogoPreviewMeta) {
      if (hasLogo) {
        const sz = formatBytesCompact(estimateDataUrlBytes(draftTopLogoDataUrl));
        el.topLogoPreviewMeta.textContent = el.toggleShowTopLogo && el.toggleShowTopLogo.checked
          ? `Tersimpan offline (~${sz}) • Aktif di atas judul`
          : `Tersimpan offline (~${sz}) • Nonaktif (centang sakelar untuk menampilkan)`;
      } else {
        el.topLogoPreviewMeta.textContent = "Default pengguna baru kosong (tanpa logo di atas judul).";
      }
    }
  }

  function setLogoSearchStatus(msg, isError = false) {
    if (!el.topLogoSearchStatus) return;
    el.topLogoSearchStatus.textContent = msg || "";
    el.topLogoSearchStatus.hidden = !msg;
    el.topLogoSearchStatus.classList.toggle("is-error", Boolean(isError));
  }

  function setLogoResultsExpanded(expanded) {
    const hasItems = Boolean(
      el.topLogoSearchResults && el.topLogoSearchResults.childElementCount > 0
    );
    const isOpen = Boolean(expanded && hasItems);
    if (el.topLogoSearchResults) {
      el.topLogoSearchResults.hidden = !isOpen;
    }
    if (el.btnToggleTopLogoResults) {
      el.btnToggleTopLogoResults.hidden = !hasItems;
      el.btnToggleTopLogoResults.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
  }

  function applyDraftTopLogo(dataUrl, sourceLabel) {
    draftTopLogoDataUrl = String(dataUrl || "").trim();
    draftTopLogoSourceLabel = draftTopLogoDataUrl ? String(sourceLabel || "Logo kustom") : "";
    if (el.toggleShowTopLogo) {
      el.toggleShowTopLogo.checked = Boolean(draftTopLogoDataUrl);
    }
    renderTopLogoPreview();
  }

  function isQuotaError(err) {
    if (!err) return false;
    return err.name === "QuotaExceededError" ||
      err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      err.code === 22 ||
      err.code === 1014 ||
      /quota/i.test(String(err.message || ""));
  }

  function encodeImageToLogoDataUrl(img, maxDim = 512, quality = 0.92) {
    let nw = Number(img.naturalWidth || img.width || 0);
    let nh = Number(img.naturalHeight || img.height || 0);
    if (!nw || !nh) {
      nw = maxDim;
      nh = maxDim;
    }
    const maxSide = Math.max(nw, nh);
    const scale = maxSide > maxDim ? (maxDim / maxSide) : 1;
    const outW = Math.max(1, Math.round(nw * scale));
    const outH = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");
    ctx.clearRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, outW, outH);
    let webpUrl = "";
    try {
      const candidate = canvas.toDataURL("image/webp", quality);
      if (candidate && candidate.startsWith("data:image/webp")) {
        webpUrl = candidate;
      }
    } catch (_) {}
    let pngUrl = "";
    try {
      pngUrl = canvas.toDataURL("image/png");
    } catch (err) {
      if (!webpUrl) throw new Error("Gambar diblokir keamanan browser (CORS).");
    }
    if (webpUrl && pngUrl) {
      return webpUrl.length <= pngUrl.length ? webpUrl : pngUrl;
    }
    return webpUrl || pngUrl;
  }

  function loadImageElement(src, opts = {}) {
    const timeoutMs = opts.timeoutMs || 10000;
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      if (opts.cors) {
        img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Waktu muat gambar habis."));
        }
      }, timeoutMs);
      img.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error("Gambar gagal dimuat."));
      };
      img.src = src;
    });
  }

  function readBlobAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
      reader.readAsDataURL(blob);
    });
  }

  async function downscaleLogoDataUrl(dataUrl, maxDim = 512, quality = 0.92) {
    const img = await loadImageElement(dataUrl, { timeoutMs: 10000 });
    return encodeImageToLogoDataUrl(img, maxDim, quality);
  }

  async function blobToLogoDataUrl(blob, maxDim = 512) {
    if (!blob) throw new Error("Berkas gambar kosong.");
    if (blob.size > MAX_LOGO_FILE_BYTES) {
      throw new Error("Ukuran gambar terlalu besar (maks. 15 MB).");
    }
    const mime = String(blob.type || "").toLowerCase();
    if (mime.includes("svg")) {
      const svgDataUrl = await readBlobAsDataUrl(blob);
      return await downscaleLogoDataUrl(svgDataUrl, maxDim, 0.92);
    }
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImageElement(objUrl, { timeoutMs: 10000 });
      return encodeImageToLogoDataUrl(img, maxDim, 0.92);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  async function tryFetchCorsLogo(url) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 11000) : null;
    try {
      const resp = await fetch(url, {
        mode: "cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const ctype = String(resp.headers.get("content-type") || "").toLowerCase();
      const blob = await resp.blob();
      const blobType = String(blob.type || ctype || "").toLowerCase();
      if (blobType && !blobType.startsWith("image/") && !blobType.includes("octet-stream")) {
        throw new Error("URL bukan berkas gambar.");
      }
      return await blobToLogoDataUrl(blob, 512);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function importRemoteLogoUrl(url, fallbackUrl = "") {
    const clean = String(url || "").trim();
    if (!clean) throw new Error("URL gambar kosong.");
    if (/^data:image\//i.test(clean)) {
      return await downscaleLogoDataUrl(clean, 512, 0.92);
    }
    if (!/^https?:\/\//i.test(clean)) {
      throw new Error("URL harus diawali https:// atau http://.");
    }
    const candidates = [clean];
    const fb = String(fallbackUrl || "").trim();
    if (fb && fb !== clean && /^https?:\/\//i.test(fb)) {
      candidates.push(fb);
    }
    let lastErr = null;
    for (const candidate of candidates) {
      try {
        return await tryFetchCorsLogo(candidate);
      } catch (e1) {
        lastErr = e1;
        try {
          const img = await loadImageElement(candidate, { cors: true, timeoutMs: 10000 });
          return encodeImageToLogoDataUrl(img, 512, 0.92);
        } catch (e2) {
          lastErr = e2 || e1;
        }
      }
    }
    throw new Error(
      lastErr && /bukan berkas gambar/i.test(lastErr.message)
        ? lastErr.message
        : "Situs gambar memblokir akses langsung (CORS). Buka di Google Images, simpan gambar, lalu gunakan Upload Galeri."
    );
  }

  function clearLogoGridSelection() {
    if (!el.topLogoSearchResults) return;
    el.topLogoSearchResults.querySelectorAll(".logo-result-tile.is-selected").forEach((n) => {
      n.classList.remove("is-selected");
      n.setAttribute("aria-selected", "false");
    });
  }

  async function handleUploadLogoFile(file) {
    if (!file) return;
    const okMime = /^image\//i.test(file.type || "");
    const okExt = /\.(png|webp|jpe?g|gif|svg|bmp)$/i.test(file.name || "");
    if (!okMime && !okExt) {
      toast("Pilih berkas gambar (PNG, WebP, JPG, GIF, atau SVG).");
      setLogoSearchStatus("Berkas bukan gambar yang didukung.", true);
      return;
    }
    setLogoSearchStatus("Memproses logo dari galeri…");
    try {
      const dataUrl = await blobToLogoDataUrl(file, 512);
      clearLogoGridSelection();
      applyDraftTopLogo(dataUrl, `Galeri: ${file.name || "gambar"}`);
      setLogoSearchStatus("Logo dimuat dari galeri (offline-ready). Tekan Terapkan untuk menyimpan.");
      toast("Logo dipasang ke pratinjau. Tekan Terapkan.", 2200);
    } catch (err) {
      const msg = err && err.message ? err.message : "Gagal memproses gambar.";
      setLogoSearchStatus(msg, true);
      toast(msg, 3000);
    } finally {
      if (el.inputUploadTopLogo) el.inputUploadTopLogo.value = "";
    }
  }

  async function handlePasteTopLogo() {
    if (!navigator.clipboard) {
      setLogoSearchStatus("Clipboard tidak didukung browser ini. Gunakan Upload Galeri atau tempel URL ke kolom pencarian.", true);
      toast("Clipboard tidak tersedia.");
      return;
    }
    setLogoSearchStatus("Membaca clipboard…");
    try {
      if (typeof navigator.clipboard.read === "function") {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = (item.types || []).find((t) => /^image\//i.test(t));
          if (imgType) {
            const blob = await item.getType(imgType);
            const dataUrl = await blobToLogoDataUrl(blob, 512);
            clearLogoGridSelection();
            applyDraftTopLogo(dataUrl, "Clipboard (gambar)");
            setLogoSearchStatus("Gambar dari clipboard dipasang. Tekan Terapkan untuk menyimpan.");
            toast("Logo dari clipboard siap. Tekan Terapkan.", 2200);
            return;
          }
        }
      }
    } catch (_) {}
    try {
      if (typeof navigator.clipboard.readText === "function") {
        const txt = String(await navigator.clipboard.readText() || "").trim();
        if (/^(https?:\/\/|data:image\/)/i.test(txt)) {
          if (el.inputTopLogoSearch && /^https?:\/\//i.test(txt)) {
            el.inputTopLogoSearch.value = txt;
          }
          setLogoSearchStatus("Mengunduh gambar dari URL clipboard…");
          const dataUrl = await importRemoteLogoUrl(txt);
          clearLogoGridSelection();
          applyDraftTopLogo(dataUrl, "URL Clipboard");
          setLogoSearchStatus("Logo dari URL clipboard dipasang. Tekan Terapkan untuk menyimpan.");
          toast("Logo dari URL siap. Tekan Terapkan.", 2200);
          return;
        }
      }
    } catch (_) {}
    setLogoSearchStatus("Tidak ada gambar/URL di clipboard (atau izin ditolak). Salin gambar/link lalu coba lagi, atau gunakan Upload Galeri.", true);
    toast("Tidak ada gambar/URL di clipboard.", 2800);
  }

  function cleanLogoTitle(rawTitle) {
    return String(rawTitle || "")
      .replace(/^File:/i, "")
      .replace(/\.(png|webp|jpe?g|svg|gif)$/i, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function saveGoogleApiConfig() {
    try {
      const key = el.inputGoogleCseKey ? el.inputGoogleCseKey.value.trim() : "";
      const cx = el.inputGoogleCseCx ? el.inputGoogleCseCx.value.trim() : "";
      if (key) localStorage.setItem(GCSE_KEY_STORAGE, key);
      else localStorage.removeItem(GCSE_KEY_STORAGE);
      if (cx) localStorage.setItem(GCSE_CX_STORAGE, cx);
      else localStorage.removeItem(GCSE_CX_STORAGE);
    } catch (_) {}
  }

  async function searchGoogleCseLogos(query, apiKey, cx) {
    const q = /\b(logo|lambang|emblem|ikon|icon)\b/i.test(query) ? query : `${query} logo`;
    const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}&cx=${encodeURIComponent(cx)}&searchType=image&num=8&safe=active&q=${encodeURIComponent(q)}`;
    const json = await fetchJsonWithTimeout(url, 9000);
    if (json && json.error && json.error.message) {
      throw new Error(json.error.message);
    }
    const items = Array.isArray(json && json.items) ? json.items : [];
    return items
      .filter((it) => it && it.link && /^https?:\/\//i.test(it.link))
      .map((it) => ({
        title: String(it.title || query).trim(),
        url: it.link,
        thumbUrl: (it.image && it.image.thumbnailLink) ? it.image.thumbnailLink : it.link,
        fallbackUrl: (it.image && it.image.thumbnailLink) ? it.image.thumbnailLink : "",
        source: "Google",
        score: 100
      }));
  }

  async function searchWikimediaCommonsLogos(query) {
    const q = /\b(logo|lambang|emblem|seal|ikon|icon|coat of arms)\b/i.test(query)
      ? query
      : `${query} logo`;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=512&format=json&origin=*`;
    const json = await fetchJsonWithTimeout(url, 9000);
    const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
    const allowedMime = new Set(["image/png", "image/webp", "image/svg+xml", "image/jpeg", "image/gif"]);
    const results = [];
    for (const p of pages) {
      const info = p && Array.isArray(p.imageinfo) ? p.imageinfo[0] : null;
      if (!info || !allowedMime.has(String(info.mime || "").toLowerCase())) continue;
      const isSvg = info.mime === "image/svg+xml";
      const dlUrl = isSvg ? (info.thumburl || "") : (info.thumburl || info.url || "");
      const thumbUrl = info.thumburl || dlUrl;
      if (!dlUrl || !/^https?:\/\//i.test(dlUrl)) continue;
      const titleClean = cleanLogoTitle(p.title);
      let score = 50;
      if (/\b(logo|lambang|emblem|seal|badge|icon|ikon|coat)\b/i.test(titleClean)) score += 25;
      if (isSvg || info.mime === "image/png" || info.mime === "image/webp") score += 10;
      results.push({
        title: titleClean || query,
        url: dlUrl,
        thumbUrl,
        fallbackUrl: (!isSvg && info.url && info.url !== dlUrl) ? info.url : "",
        source: "Wikimedia",
        score
      });
    }
    return results;
  }

  async function searchWikipediaIdLogos(query) {
    const url = `https://id.wikipedia.org/w/api.php?action=query&generator=search&gsrnamespace=0&gsrlimit=6&gsrsearch=${encodeURIComponent(query)}&prop=pageimages&piprop=thumbnail|original&pithumbsize=480&format=json&origin=*`;
    const json = await fetchJsonWithTimeout(url, 9000);
    const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
    const results = [];
    for (const p of pages) {
      const thumb = p && p.thumbnail && p.thumbnail.source ? p.thumbnail.source : "";
      const orig = p && p.original && p.original.source ? p.original.source : "";
      const chosen = thumb || orig;
      if (!chosen || !/^https?:\/\//i.test(chosen)) continue;
      const srcStr = `${chosen} ${orig}`;
      const looksLogo = /\b(logo|lambang|seal|emblem|coat|badge|panji|makara|simbol|crest)\b/i.test(srcStr);
      const isAlphaFmt = /\.(svg|png|webp)(\?|$)/i.test(srcStr);
      results.push({
        title: String(p.title || query).trim(),
        url: chosen,
        thumbUrl: thumb || chosen,
        fallbackUrl: (orig && orig !== chosen) ? orig : "",
        source: "Wikipedia",
        score: (looksLogo ? 70 : 30) + (isAlphaFmt ? 12 : 0)
      });
    }
    return results;
  }

  function renderLogoSearchResults(items) {
    if (!el.topLogoSearchResults) return;
    el.topLogoSearchResults.innerHTML = "";
    if (!items.length) {
      if (el.topLogoResultsToggleLabel) el.topLogoResultsToggleLabel.textContent = "Hasil Logo (0)";
      setLogoResultsExpanded(false);
      return;
    }
    for (const item of items) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "logo-result-tile";
      tile.setAttribute("role", "option");
      tile.setAttribute("aria-selected", "false");
      tile.title = `${item.source}: ${item.title}`;

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "logo-result-thumb";
      const img = document.createElement("img");
      img.src = item.thumbUrl || item.url;
      img.alt = item.title;
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        tile.remove();
        const remain = el.topLogoSearchResults ? el.topLogoSearchResults.childElementCount : 0;
        if (el.topLogoResultsToggleLabel) {
          el.topLogoResultsToggleLabel.textContent = `Hasil Logo (${remain})`;
        }
        if (remain === 0) setLogoResultsExpanded(false);
      };
      thumbWrap.appendChild(img);

      const srcBadge = document.createElement("span");
      srcBadge.className = "logo-result-src";
      srcBadge.textContent = item.source;

      const label = document.createElement("span");
      label.className = "logo-result-title";
      label.textContent = item.title;

      tile.appendChild(thumbWrap);
      tile.appendChild(srcBadge);
      tile.appendChild(label);

      tile.addEventListener("click", async () => {
        tile.classList.add("is-loading");
        setLogoSearchStatus(`Memuat logo "${item.title}" untuk penyimpanan offline…`);
        try {
          const dataUrl = await importRemoteLogoUrl(item.url, item.fallbackUrl || "");
          clearLogoGridSelection();
          tile.classList.add("is-selected");
          tile.setAttribute("aria-selected", "true");
          applyDraftTopLogo(dataUrl, `${item.source}: ${item.title}`);
          setLogoResultsExpanded(false);
          setLogoSearchStatus(`Logo "${item.title}" dipasang (offline-ready). Tekan Terapkan untuk menyimpan.`);
          toast("Logo dipasang ke pratinjau. Tekan Terapkan.", 2200);
        } catch (err) {
          const msg = err && err.message ? err.message : "Gagal memuat logo.";
          setLogoSearchStatus(msg, true);
          toast(msg, 3200);
        } finally {
          tile.classList.remove("is-loading");
        }
      });

      el.topLogoSearchResults.appendChild(tile);
    }
    if (el.topLogoResultsToggleLabel) {
      el.topLogoResultsToggleLabel.textContent = `Hasil Logo (${items.length})`;
    }
    setLogoResultsExpanded(true);
  }

  async function findOnlineLogos() {
    const raw = el.inputTopLogoSearch ? el.inputTopLogoSearch.value.trim() : "";
    if (!raw) {
      setLogoSearchStatus("Ketik nama instansi/logo atau tempel URL gambar terlebih dahulu.", true);
      return;
    }
    if (/^(https?:\/\/|data:image\/)/i.test(raw)) {
      if (el.btnSearchTopLogo) el.btnSearchTopLogo.disabled = true;
      setLogoSearchStatus("Mengimpor gambar dari URL…");
      try {
        const dataUrl = await importRemoteLogoUrl(raw);
        clearLogoGridSelection();
        applyDraftTopLogo(dataUrl, "URL Langsung");
        setLogoSearchStatus("Logo dari URL berhasil dipasang (offline-ready). Tekan Terapkan untuk menyimpan.");
        toast("Logo dipasang ke pratinjau. Tekan Terapkan.", 2200);
      } catch (err) {
        const msg = err && err.message ? err.message : "Gagal mengimpor URL.";
        setLogoSearchStatus(msg, true);
        toast(msg, 3200);
      } finally {
        if (el.btnSearchTopLogo) el.btnSearchTopLogo.disabled = false;
      }
      return;
    }
    if (!navigator.onLine) {
      renderLogoSearchResults([]);
      setLogoSearchStatus("Perangkat sedang offline — sambungkan internet untuk mencari, atau gunakan Upload Galeri.", true);
      return;
    }

    saveGoogleApiConfig();
    const apiKey = el.inputGoogleCseKey ? el.inputGoogleCseKey.value.trim() : "";
    const cx = el.inputGoogleCseCx ? el.inputGoogleCseCx.value.trim() : "";
    const hasGoogleApi = Boolean(apiKey && cx);

    const seq = ++logoSearchSeq;
    if (el.btnSearchTopLogo) el.btnSearchTopLogo.disabled = true;
    setLogoSearchStatus(hasGoogleApi ? "Mencari di Google Images, Wikimedia & Wikipedia…" : "Mencari logo di Wikimedia & Wikipedia…");

    try {
      const tasks = [
        hasGoogleApi ? searchGoogleCseLogos(raw, apiKey, cx) : Promise.resolve([]),
        searchWikimediaCommonsLogos(raw),
        searchWikipediaIdLogos(raw)
      ];
      const [gRes, wmRes, wpRes] = await Promise.allSettled(tasks);
      if (seq !== logoSearchSeq) return;

      const googleNote = (hasGoogleApi && gRes.status === "rejected")
        ? `Google API dilewati (${(gRes.reason && gRes.reason.message) || "gagal"}). `
        : "";
      const merged = [];
      if (gRes.status === "fulfilled") merged.push(...gRes.value);
      if (wmRes.status === "fulfilled") merged.push(...wmRes.value);
      if (wpRes.status === "fulfilled") merged.push(...wpRes.value);

      const seen = new Set();
      const unique = [];
      for (const it of merged) {
        const key = String(it.url || "").toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        unique.push(it);
      }
      unique.sort((a, b) => (b.score || 0) - (a.score || 0));
      const finalList = unique.slice(0, 14);

      renderLogoSearchResults(finalList);
      if (!finalList.length) {
        setLogoSearchStatus(`${googleNote}Logo tidak ditemukan. Coba kata kunci lain atau ketuk Google Images ↗ lalu Tempel / Upload Galeri.`, true);
      } else {
        setLogoSearchStatus(`${googleNote}Ditemukan ${finalList.length} logo. Ketuk salah satu untuk dipasang ke pratinjau.`);
      }
    } catch (err) {
      if (seq !== logoSearchSeq) return;
      const msg = err && err.message ? err.message : "gagal";
      setLogoSearchStatus(`Pencarian logo gagal (${msg}). Gunakan Upload Galeri atau Google Images ↗.`, true);
    } finally {
      if (seq === logoSearchSeq && el.btnSearchTopLogo) {
        el.btnSearchTopLogo.disabled = false;
      }
    }
  }

  function openGoogleLogoSearchTab() {
    const raw = el.inputTopLogoSearch ? el.inputTopLogoSearch.value.trim() : "";
    const q = (raw && !/^https?:\/\//i.test(raw))
      ? (/\blogo\b/i.test(raw) ? raw : `${raw} logo png`)
      : "logo png";
    const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setLogoSearchStatus("Tab Google Images dibuka. Salin gambar/link, kembali lalu ketuk Tempel — atau unduh lalu Upload Galeri.");
  }

  function openSettings() {
    const s = window.WDHWatermark.getSettings();
    activeSettingsSnapshot = Object.assign({}, s);
    el.wmHeaderTitleInput.value = s.headerTitle;
    if (el.addressSearchStatus) {
      el.addressSearchStatus.hidden = true;
      el.addressSearchStatus.textContent = "";
      el.addressSearchStatus.classList.remove("is-error");
    }
    setNearbyResultsExpanded(false);
    setLogoSearchStatus("");
    setLogoResultsExpanded(false);
    el.cardScaleRange.value = String(Math.round(s.cardScale * 100));
    el.cardScaleVal.textContent = `${Math.round(s.cardScale * 100)}%`;

    draftTopLogoDataUrl = String(s.customTopLogo || "").trim();
    draftTopLogoSourceLabel = draftTopLogoDataUrl ? "Logo tersimpan" : "";
    el.toggleShowTopLogo.checked = Boolean(s.showTopLogo && draftTopLogoDataUrl);
    renderTopLogoPreview();
    if (el.inputGoogleCseKey) {
      try { el.inputGoogleCseKey.value = localStorage.getItem(GCSE_KEY_STORAGE) || ""; } catch (_) {}
    }
    if (el.inputGoogleCseCx) {
      try { el.inputGoogleCseCx.value = localStorage.getItem(GCSE_CX_STORAGE) || ""; } catch (_) {}
    }

    const logoScalePct = Math.round((Number.isFinite(s.topLogoScale) ? s.topLogoScale : 1) * 100);
    el.topLogoScaleRange.value = String(logoScalePct);
    el.topLogoScaleVal.textContent = `${logoScalePct}%`;
    el.toggleShowAddress.checked = s.showAddress;
    el.toggleShowCoords.checked = s.showCoords;
    setLockedCustomAddress(s.customAddress);
    setLockedCustomCoords(s.customCoords);
    syncNearbySelectedHighlight();

    el.settingsModal.hidden = false;
  }

  function closeSettings(restore) {
    if (restore && activeSettingsSnapshot) {
      window.WDHWatermark.applySettings(activeSettingsSnapshot);
      window.WDHWatermark.ensureCustomTopLogoLoaded(true);
    }
    el.settingsModal.hidden = true;
    refreshLiveMetaCache();
  }

  async function saveSettings() {
    syncLockedLocationFields();
    saveGoogleApiConfig();
    const wantsLogo = Boolean(el.toggleShowTopLogo.checked);
    let dataUrlToSave = draftTopLogoDataUrl;
    const basePatch = {
      headerTitle: el.wmHeaderTitleInput.value.trim() || window.WDHWatermark.DEFAULT_HEADER_TITLE,
      panelAlpha: 0,
      cardScale: Number(el.cardScaleRange.value) / 100,
      showTopLogo: Boolean(wantsLogo && dataUrlToSave),
      topLogoScale: Number(el.topLogoScaleRange.value) / 100,
      showAddress: el.toggleShowAddress.checked,
      customAddress: lockedCustomAddress,
      showCoords: el.toggleShowCoords.checked,
      customCoords: lockedCustomCoords
    };

    let saved = false;
    let lastErr = null;
    const attempts = dataUrlToSave
      ? [{ dim: 0, q: 0.92 }, { dim: 320, q: 0.80 }, { dim: 220, q: 0.72 }]
      : [{ dim: 0, q: 0.92 }];
    for (const att of attempts) {
      try {
        const candidateUrl = (dataUrlToSave && att.dim > 0)
          ? await downscaleLogoDataUrl(dataUrlToSave, att.dim, att.q)
          : dataUrlToSave;
        window.WDHWatermark.applySettings(Object.assign({}, basePatch, { customTopLogo: candidateUrl }));
        draftTopLogoDataUrl = candidateUrl;
        saved = true;
        break;
      } catch (err) {
        lastErr = err;
        if (!isQuotaError(err)) break;
      }
    }
    if (!saved) {
      const msg = isQuotaError(lastErr)
        ? "Penyimpanan browser penuh — pilih logo lebih kecil."
        : `Gagal menyimpan logo: ${(lastErr && lastErr.message) || "error"}`;
      setLogoSearchStatus(msg, true);
      toast(msg, 3400);
      return;
    }

    await window.WDHWatermark.ensureCustomTopLogoLoaded(true);
    refreshLiveMetaCache();
    el.settingsModal.hidden = true;
    toast(
      wantsLogo && !dataUrlToSave
        ? "Pengaturan disimpan (belum ada logo — area atas judul dikosongkan)."
        : "Pengaturan watermark disimpan."
    );
  }

  async function fetchJsonWithTimeout(url, ms = 8000) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function getCurrentPositionPromise(timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation tidak tersedia di perangkat ini."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const gps = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            ts: Date.now()
          };
          lastKnownGps = gps;
          resolve(gps);
        },
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
      );
    });
  }

  function formatNominatimAddress(item) {
    if (!item || typeof item !== "object") return "";
    const a = item.address || {};
    const parts = [];
    const pushUnique = (val) => {
      const s = String(val || "").trim();
      if (!s) return;
      const low = s.toLowerCase();
      if (parts.some((p) => p.toLowerCase() === low || p.toLowerCase().includes(low))) return;
      parts.push(s);
    };
    const placeName = item.name || a.amenity || a.building || a.office || a.shop || a.tourism || "";
    const roadPart = [a.road || a.pedestrian || a.footway || "", a.house_number ? `No.${a.house_number}` : ""].filter(Boolean).join(" ").trim();
    pushUnique(placeName);
    pushUnique(roadPart);
    pushUnique(a.neighbourhood || a.hamlet || "");
    pushUnique(a.village || a.suburb || a.quarter || "");
    pushUnique(a.city_district || a.municipality || "");
    pushUnique(a.city || a.town || a.regency || a.county || "");
    pushUnique(a.state || "");
    pushUnique(a.postcode || "");
    const built = parts.join(", ");
    return built || String(item.display_name || "").replace(/,\s*Indonesia$/i, "").trim();
  }

  function formatPhotonAddress(feat) {
    const p = feat && feat.properties;
    if (!p) return "";
    const parts = [];
    const pushUnique = (val) => {
      const s = String(val || "").trim();
      if (!s) return;
      const low = s.toLowerCase();
      if (parts.some((x) => x.toLowerCase() === low || x.toLowerCase().includes(low))) return;
      parts.push(s);
    };
    pushUnique(p.name || "");
    const road = [p.street || "", p.housenumber ? `No.${p.housenumber}` : ""].filter(Boolean).join(" ").trim();
    pushUnique(road);
    pushUnique(p.district || p.locality || "");
    pushUnique(p.city || p.county || "");
    pushUnique(p.state || "");
    pushUnique(p.postcode || "");
    return parts.join(", ");
  }

  function setNearbyStatus(msg, isError = false) {
    if (!el.addressSearchStatus) return;
    el.addressSearchStatus.textContent = msg || "";
    el.addressSearchStatus.hidden = !msg;
    el.addressSearchStatus.classList.toggle("is-error", Boolean(isError));
  }

  function setNearbyResultsExpanded(expanded) {
    const hasItems = Boolean(
      el.addressSearchResults && el.addressSearchResults.childElementCount > 0
    );
    const isOpen = Boolean(expanded && hasItems);
    if (el.addressSearchResults) {
      el.addressSearchResults.hidden = !isOpen;
    }
    if (el.btnToggleNearbyResults) {
      el.btnToggleNearbyResults.hidden = !hasItems;
      el.btnToggleNearbyResults.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
  }

  function renderNearbyAddressResults(addresses) {
    if (!el.addressSearchResults) return;
    el.addressSearchResults.innerHTML = "";
    if (!addresses.length) {
      if (el.nearbyResultsToggleLabel) {
        el.nearbyResultsToggleLabel.textContent = "Hasil Alamat (0)";
      }
      setNearbyResultsExpanded(false);
      return;
    }
    const currentAddrLow = lockedCustomAddress.toLowerCase();
    for (const addr of addresses) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nearby-result-item";
      btn.setAttribute("role", "option");
      const selected = currentAddrLow && currentAddrLow === addr.toLowerCase();
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected) btn.classList.add("is-selected");
      btn.textContent = addr;
      btn.addEventListener("click", () => {
        setLockedCustomAddress(addr);
        el.toggleShowAddress.checked = true;
        syncNearbySelectedHighlight();
        setNearbyResultsExpanded(false);
        setNearbyStatus("Alamat dipasang ke kolom alamat. Tekan Terapkan untuk menyimpan.");
        toast("Alamat dipakai untuk watermark. Tekan Terapkan.", 2200);
      });
      el.addressSearchResults.appendChild(btn);
    }
    if (el.nearbyResultsToggleLabel) {
      el.nearbyResultsToggleLabel.textContent = `Hasil Alamat (${addresses.length})`;
    }
    setNearbyResultsExpanded(true);
  }

  async function findNearbyAddresses() {
    if (!navigator.onLine) {
      renderNearbyAddressResults([]);
      setNearbyStatus("Perangkat sedang offline — sambungkan internet untuk mencari alamat.", true);
      return;
    }
    const seq = ++nearbySearchSeq;
    const query = el.inputAddressSearch ? el.inputAddressSearch.value.trim() : "";
    if (el.btnFindNearbyAddress) el.btnFindNearbyAddress.disabled = true;
    renderNearbyAddressResults([]);

    const unique = [];
    const seen = new Set();
    const addCandidate = (raw) => {
      const clean = String(raw || "").replace(/\s+/g, " ").trim();
      if (!clean || clean.length < 4) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      unique.push(clean);
    };

    try {
      if (query) {
        setNearbyStatus(`Mencari alamat "${query}"…`);
        let nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=id&addressdetails=1&accept-language=id&limit=8`;
        let phUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6`;
        if (lastKnownGps && Number.isFinite(lastKnownGps.lat) && Number.isFinite(lastKnownGps.lng)) {
          const d = 0.12;
          nomUrl += `&viewbox=${(lastKnownGps.lng - d).toFixed(4)},${(lastKnownGps.lat + d).toFixed(4)},${(lastKnownGps.lng + d).toFixed(4)},${(lastKnownGps.lat - d).toFixed(4)}&bounded=0`;
          phUrl += `&lat=${lastKnownGps.lat.toFixed(5)}&lon=${lastKnownGps.lng.toFixed(5)}`;
        }
        const [nomRes, phRes] = await Promise.allSettled([
          fetchJsonWithTimeout(nomUrl, 8000),
          fetchJsonWithTimeout(phUrl, 8000)
        ]);
        if (seq !== nearbySearchSeq) return;
        if (nomRes.status === "fulfilled" && Array.isArray(nomRes.value)) {
          nomRes.value.forEach((it) => addCandidate(formatNominatimAddress(it)));
        }
        if (phRes.status === "fulfilled" && phRes.value && Array.isArray(phRes.value.features)) {
          phRes.value.features.forEach((ft) => addCandidate(formatPhotonAddress(ft)));
        }
      } else {
        setNearbyStatus("Mengambil lokasi GPS untuk mencari alamat terdekat…");
        let gps = (lastKnownGps && (Date.now() - lastKnownGps.ts < 300000)) ? lastKnownGps : null;
        if (!gps) {
          gps = await getCurrentPositionPromise(10000);
        }
        if (seq !== nearbySearchSeq) return;
        setNearbyStatus("Mencari daftar alamat di sekitar posisi Anda…");
        const lat = gps.lat;
        const lng = gps.lng;
        const [r18, r16, phRev] = await Promise.allSettled([
          fetchJsonWithTimeout(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`, 8000),
          fetchJsonWithTimeout(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1&accept-language=id`, 8000),
          fetchJsonWithTimeout(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=8`, 8000)
        ]);
        if (seq !== nearbySearchSeq) return;
        if (r18.status === "fulfilled" && r18.value) addCandidate(formatNominatimAddress(r18.value));
        if (r16.status === "fulfilled" && r16.value) addCandidate(formatNominatimAddress(r16.value));
        if (phRev.status === "fulfilled" && phRev.value && Array.isArray(phRev.value.features)) {
          phRev.value.features.forEach((ft) => addCandidate(formatPhotonAddress(ft)));
        }
      }

      const finalList = unique.slice(0, 8);
      if (!finalList.length) {
        setNearbyStatus("Alamat terdekat tidak ditemukan. Coba ketik nama jalan/tempat lain.", true);
      } else {
        setNearbyStatus(`Ditemukan ${finalList.length} alamat. Ketuk salah satu untuk dipakai di watermark.`);
        renderNearbyAddressResults(finalList);
      }
    } catch (err) {
      if (seq !== nearbySearchSeq) return;
      const msg = err && err.message ? err.message : String(err || "gagal");
      setNearbyStatus(`Pencarian alamat gagal (${msg}). Pastikan GPS/internet aktif lalu coba lagi.`, true);
    } finally {
      if (seq === nearbySearchSeq && el.btnFindNearbyAddress) {
        el.btnFindNearbyAddress.disabled = false;
      }
    }
  }

  async function fetchGps() {
    if (!navigator.geolocation) {
      toast("Geolocation tidak tersedia di perangkat ini.");
      return;
    }
    toast("Mengambil lokasi GPS…");
    try {
      const gps = await getCurrentPositionPromise(12000);
      setLockedCustomCoords(window.WDHWatermark.formatDMS(gps.lat, gps.lng));
      el.toggleShowCoords.checked = true;
      if (navigator.onLine && !lockedCustomAddress) {
        toast("Koordinat GPS diperbarui. Mengambil alamat…");
        try {
          const json = await fetchJsonWithTimeout(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${gps.lat}&lon=${gps.lng}&addressdetails=1&accept-language=id`,
            7000
          );
          const formatted = formatNominatimAddress(json);
          if (formatted && !lockedCustomAddress) {
            setLockedCustomAddress(formatted);
            el.toggleShowAddress.checked = true;
            syncNearbySelectedHighlight();
            toast("Koordinat GPS & alamat diperbarui.");
          } else {
            toast("Koordinat GPS diperbarui.");
          }
        } catch (_) {
          toast("Koordinat GPS diperbarui.");
        }
      } else if (lockedCustomAddress) {
        toast("Koordinat GPS diperbarui. Ketuk Kosongkan / Cari Alamat untuk mengganti alamat.", 3000);
      } else {
        toast("Koordinat GPS diperbarui.");
      }
    } catch (err) {
      toast("GPS gagal: " + (err.message || err));
    }
  }

  // ---------------- Event Bindings ----------------
  function bindEvents() {
    document.querySelectorAll(".mode-tab, .mode-switch-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.dataset.tab;
        if (nextTab && nextTab !== currentTab) switchTab(nextTab);
      });
    });

    document.querySelectorAll("[data-header-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        el.wmHeaderTitleInput.value = btn.dataset.headerPreset || window.WDHWatermark.DEFAULT_HEADER_TITLE;
      });
    });

    const syncPersonInput = () => {
      const val = getPersonInputValue();
      try {
        if (val) localStorage.setItem(PERSON_STORAGE_KEY, val);
        else localStorage.removeItem(PERSON_STORAGE_KEY);
      } catch (_) {}
      refreshLiveMetaCache();
      refreshStatusAndHistory();
    };
    el.inputPersonName.addEventListener("input", syncPersonInput);
    el.inputPersonName.addEventListener("change", syncPersonInput);

    const saveAreaSelection = () => {
      const isCustom = el.selectArea.value === "__custom__";
      el.inputAreaCustom.hidden = !isCustom;
      try { localStorage.setItem(window.WDHWatermark.KEYS.customArea, getAreaValue()); } catch (_) {}
      syncHudMetaFromMain();
    };
    el.selectArea.addEventListener("change", () => {
      saveAreaSelection();
      if (el.selectArea.value === "__custom__") el.inputAreaCustom.focus();
    });
    el.inputAreaCustom.addEventListener("input", saveAreaSelection);

    const saveNoteSelection = () => {
      const isCustom = el.selectNote.value === "__custom__";
      el.inputNoteCustom.hidden = !isCustom;
      try { localStorage.setItem(NOTE_STORAGE_KEY, getNoteValue()); } catch (_) {}
      syncHudMetaFromMain();
    };
    el.selectNote.addEventListener("change", () => {
      saveNoteSelection();
      if (el.selectNote.value === "__custom__") el.inputNoteCustom.focus();
    });
    el.inputNoteCustom.addEventListener("input", saveNoteSelection);

    const openHudCustomField = (kind) => {
      if (!el.hudCustomRow) return;
      el.hudCustomRow.hidden = false;
      el.hudCustomAreaInput.hidden = kind !== "area";
      el.hudCustomNoteInput.hidden = kind !== "note";
      if (kind === "area") {
        el.hudCustomAreaInput.value = el.inputAreaCustom.value;
        el.hudCustomAreaInput.focus();
      } else {
        el.hudCustomNoteInput.value = el.inputNoteCustom.value;
        el.hudCustomNoteInput.focus();
      }
    };
    const closeHudCustomField = () => {
      if (!el.hudCustomRow) return;
      el.hudCustomRow.hidden = true;
      el.hudCustomAreaInput.hidden = true;
      el.hudCustomNoteInput.hidden = true;
    };
    if (el.hudSelectArea) {
      el.hudSelectArea.addEventListener("change", () => {
        el.selectArea.value = el.hudSelectArea.value;
        saveAreaSelection();
        if (el.selectArea.value === "__custom__") openHudCustomField("area");
        else closeHudCustomField();
      });
    }
    if (el.hudCustomAreaInput) {
      el.hudCustomAreaInput.addEventListener("input", () => {
        el.inputAreaCustom.value = el.hudCustomAreaInput.value;
        try { localStorage.setItem(window.WDHWatermark.KEYS.customArea, getAreaValue()); } catch (_) {}
        refreshLiveMetaCache();
      });
      el.hudCustomAreaInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); closeHudCustomField(); }
      });
    }
    if (el.hudSelectNote) {
      el.hudSelectNote.addEventListener("change", () => {
        el.selectNote.value = el.hudSelectNote.value;
        saveNoteSelection();
        if (el.selectNote.value === "__custom__") openHudCustomField("note");
        else closeHudCustomField();
      });
    }
    if (el.hudCustomNoteInput) {
      el.hudCustomNoteInput.addEventListener("input", () => {
        el.inputNoteCustom.value = el.hudCustomNoteInput.value;
        try { localStorage.setItem(NOTE_STORAGE_KEY, getNoteValue()); } catch (_) {}
        refreshLiveMetaCache();
      });
      el.hudCustomNoteInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); closeHudCustomField(); }
      });
    }
    if (el.btnHudCustomDone) {
      el.btnHudCustomDone.addEventListener("click", closeHudCustomField);
    }
    if (el.btnHudAspect) {
      el.btnHudAspect.addEventListener("click", () => {
        photoAspectMode = photoAspectMode === "full" ? "original" : "full";
        try { localStorage.setItem(ASPECT_MODE_KEY, photoAspectMode); } catch (_) {}
        updateHudAspectUI();
        toast(photoAspectMode === "full" ? "Pratinjau: Penuh" : "Pratinjau: Asli (sensor penuh)", 1400);
      });
    }
    if (el.btnHudSettings) {
      el.btnHudSettings.addEventListener("click", openSettings);
    }
    if (el.btnHudSwitchVideo) {
      el.btnHudSwitchVideo.addEventListener("click", () => {
        switchPhotoCamToVideoMode();
      });
    }
    if (el.btnHudLastThumb) {
      el.btnHudLastThumb.addEventListener("click", () => {
        const latest = getLatestSharePhotoItem();
        if (!latest || !latest.blob) {
          toast("Belum ada foto yang diambil.", 1500);
          return;
        }
        openLightbox(latest);
      });
    }

    if (el.btnSnapPhoto) el.btnSnapPhoto.addEventListener("click", () => captureLivePhoto());
    el.btnSwitchPhotoFacing.addEventListener("click", () => {
      if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;
      photoFacingMode = photoFacingMode === "environment" ? "user" : "environment";
      startPhotoCameraStream(false, true);
    });
    el.btnStopPhotoCam.addEventListener("click", () => stopPhotoCameraStream(true, false));
    if (el.btnToggleFlash) el.btnToggleFlash.addEventListener("click", () => toggleTorch());
    if (el.btnVideoFlash) el.btnVideoFlash.addEventListener("click", () => toggleTorch());

    if (el.photoStageViewport) {
      const snapBackPreview = () => {
        el.photoPreviewCanvas.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
        el.photoPreviewCanvas.style.transform = "translate3d(0, 0, 0)";
        el.photoPreviewCanvas.style.opacity = "1";
      };
      el.photoStageViewport.addEventListener("pointerdown", (ev) => {
        if (photoMediaStream || el.photoPreviewCanvas.hidden || !el.photoResultOverlay.hidden) return;
        if (ev.isPrimary === false) {
          previewSwipeTracking = false;
          previewSwipeHorizontal = false;
          previewSwipePointerId = null;
          snapBackPreview();
          return;
        }
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        previewSwiped = false;
        previewSwipeHorizontal = false;
        clearTimeout(previewSwipedResetTimer);
        clearTimeout(previewSlideTimer);
        previewSwipeTracking = true;
        previewSwipePointerId = ev.pointerId;
        previewSwipeStartX = ev.clientX;
        previewSwipeStartY = ev.clientY;
        previewSwipeStartMs = Date.now();
      }, { passive: true });
      el.photoStageViewport.addEventListener("pointermove", (ev) => {
        if (!previewSwipeTracking || ev.pointerId !== previewSwipePointerId) return;
        const dx = ev.clientX - previewSwipeStartX;
        const dy = ev.clientY - previewSwipeStartY;
        if (!previewSwipeHorizontal) {
          if (Math.abs(dx) < 8) return;
          if (Math.abs(dy) > Math.abs(dx) * 1.15) {
            previewSwipeTracking = false;
            previewSwipePointerId = null;
            return;
          }
          previewSwipeHorizontal = true;
        }
        const resist = recentItemsCache.length > 1 ? 0.92 : 0.30;
        const tx = Math.max(-160, Math.min(160, dx * resist));
        el.photoPreviewCanvas.style.transition = "none";
        el.photoPreviewCanvas.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
        el.photoPreviewCanvas.style.opacity = String(Math.max(0.55, 1 - Math.abs(tx) / 360));
      }, { passive: true });
      const endPreviewSwipe = (ev, cancelled) => {
        if (!previewSwipeTracking || (ev && ev.pointerId !== previewSwipePointerId)) return;
        previewSwipeTracking = false;
        const wasHoriz = previewSwipeHorizontal;
        previewSwipeHorizontal = false;
        previewSwipePointerId = null;
        if (cancelled || !ev) {
          if (wasHoriz) snapBackPreview();
          return;
        }
        const dx = ev.clientX - previewSwipeStartX;
        const dy = ev.clientY - previewSwipeStartY;
        const dt = Math.max(16, Date.now() - previewSwipeStartMs);
        const vel = Math.abs(dx) / dt;
        const passSwipe = Math.abs(dx) > Math.abs(dy) * 1.15 && (Math.abs(dx) > 46 || (Math.abs(dx) > 22 && vel > 0.32));
        if (passSwipe && recentItemsCache.length > 1) {
          previewSwiped = true;
          clearTimeout(previewSwipedResetTimer);
          previewSwipedResetTimer = setTimeout(() => { previewSwiped = false; }, 380);
          stepPreviewPhoto(dx < 0 ? 1 : -1);
        } else if (wasHoriz) {
          snapBackPreview();
        }
      };
      el.photoStageViewport.addEventListener("pointerup", (ev) => endPreviewSwipe(ev, false), { passive: true });
      el.photoStageViewport.addEventListener("pointercancel", (ev) => endPreviewSwipe(ev, true), { passive: true });
      window.addEventListener("pointerup", (ev) => { if (previewSwipeTracking) endPreviewSwipe(ev, false); }, { passive: true });
      window.addEventListener("pointercancel", (ev) => { if (previewSwipeTracking) endPreviewSwipe(ev, true); }, { passive: true });
    }
    if (el.photoPreviewCanvas) {
      el.photoPreviewCanvas.addEventListener("click", (ev) => {
        if (previewSwiped) {
          previewSwiped = false;
          clearTimeout(previewSwipedResetTimer);
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        if (photoMediaStream || el.photoPreviewCanvas.hidden || !el.photoResultOverlay.hidden) return;
        const target = activePreviewItem || getLatestSharePhotoItem();
        if (target && target.blob) openLightbox(target);
      });
    }

    const openNativePhotoCamera = () => {
      if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;
      if (photoMediaStream) stopPhotoCameraStream(true, false);
      el.nativeCameraInput.click();
    };

    el.btnTakePhoto.addEventListener("click", () => {
      if (isCapturingPhoto || !el.photoResultOverlay.hidden) return;
      startPhotoCameraStream(false, false);
    });
    if (el.btnNativePhoto) el.btnNativePhoto.addEventListener("click", openNativePhotoCamera);
    if (el.btnHudNativePhoto) el.btnHudNativePhoto.addEventListener("click", openNativePhotoCamera);
    if (el.btnPhotoOrient) {
      el.btnPhotoOrient.addEventListener("click", () => {
        if (!photoMediaStream || isCapturingPhoto) return;
        const isCurrentlyLandscape =
          photoOrientMode === "landscape" ||
          (photoOrientMode === "auto" && lastPhotoCanvasW > lastPhotoCanvasH);
        setPhotoOrientationMode(isCurrentlyLandscape ? "portrait" : "landscape");
      });
    }
    el.nativeCameraInput.addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (f) loadPhotoFile(f);
    });

    el.btnRecentSelectAll.addEventListener("click", toggleSelectAllRecent);
    el.btnRecentDeleteSelected.addEventListener("click", deleteSelectedRecentPhotos);
    el.btnRecentShareWa.addEventListener("click", shareSelectedRecentPhotos);
    el.btnRecentCancelSelect.addEventListener("click", exitRecentSelectMode);

    el.btnCloseLightbox.addEventListener("click", closeLightbox);
    const snapBackLightbox = () => {
      el.lightboxImg.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
      el.lightboxImg.style.transform = "translate3d(0, 0, 0)";
      el.lightboxImg.style.opacity = "1";
    };
    el.lightboxStage.addEventListener("pointerdown", (ev) => {
      if (ev.isPrimary === false) {
        lightboxSwipeTracking = false;
        lightboxSwipeHorizontal = false;
        lightboxSwipePointerId = null;
        snapBackLightbox();
        return;
      }
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (activeZoom > 1.05 || el.photoLightboxModal.hidden) return;
      lightboxSwiped = false;
      lightboxSwipeHorizontal = false;
      clearTimeout(lightboxSwipedResetTimer);
      clearTimeout(lightboxSlideTimer);
      lightboxSwipeTracking = true;
      lightboxSwipePointerId = ev.pointerId;
      lightboxSwipeStartX = ev.clientX;
      lightboxSwipeStartY = ev.clientY;
      lightboxSwipeStartMs = Date.now();
    }, { passive: true });
    el.lightboxStage.addEventListener("pointermove", (ev) => {
      if (!lightboxSwipeTracking || ev.pointerId !== lightboxSwipePointerId) return;
      const dx = ev.clientX - lightboxSwipeStartX;
      const dy = ev.clientY - lightboxSwipeStartY;
      if (!lightboxSwipeHorizontal) {
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          lightboxSwipeTracking = false;
          lightboxSwipePointerId = null;
          return;
        }
        lightboxSwipeHorizontal = true;
      }
      const resist = recentItemsCache.length > 1 ? 0.92 : 0.30;
      const tx = Math.max(-180, Math.min(180, dx * resist));
      el.lightboxImg.style.transition = "none";
      el.lightboxImg.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
      el.lightboxImg.style.opacity = String(Math.max(0.50, 1 - Math.abs(tx) / 380));
    }, { passive: true });
    const endLightboxSwipe = (ev, cancelled) => {
      if (!lightboxSwipeTracking || (ev && ev.pointerId !== lightboxSwipePointerId)) return;
      lightboxSwipeTracking = false;
      const wasHoriz = lightboxSwipeHorizontal;
      lightboxSwipeHorizontal = false;
      lightboxSwipePointerId = null;
      if (cancelled || !ev) {
        if (wasHoriz) snapBackLightbox();
        return;
      }
      const dx = ev.clientX - lightboxSwipeStartX;
      const dy = ev.clientY - lightboxSwipeStartY;
      const dt = Math.max(16, Date.now() - lightboxSwipeStartMs);
      const vel = Math.abs(dx) / dt;
      const passSwipe = Math.abs(dx) > Math.abs(dy) * 1.15 && (Math.abs(dx) > 46 || (Math.abs(dx) > 22 && vel > 0.32));
      if (passSwipe && recentItemsCache.length > 1) {
        lightboxSwiped = true;
        clearTimeout(lightboxSwipedResetTimer);
        lightboxSwipedResetTimer = setTimeout(() => { lightboxSwiped = false; }, 380);
        stepLightbox(dx < 0 ? 1 : -1);
      } else if (wasHoriz) {
        snapBackLightbox();
      }
    };
    el.lightboxStage.addEventListener("pointerup", (ev) => endLightboxSwipe(ev, false), { passive: true });
    el.lightboxStage.addEventListener("pointercancel", (ev) => endLightboxSwipe(ev, true), { passive: true });
    window.addEventListener("pointerup", (ev) => { if (lightboxSwipeTracking) endLightboxSwipe(ev, false); }, { passive: true });
    window.addEventListener("pointercancel", (ev) => { if (lightboxSwipeTracking) endLightboxSwipe(ev, true); }, { passive: true });
    el.photoLightboxModal.addEventListener("click", (ev) => {
      if (ev.target === el.photoLightboxModal) closeLightbox();
    });
    el.lightboxImg.addEventListener("click", (ev) => {
      if (lightboxSwiped) {
        lightboxSwiped = false;
        clearTimeout(lightboxSwipedResetTimer);
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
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
    el.btnLightboxDownload.addEventListener("click", downloadLightboxPhoto);
    el.btnLightboxShareWa.addEventListener("click", shareLightboxPhoto);
    el.btnLightboxDelete.addEventListener("click", deleteLightboxPhoto);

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
      if (!el.photoLightboxModal.hidden) {
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          stepLightbox(-1);
          return;
        }
        if (ev.key === "ArrowRight") {
          ev.preventDefault();
          stepLightbox(1);
          return;
        }
      }
      if (ev.key !== "Escape") return;
      if (!el.photoResultOverlay.hidden) return;
      else if (!el.exitConfirmModal.hidden) closeExitConfirm();
      else if (!el.settingsModal.hidden) closeSettings(true);
      else if (!el.photoLightboxModal.hidden) closeLightbox();
      else if (photoMediaStream) {
        if (photoOrientMode === "landscape") setPhotoOrientationMode("portrait");
        else stopPhotoCameraStream(true, false);
      }
      else if (isRecentSelectMode) exitRecentSelectMode();
      else if (mediaStream && currentTab === "video") {
        if (isRecording) toast("Hentikan rekaman dulu sebelum keluar dari kamera video.", 2400);
        else if (videoOrientMode === "landscape") setVideoOrientationMode("portrait");
        else stopCameraStream();
      }
      else if (currentTab !== "photo") {
        switchTab("photo");
        if (isRecording) toast("Rekaman masih berjalan di tab Video.");
      }
    });

    // Video
    el.btnStartCam.addEventListener("click", () => startCameraStream());
    el.btnRecordToggle.addEventListener("click", () => toggleRecording());
    el.btnSwitchFacing.addEventListener("click", () => {
      facingMode = facingMode === "environment" ? "user" : "environment";
      startCameraStream(true);
    });
    if (el.btnVideoOrient) {
      el.btnVideoOrient.addEventListener("click", () => {
        if (isRecording) {
          toast("Hentikan rekaman dulu sebelum mengubah orientasi.", 2400);
          return;
        }
        if (!mediaStream) return;
        const isCurrentlyLandscape =
          videoOrientMode === "landscape" ||
          (videoOrientMode === "auto" && lastVideoCanvasW > lastVideoCanvasH);
        setVideoOrientationMode(isCurrentlyLandscape ? "portrait" : "landscape");
      });
    }
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) {
        clearTimeout(fsExitSafetyTimer);
        if (isProgrammaticFsExit) {
          isProgrammaticFsExit = false;
          return;
        }
        if (videoEnteredFullscreen) {
          videoEnteredFullscreen = false;
          if (!isRecording && videoOrientMode === "landscape" && mediaStream) {
            setVideoOrientationMode("portrait", true);
            toast("Kembali ke mode Potret layar penuh.", 1800);
          }
        }
        if (photoEnteredFullscreen) {
          photoEnteredFullscreen = false;
          if (!isCapturingPhoto && photoOrientMode === "landscape" && photoMediaStream) {
            setPhotoOrientationMode("portrait", true);
            toast("Kembali ke mode Potret layar penuh.", 1800);
          }
        }
      }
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
      toast("Video disimpan ke folder Downloads.");
    });
    el.btnShareVideoWa.addEventListener("click", () => {
      if (!lastVideo) return;
      shareMediaToWhatsApp([{
        blob: lastVideo.blob,
        fileName: lastVideo.fileName,
        mimeType: lastVideo.mimeType || lastVideo.blob.type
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
      else if (res && res.needsAuthCount > 0) toast("Aturan Firestore guest_local belum aktif atau kode sudah ada — Masuk Google untuk sync.", 3800);
      else if (res && res.reason === "offline") toast("Perangkat masih offline. Kode aman di antrean.");
      else if (res && res.reason === "config_missing") toast("Salin firebase-config.js dari monitoring-cs-inkes dulu.");
      else toast("Semua kode sudah tersinkron.");
    };
    el.btnSyncNow.addEventListener("click", doSync);
    if (el.btnHistorySync) el.btnHistorySync.addEventListener("click", doSync);
    el.btnLoginGoogle.addEventListener("click", async () => {
      try {
        await window.WDHSync.signInWithGoogle();
        await refreshStatusAndHistory();
        toast("Login berhasil & antrean disinkronkan.");
      } catch (err) {
        toast("Login gagal: " + (err.message || err), 3800);
      }
    });
    if (el.btnClearSynced) el.btnClearSynced.addEventListener("click", async () => {
      let n = 0;
      try { n = await window.WDHOfflineDB.clearSyncedRecords(); } catch (_) {}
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
    el.cardScaleRange.addEventListener("input", () => {
      el.cardScaleVal.textContent = `${el.cardScaleRange.value}%`;
    });
    el.topLogoScaleRange.addEventListener("input", () => {
      el.topLogoScaleVal.textContent = `${el.topLogoScaleRange.value}%`;
    });
    if (el.toggleShowTopLogo) {
      el.toggleShowTopLogo.addEventListener("change", () => {
        if (el.toggleShowTopLogo.checked && !draftTopLogoDataUrl) {
          toast("Pilih logo lewat Upload Galeri atau Cari Logo agar tampil di atas judul.", 2800);
        }
        renderTopLogoPreview();
      });
    }
    if (el.btnUploadTopLogo && el.inputUploadTopLogo) {
      el.btnUploadTopLogo.addEventListener("click", () => el.inputUploadTopLogo.click());
      el.inputUploadTopLogo.addEventListener("change", (ev) => {
        const file = ev.target && ev.target.files ? ev.target.files[0] : null;
        if (file) handleUploadLogoFile(file);
      });
    }
    if (el.btnPasteTopLogo) {
      el.btnPasteTopLogo.addEventListener("click", handlePasteTopLogo);
    }
    if (el.btnClearTopLogo) {
      el.btnClearTopLogo.addEventListener("click", () => {
        draftTopLogoDataUrl = "";
        draftTopLogoSourceLabel = "";
        if (el.toggleShowTopLogo) el.toggleShowTopLogo.checked = false;
        clearLogoGridSelection();
        renderTopLogoPreview();
        setLogoSearchStatus("Logo dikosongkan. Tekan Terapkan untuk menyimpan.");
        toast("Logo dikosongkan. Tekan Terapkan.");
      });
    }
    if (el.btnSearchTopLogo) {
      el.btnSearchTopLogo.addEventListener("click", findOnlineLogos);
    }
    if (el.inputTopLogoSearch) {
      el.inputTopLogoSearch.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          findOnlineLogos();
        }
      });
    }
    if (el.btnToggleTopLogoResults) {
      el.btnToggleTopLogoResults.addEventListener("click", () => {
        const isOpen = el.btnToggleTopLogoResults.getAttribute("aria-expanded") === "true";
        setLogoResultsExpanded(!isOpen);
      });
    }
    if (el.btnOpenGoogleLogoSearch) {
      el.btnOpenGoogleLogoSearch.addEventListener("click", openGoogleLogoSearchTab);
    }
    if (el.btnClearGoogleApi) {
      el.btnClearGoogleApi.addEventListener("click", () => {
        if (el.inputGoogleCseKey) el.inputGoogleCseKey.value = "";
        if (el.inputGoogleCseCx) el.inputGoogleCseCx.value = "";
        saveGoogleApiConfig();
        toast("Konfigurasi Google API dikosongkan.");
      });
    }
    el.btnRefreshGps.addEventListener("click", fetchGps);
    if (el.btnClearCustomAddress) {
      el.btnClearCustomAddress.addEventListener("click", () => {
        setLockedCustomAddress("");
        syncNearbySelectedHighlight();
        setNearbyStatus("Alamat dikosongkan. Gunakan Cari Alamat atau Ambil GPS, lalu tekan Terapkan.");
        toast("Alamat dikosongkan. Tekan Terapkan untuk menyimpan.");
      });
    }
    if (el.btnClearCustomCoords) {
      el.btnClearCustomCoords.addEventListener("click", () => {
        setLockedCustomCoords("");
        toast("Koordinat GPS dikosongkan. Tekan Terapkan untuk menyimpan.");
      });
    }
    [
      [el.inputCustomAddress, () => lockedCustomAddress],
      [el.inputCustomCoords, () => lockedCustomCoords]
    ].forEach(([node, getter]) => {
      if (!node) return;
      node.readOnly = true;
      ["beforeinput", "paste", "cut", "drop"].forEach((evt) => {
        node.addEventListener(evt, (ev) => ev.preventDefault());
      });
      node.addEventListener("input", () => {
        const expected = getter();
        if (node.value !== expected) node.value = expected;
      });
    });
    if (el.btnFindNearbyAddress) {
      el.btnFindNearbyAddress.addEventListener("click", findNearbyAddresses);
    }
    if (el.btnToggleNearbyResults) {
      el.btnToggleNearbyResults.addEventListener("click", () => {
        const isOpen = el.btnToggleNearbyResults.getAttribute("aria-expanded") === "true";
        setNearbyResultsExpanded(!isOpen);
      });
    }
    if (el.inputAddressSearch) {
      el.inputAddressSearch.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          findNearbyAddresses();
        }
      });
    }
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

    // Lifecycle & sync events
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        if (photoMediaStream) {
          resumePhotoCamOnVisible = true;
          stopPhotoCameraStream(false);
        }
      } else if (document.visibilityState === "visible") {
        if (resumePhotoCamOnVisible && currentTab === "photo" && !isRecording) {
          resumePhotoCamOnVisible = false;
          startPhotoCameraStream(true);
        }
      }
    });
    window.addEventListener("pagehide", () => {
      stopPhotoCameraStream(false);
      if (!isRecording) stopCameraStream();
    });

    window.WDHSync.onChange(() => { refreshLiveMetaCache(); refreshStatusAndHistory(); });
    window.addEventListener("pageshow", () => {
      window.WDHWatermark.ensureCustomTopLogoLoaded(true);
      refreshRecentPhotos();
      refreshStatusAndHistory();
      if (Date.now() >= allowNativeExitUntil) armBackGuard();
    });
    window.addEventListener("storage", (ev) => {
      if (ev.key === PERSON_STORAGE_KEY && document.activeElement !== el.inputPersonName) {
        el.inputPersonName.value = (localStorage.getItem(PERSON_STORAGE_KEY) || "").trim();
        refreshLiveMetaCache();
        refreshStatusAndHistory();
      }
      if (ev.key === window.WDHWatermark.KEYS.customArea && document.activeElement !== el.inputAreaCustom) {
        setAreaValue(localStorage.getItem(window.WDHWatermark.KEYS.customArea) || "");
        syncHudMetaFromMain();
      }
      if (ev.key === window.WDHWatermark.KEYS.customTopLogo || ev.key === window.WDHWatermark.KEYS.showTopLogo) {
        window.WDHWatermark.ensureCustomTopLogoLoaded(true);
        refreshLiveMetaCache();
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
        ? "Rekaman video masih berjalan. Yakin ingin keluar dari SATURN CAM?"
        : "Yakin ingin keluar dari SATURN CAM?";
    }
    el.exitConfirmModal.hidden = false;
  }

  function closeExitConfirm() {
    el.exitConfirmModal.hidden = true;
  }

  function handleBackAction() {
    if (!el.photoResultOverlay.hidden) {
      return;
    }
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
    if (el.hudCustomRow && !el.hudCustomRow.hidden) {
      el.hudCustomRow.hidden = true;
      el.hudCustomAreaInput.hidden = true;
      el.hudCustomNoteInput.hidden = true;
      return;
    }
    if (photoMediaStream) {
      if (photoOrientMode === "landscape") {
        setPhotoOrientationMode("portrait");
        return;
      }
      stopPhotoCameraStream(true, false);
      return;
    }
    if (isRecentSelectMode) {
      exitRecentSelectMode();
      return;
    }
    if (mediaStream && currentTab === "video") {
      if (isRecording) {
        toast("Hentikan rekaman dulu sebelum keluar dari kamera video.", 2400);
        return;
      }
      if (videoOrientMode === "landscape") {
        setVideoOrientationMode("portrait");
        return;
      }
      stopCameraStream();
      return;
    }
    if (currentTab !== "photo") {
      switchTab("photo");
      if (isRecording) toast("Rekaman masih berjalan di tab Video.");
      return;
    }
    openExitConfirm();
  }

  function performExitApp() {
    stopPhotoCameraStream(true);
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
      navigator.serviceWorker.register("./sw.js?v=20261230-2-r15").catch(() => {});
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

/* === V2-r15 (build 20261230-2-r15): Second-Tick Hook & Auto-Rotation === */
(function initV2R5RuntimeHooks() {
  const BUILD_TAG = "20261230-2-r15";
  window.__SATURN_BUILD__ = BUILD_TAG;

  window.__SATURN_OFFSCREEN_CACHE__ = {
    enabled: typeof OffscreenCanvas !== "undefined",
    lastTickSecond: -1,
    version: BUILD_TAG
  };

  let tickTimer = null;
  function alignSecondTick() {
    if (tickTimer) {
      clearTimeout(tickTimer);
      tickTimer = null;
    }
    if (document.visibilityState === "hidden") return;
    const now = Date.now();
    const sec = Math.floor(now / 1000);
    if (sec !== window.__SATURN_OFFSCREEN_CACHE__.lastTickSecond) {
      window.__SATURN_OFFSCREEN_CACHE__.lastTickSecond = sec;
      document.dispatchEvent(new CustomEvent("saturn:second-tick", { detail: { timestamp: now, second: sec } }));
    }
    const delay = 1000 - (now % 1000) + 5;
    tickTimer = setTimeout(alignSecondTick, delay);
  }

  let currentAngle = 0;
  let currentMode = "portrait";
  let lockedTiltDeg = 0;
  let lastUiCounterDeg = null;

  function normalizeAngle(deg) {
    const n = ((Number(deg) || 0) % 360 + 360) % 360;
    if (n === 90) return 90;
    if (n === 270) return -90;
    if (n === 180) return 180;
    return 0;
  }

  function applyOrientationState(angle, mode, uiCounterDeg) {
    if (
      angle === currentAngle &&
      mode === currentMode &&
      uiCounterDeg === lastUiCounterDeg &&
      window.__SATURN_ORIENTATION__
    ) {
      return;
    }
    currentAngle = angle;
    currentMode = mode;
    lastUiCounterDeg = uiCounterDeg;

    document.documentElement.style.setProperty("--saturn-rot-deg", uiCounterDeg + "deg");
    document.body.classList.toggle("is-landscape", mode === "landscape");
    document.body.classList.toggle("is-portrait", mode === "portrait");

    window.__SATURN_ORIENTATION__ = {
      angle,
      mode,
      uiCounterDeg,
      updatedAt: Date.now()
    };
    document.dispatchEvent(
      new CustomEvent("saturn:orientation-change", { detail: window.__SATURN_ORIENTATION__ })
    );
  }

  function detectFromScreenOrWindow() {
    let angle = 0;
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === "number") {
      angle = normalizeAngle(window.screen.orientation.angle);
    } else if (typeof window.orientation === "number") {
      angle = normalizeAngle(window.orientation);
    } else {
      angle = window.innerWidth > window.innerHeight ? 90 : 0;
    }
    const isViewportLandscape = window.innerWidth > window.innerHeight || Math.abs(angle) === 90;
    const mode = isViewportLandscape ? "landscape" : "portrait";
    const uiCounterDeg = mode === "landscape" ? 0 : lockedTiltDeg;
    applyOrientationState(angle, mode, uiCounterDeg);
  }

  function onDeviceMotion(ev) {
    const g = ev && ev.accelerationIncludingGravity;
    if (!g || typeof g.x !== "number" || typeof g.y !== "number") return;
    if (window.innerWidth > window.innerHeight) {
      if (lockedTiltDeg !== 0) {
        lockedTiltDeg = 0;
        detectFromScreenOrWindow();
      }
      return;
    }
    const planar = Math.hypot(g.x, g.y);
    if (planar < 5.5) return;

    let nextTilt = lockedTiltDeg;
    if (Math.abs(g.x) > Math.abs(g.y) * 1.45) {
      nextTilt = g.x > 0 ? 90 : -90;
    } else if (Math.abs(g.y) > Math.abs(g.x) * 1.45) {
      nextTilt = 0;
    }
    if (nextTilt !== lockedTiltDeg) {
      lockedTiltDeg = nextTilt;
      detectFromScreenOrWindow();
    }
  }

  function boot() {
    alignSecondTick();
    document.addEventListener("visibilitychange", alignSecondTick);

    detectFromScreenOrWindow();
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === "function") {
      window.screen.orientation.addEventListener("change", () => {
        lockedTiltDeg = 0;
        detectFromScreenOrWindow();
      });
    }
    window.addEventListener("orientationchange", () => {
      lockedTiltDeg = 0;
      detectFromScreenOrWindow();
    });
    window.addEventListener("resize", detectFromScreenOrWindow);
    if ("DeviceMotionEvent" in window && typeof window.DeviceMotionEvent.requestPermission !== "function") {
      window.addEventListener("devicemotion", onDeviceMotion, { passive: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
