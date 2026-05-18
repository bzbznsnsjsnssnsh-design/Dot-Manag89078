/**
 * Manga Auto Translator — Content Script
 * Supports: Image Mode (separate panels) + Full Page Mode (manhwa scroll)
 */

const OVERLAY_CLASS = "manga-translator-overlay";
const OVERLAY_WRAP_CLASS = "manga-translator-wrap";

let CONFIG = {
  backendUrl: "",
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

  // Check if images are vertically stacked (manhwa)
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

  const isScrollPage =
    document.body.scrollHeight > window.innerHeight * 2;
  const isManhwa =
    verticalStack >= Math.max(1, images.length - 2) && images.length > 1;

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
      if (resp.success) resolve(resp.base64);
      else reject(new Error(resp.error));
    });
  });
}

// ─────────────────────────────────────────────
// Draw image to canvas → base64 (same-origin fallback)
// ─────────────────────────────────────────────
async function imageToBase64(img) {
  try {
    return await fetchImageBase64(img.src);
  } catch {
    // fallback: canvas draw (works for same-origin)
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
  const url = `${CONFIG.backendUrl}/api/${endpoint}`;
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
  document
    .querySelectorAll(`.${OVERLAY_WRAP_CLASS}`)
    .forEach((el) => el.remove());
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
  for (const img of images) {
    if (processedImages.has(img)) continue;
    processedImages.add(img);

    try {
      const base64 = await imageToBase64(img);

      const data = await callBackend("translate-image", {
        image_base64: base64,
        source_lang: CONFIG.sourceLang,
        target_lang: CONFIG.targetLang,
      });

      if (!data.success || !data.regions?.length) continue;

      overlayOnImage(img, data.regions, data.image_width, data.image_height);
    } catch (err) {
      console.warn("[MangaTranslator] Image failed:", err.message);
    }
  }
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

  // Re-position on resize
  const reposition = () => {
    const r = img.getBoundingClientRect();
    wrap.style.top = `${r.top + window.scrollY}px`;
    wrap.style.left = `${r.left + window.scrollX}px`;
  };
  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition);
}

// ─────────────────────────────────────────────
// Mode B — Full Page Capture
// ─────────────────────────────────────────────
async function processFullPageMode() {
  // Capture viewport using html2canvas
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

  const base64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];

  const data = await callBackend("translate-page", {
    image_base64: base64,
    source_lang: CONFIG.sourceLang,
    target_lang: CONFIG.targetLang,
  });

  if (!data.success || !data.regions?.length) return;

  overlayOnPage(data.regions, data.page_width, data.page_height);
}

function overlayOnPage(regions, pageW, pageH) {
  removeOldOverlays();

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scaleX = vw / (pageW || vw);
  const scaleY = vh / (pageH || vh);

  const wrap = document.createElement("div");
  wrap.className = `${OVERLAY_WRAP_CLASS} ${OVERLAY_CLASS}`;
  wrap.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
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
// Main
// ─────────────────────────────────────────────
async function run() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    await loadConfig();

    if (!CONFIG.enabled) return;
    if (!CONFIG.backendUrl) {
      console.warn(
        "[MangaTranslator] No backend URL set. Open the extension popup and enter your server URL."
      );
      return;
    }

    const mode = detectMode();
    if (!mode) return;

    console.log(`[MangaTranslator] Mode: ${mode.toUpperCase()}`);

    if (mode === "image") {
      await processImageMode(getMangaImages());
    } else {
      try {
        await processFullPageMode();
      } catch (err) {
        console.warn(
          "[MangaTranslator] Full page failed, fallback to image mode:",
          err.message
        );
        await processImageMode(getMangaImages());
      }
    }
  } finally {
    isProcessing = false;
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "TRANSLATE_NOW") {
    removeOldOverlays();
    processedImages = new WeakSet();
    run();
  }
  if (msg.type === "CLEAR_OVERLAYS") {
    removeOldOverlays();
  }
});

// Auto-run when page loads (with small delay for dynamic sites)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => setTimeout(run, 1500));
} else {
  setTimeout(run, 1500);
}

// Re-run on SPA navigation
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    processedImages = new WeakSet();
    removeOldOverlays();
    setTimeout(run, 2000);
  }
}).observe(document.body, { childList: true, subtree: true });
