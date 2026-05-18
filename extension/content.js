/**
 * Manga Auto Translator — Content Script
 * Floating button on page + Image/Full Page modes
 */

const OVERLAY_WRAP_CLASS = "manga-translator-wrap";
const FLOAT_BTN_ID = "manga-translator-fab";

// Backend URL is injected at download time — do not change this line format
const BACKEND_URL = "{{BACKEND_URL}}";

let CONFIG = {
  targetLang: "ar",
  sourceLang: "auto",
  textColor: "#ffffff",
  bgColor: "rgba(0,0,0,0.75)",
  fontSize: "13",
  enabled: true,
  mode: "auto",
};

let isProcessing = false;
let processedImages = new WeakSet();

// ─────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────
async function loadConfig() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(CONFIG, (stored) => {
      Object.assign(CONFIG, stored);
      resolve();
    });
  });
}

// ─────────────────────────────────────────────
// Floating Action Button
// ─────────────────────────────────────────────
function injectFloatingButton() {
  if (document.getElementById(FLOAT_BTN_ID)) return;

  const fab = document.createElement("div");
  fab.id = FLOAT_BTN_ID;
  fab.innerHTML = `
    <div id="manga-fab-inner">
      <button id="manga-fab-translate" title="ترجم الصفحة">
        <span id="manga-fab-icon">📖</span>
        <span id="manga-fab-label">ترجم</span>
      </button>
      <button id="manga-fab-clear" title="مسح الترجمات" style="display:none">✕</button>
    </div>
    <div id="manga-fab-status"></div>
  `;

  const style = document.createElement("style");
  style.textContent = `
    #manga-translator-fab {
      position: fixed;
      bottom: 28px;
      left: 28px;
      z-index: 2147483647;
      font-family: 'Segoe UI', Arial, sans-serif;
      user-select: none;
    }
    #manga-fab-inner {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    #manga-fab-translate {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 10px 18px;
      background: linear-gradient(135deg, #7c3aed, #6d28d9);
      color: #fff;
      border: none;
      border-radius: 50px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 18px rgba(109,40,217,0.55);
      transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
      outline: none;
      white-space: nowrap;
    }
    #manga-fab-translate:hover {
      background: linear-gradient(135deg, #8b5cf6, #7c3aed);
      transform: translateY(-2px);
      box-shadow: 0 6px 22px rgba(109,40,217,0.7);
    }
    #manga-fab-translate:active { transform: scale(0.96); }
    #manga-fab-translate:disabled {
      background: linear-gradient(135deg, #4c2d8f, #3b1e6e);
      cursor: not-allowed;
      transform: none;
    }
    #manga-fab-clear {
      width: 36px;
      height: 36px;
      background: rgba(30,30,40,0.85);
      color: #aaa;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 50%;
      font-size: 14px;
      cursor: pointer;
      display: flex !important;
      align-items: center;
      justify-content: center;
      transition: background 0.15s, color 0.15s;
      outline: none;
    }
    #manga-fab-clear:hover { background: rgba(220,50,50,0.75); color: #fff; }
    #manga-fab-status {
      margin-top: 7px;
      font-size: 12px;
      color: #fff;
      background: rgba(20,20,30,0.82);
      border-radius: 8px;
      padding: 0;
      max-width: 0;
      overflow: hidden;
      white-space: nowrap;
      transition: max-width 0.3s, padding 0.3s;
      backdrop-filter: blur(4px);
    }
    #manga-fab-status.visible {
      max-width: 260px;
      padding: 5px 12px;
    }
    @keyframes manga-spin {
      from { transform: rotate(0deg); } to { transform: rotate(360deg); }
    }
    .manga-fab-spinning { animation: manga-spin 0.9s linear infinite; display: inline-block; }
  `;
  document.head.appendChild(style);
  document.body.appendChild(fab);

  // Drag support
  let dragging = false, startX = 0, startY = 0, origLeft = 0, origBottom = 0;
  fab.addEventListener("mousedown", (e) => {
    if (e.target.tagName === "BUTTON" || e.target.closest("button")) return;
    dragging = true;
    startX = e.clientX; startY = e.clientY;
    origLeft = parseInt(fab.style.left || "28");
    origBottom = parseInt(fab.style.bottom || "28");
    e.preventDefault();
  });
  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    fab.style.left = Math.max(8, origLeft + (e.clientX - startX)) + "px";
    fab.style.bottom = Math.max(8, origBottom - (e.clientY - startY)) + "px";
  });
  document.addEventListener("mouseup", () => { dragging = false; });

  // Buttons
  document.getElementById("manga-fab-translate").addEventListener("click", () => {
    runTranslation();
  });
  document.getElementById("manga-fab-clear").addEventListener("click", () => {
    removeOldOverlays();
    processedImages = new WeakSet();
    setFabStatus("", false);
    document.getElementById("manga-fab-clear").style.display = "none";
    document.getElementById("manga-fab-label").textContent = "ترجم";
    document.getElementById("manga-fab-icon").textContent = "📖";
    document.getElementById("manga-fab-icon").classList.remove("manga-fab-spinning");
  });
}

function setFabStatus(msg, spinning = false) {
  const status = document.getElementById("manga-fab-status");
  const icon = document.getElementById("manga-fab-icon");
  if (!status) return;
  if (msg) {
    status.textContent = msg;
    status.classList.add("visible");
  } else {
    status.textContent = "";
    status.classList.remove("visible");
  }
  if (icon) {
    if (spinning) {
      icon.textContent = "⟳";
      icon.classList.add("manga-fab-spinning");
    } else {
      icon.classList.remove("manga-fab-spinning");
    }
  }
}

function setFabLoading(loading) {
  const btn = document.getElementById("manga-fab-translate");
  const label = document.getElementById("manga-fab-label");
  const icon = document.getElementById("manga-fab-icon");
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    label.textContent = "جارٍ...";
    icon.textContent = "⟳";
    icon.classList.add("manga-fab-spinning");
  } else {
    label.textContent = "ترجم";
    icon.classList.remove("manga-fab-spinning");
    icon.textContent = "📖";
  }
}

// ─────────────────────────────────────────────
// Mode Detection
// ─────────────────────────────────────────────
function getMangaImages() {
  const imgs = Array.from(document.querySelectorAll("img"));
  return imgs.filter((img) => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    return w > 200 && h > 200;
  });
}

function detectMode() {
  const images = getMangaImages();
  if (images.length === 0) return null;

  const sorted = images
    .map((img) => ({ img, rect: img.getBoundingClientRect() }))
    .sort((a, b) => a.rect.top - b.rect.top);

  let verticalStack = 0;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].rect;
    const curr = sorted[i].rect;
    const gap = curr.top - prev.bottom;
    if (gap >= -10 && gap < 80) verticalStack++;
  }

  const isScrollPage = document.body.scrollHeight > window.innerHeight * 2;
  const isManhwa = verticalStack >= Math.max(1, images.length - 2) && images.length > 1;

  if (CONFIG.mode === "image") return "image";
  if (CONFIG.mode === "page") return "page";

  return isManhwa || (isScrollPage && images.length <= 3) ? "page" : "image";
}

// ─────────────────────────────────────────────
// Image fetch via background (bypass CORS)
// ─────────────────────────────────────────────
function fetchImageBase64(url) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: "FETCH_IMAGE", url }, (resp) => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      if (resp && resp.success) resolve(resp.base64);
      else reject(new Error(resp?.error || "Fetch failed"));
    });
  });
}

// ─────────────────────────────────────────────
// Image to base64 (CORS-safe)
// ─────────────────────────────────────────────
async function imageToBase64(img) {
  try {
    return await fetchImageBase64(img.src);
  } catch {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.88).split(",")[1];
  }
}

// ─────────────────────────────────────────────
// API Calls
// ─────────────────────────────────────────────
async function callBackend(endpoint, body) {
  const url = `${BACKEND_URL}/api/${endpoint}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ─────────────────────────────────────────────
// Overlay Helpers
// ─────────────────────────────────────────────
function removeOldOverlays() {
  document.querySelectorAll(`.${OVERLAY_WRAP_CLASS}`).forEach((el) => el.remove());
}

function isRTL(lang) {
  return ["ar", "he", "fa", "ur"].includes(lang);
}

function createRegionDiv(region, scaleX, scaleY) {
  const div = document.createElement("div");
  const rtl = isRTL(CONFIG.targetLang);

  div.style.cssText = `
    position: absolute;
    left: ${Math.round(region.x * scaleX)}px;
    top: ${Math.round(region.y * scaleY)}px;
    width: ${Math.round(region.width * scaleX)}px;
    min-height: ${Math.round(region.height * scaleY)}px;
    background: ${CONFIG.bgColor};
    color: ${CONFIG.textColor};
    font-size: ${CONFIG.fontSize}px;
    font-family: 'Segoe UI', Arial, 'Noto Sans Arabic', sans-serif;
    font-weight: 600;
    line-height: 1.35;
    text-align: center;
    direction: ${rtl ? "rtl" : "ltr"};
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 3px 4px;
    box-sizing: border-box;
    word-break: break-word;
    overflow: hidden;
    border-radius: 3px;
    pointer-events: none;
    z-index: 99999;
    text-shadow: 0 1px 2px rgba(0,0,0,0.8);
  `;
  div.textContent = region.text;
  return div;
}

// ─────────────────────────────────────────────
// Mode A — Image by Image
// ─────────────────────────────────────────────
async function processImageMode(images) {
  let translated = 0;
  for (const img of images) {
    if (processedImages.has(img)) continue;
    processedImages.add(img);

    try {
      setFabStatus(`⏳ معالجة صورة ${translated + 1} / ${images.length}...`, true);
      const base64 = await imageToBase64(img);
      const data = await callBackend("translate-image", {
        image_base64: base64,
        source_lang: CONFIG.sourceLang,
        target_lang: CONFIG.targetLang,
      });

      if (!data.success || !data.regions?.length) continue;
      overlayOnImage(img, data.regions, data.image_width, data.image_height);
      translated++;
    } catch (err) {
      console.warn("[MangaTranslator] Image failed:", err.message);
    }
  }
  return translated;
}

function overlayOnImage(img, regions, imgW, imgH) {
  const rect = img.getBoundingClientRect();
  const scaleX = rect.width / (imgW || img.naturalWidth || rect.width);
  const scaleY = rect.height / (imgH || img.naturalHeight || rect.height);

  const wrap = document.createElement("div");
  wrap.className = OVERLAY_WRAP_CLASS;
  wrap.style.cssText = `
    position: absolute;
    top: ${rect.top + window.scrollY}px;
    left: ${rect.left + window.scrollX}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    pointer-events: none;
    z-index: 99998;
  `;

  for (const region of regions) {
    if (!region.text?.trim()) continue;
    wrap.appendChild(createRegionDiv(region, scaleX, scaleY));
  }
  document.body.appendChild(wrap);

  const reposition = () => {
    const r = img.getBoundingClientRect();
    wrap.style.top = `${r.top + window.scrollY}px`;
    wrap.style.left = `${r.left + window.scrollX}px`;
  };
  window.addEventListener("resize", reposition);
}

// ─────────────────────────────────────────────
// Mode B — Full Page Capture
// ─────────────────────────────────────────────
async function processFullPageMode() {
  setFabStatus("📸 جارٍ التقاط الصفحة...", true);

  const canvas = await html2canvas(document.body, {
    scale: Math.min(window.devicePixelRatio, 2),
    useCORS: true,
    allowTaint: true,
    logging: false,
    x: window.scrollX,
    y: window.scrollY,
    width: window.innerWidth,
    height: window.innerHeight,
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
  });

  setFabStatus("🔍 جارٍ تحليل النص...", true);
  const base64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];

  const data = await callBackend("translate-page", {
    image_base64: base64,
    source_lang: CONFIG.sourceLang,
    target_lang: CONFIG.targetLang,
  });

  if (!data.success || !data.regions?.length) return 0;
  overlayOnPage(data.regions, data.page_width, data.page_height);
  return data.regions.length;
}

function overlayOnPage(regions, pageW, pageH) {
  removeOldOverlays();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scaleX = vw / (pageW || vw);
  const scaleY = vh / (pageH || vh);

  const wrap = document.createElement("div");
  wrap.className = OVERLAY_WRAP_CLASS;
  wrap.style.cssText = `
    position: fixed;
    top: 0; left: 0;
    width: ${vw}px;
    height: ${vh}px;
    pointer-events: none;
    z-index: 99998;
  `;

  for (const region of regions) {
    if (!region.text?.trim()) continue;
    wrap.appendChild(createRegionDiv(region, scaleX, scaleY));
  }
  document.body.appendChild(wrap);
}

// ─────────────────────────────────────────────
// Main translation runner (called by FAB + popup)
// ─────────────────────────────────────────────
async function runTranslation() {
  if (isProcessing) return;
  isProcessing = true;
  removeOldOverlays();
  processedImages = new WeakSet();

  setFabLoading(true);
  setFabStatus("🔄 جارٍ التهيئة...", true);

  try {
    await loadConfig();
    if (!CONFIG.enabled) {
      setFabStatus("❌ الترجمة معطّلة من الإعدادات", false);
      setTimeout(() => setFabStatus(""), 3000);
      return;
    }

    const mode = detectMode();
    if (!mode) {
      setFabStatus("⚠️ لم يتم العثور على صور مانغا", false);
      setTimeout(() => setFabStatus(""), 3000);
      return;
    }

    let count = 0;
    if (mode === "image") {
      count = await processImageMode(getMangaImages());
    } else {
      try {
        count = await processFullPageMode();
      } catch (err) {
        console.warn("[MangaTranslator] Full page fallback:", err.message);
        setFabStatus("↩️ جارٍ المحاولة بوضع الصورة...", true);
        count = await processImageMode(getMangaImages());
      }
    }

    if (count > 0) {
      setFabStatus(`✅ تمت ترجمة ${count} منطقة!`, false);
      document.getElementById("manga-fab-clear").style.display = "flex";
      setTimeout(() => setFabStatus(""), 4000);
    } else {
      setFabStatus("⚠️ لم يُعثر على نص للترجمة", false);
      setTimeout(() => setFabStatus(""), 4000);
    }
  } catch (err) {
    setFabStatus("❌ خطأ: " + err.message, false);
    setTimeout(() => setFabStatus(""), 5000);
  } finally {
    setFabLoading(false);
    isProcessing = false;
  }
}

// ─────────────────────────────────────────────
// Listen for popup messages
// ─────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "TRANSLATE_NOW") runTranslation();
  if (msg.type === "CLEAR_OVERLAYS") {
    removeOldOverlays();
    processedImages = new WeakSet();
    setFabStatus("", false);
    const clearBtn = document.getElementById("manga-fab-clear");
    if (clearBtn) clearBtn.style.display = "none";
  }
});

// ─────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────
function init() {
  injectFloatingButton();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// SPA navigation detection
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    processedImages = new WeakSet();
    removeOldOverlays();
    setTimeout(init, 1500);
  }
}).observe(document.body, { childList: true, subtree: true });
