"use strict";

const TARGET_LANGUAGES = [
  { code: "ar", name: "🇸🇦 العربية" },
  { code: "en", name: "🇬🇧 English" },
  { code: "fr", name: "🇫🇷 Français" },
  { code: "es", name: "🇪🇸 Español" },
  { code: "de", name: "🇩🇪 Deutsch" },
  { code: "it", name: "🇮🇹 Italiano" },
  { code: "pt", name: "🇧🇷 Português" },
  { code: "ru", name: "🇷🇺 Русский" },
  { code: "tr", name: "🇹🇷 Türkçe" },
  { code: "nl", name: "🇳🇱 Nederlands" },
  { code: "pl", name: "🇵🇱 Polski" },
  { code: "sv", name: "🇸🇪 Svenska" },
  { code: "no", name: "🇳🇴 Norsk" },
  { code: "da", name: "🇩🇰 Dansk" },
  { code: "fi", name: "🇫🇮 Suomi" },
  { code: "cs", name: "🇨🇿 Čeština" },
  { code: "sk", name: "🇸🇰 Slovenčina" },
  { code: "hu", name: "🇭🇺 Magyar" },
  { code: "ro", name: "🇷🇴 Română" },
  { code: "el", name: "🇬🇷 Ελληνικά" },
  { code: "uk", name: "🇺🇦 Українська" },
  { code: "bg", name: "🇧🇬 Български" },
  { code: "hr", name: "🇭🇷 Hrvatski" },
  { code: "sr", name: "🇷🇸 Српски" },
  { code: "he", name: "🇮🇱 עברית" },
  { code: "fa", name: "🇮🇷 فارسی" },
  { code: "ur", name: "🇵🇰 اردو" },
  { code: "hi", name: "🇮🇳 हिन्दी" },
  { code: "bn", name: "🇧🇩 বাংলা" },
  { code: "th", name: "🇹🇭 ภาษาไทย" },
  { code: "vi", name: "🇻🇳 Tiếng Việt" },
  { code: "id", name: "🇮🇩 Bahasa Indonesia" },
  { code: "ms", name: "🇲🇾 Bahasa Melayu" },
  { code: "tl", name: "🇵🇭 Filipino" },
  { code: "ja", name: "🇯🇵 日本語" },
  { code: "ko", name: "🇰🇷 한국어" },
  { code: "zh-cn", name: "🇨🇳 中文(简体)" },
  { code: "zh-tw", name: "🇹🇼 中文(繁體)" },
  { code: "mn", name: "🇲🇳 Монгол" },
  { code: "az", name: "🇦🇿 Azərbaycan" },
  { code: "ka", name: "🇬🇪 ქართული" },
  { code: "kk", name: "🇰🇿 Қазақша" },
  { code: "sw", name: "🇰🇪 Kiswahili" },
  { code: "af", name: "🇿🇦 Afrikaans" },
  { code: "sq", name: "🇦🇱 Shqip" },
  { code: "hy", name: "🇦🇲 Հայերեն" },
  { code: "be", name: "🇧🇾 Беларуская" },
  { code: "ca", name: "🏳️ Català" },
  { code: "et", name: "🇪🇪 Eesti" },
  { code: "gl", name: "🏳️ Galego" },
  { code: "is", name: "🇮🇸 Íslenska" },
  { code: "lv", name: "🇱🇻 Latviešu" },
  { code: "lt", name: "🇱🇹 Lietuvių" },
  { code: "mk", name: "🇲🇰 Македонски" },
  { code: "mt", name: "🇲🇹 Malti" },
  { code: "sl", name: "🇸🇮 Slovenščina" },
];

const $ = (id) => document.getElementById(id);

const enabledToggle = $("enabledToggle");
const targetLangSel = $("targetLang");
const sourceLangSel = $("sourceLang");
const modeSel = $("mode");
const textColorPicker = $("textColor");
const textColorHex = $("textColorHex");
const bgColorPicker = $("bgColorPicker");
const bgOpacitySlider = $("bgOpacity");
const bgOpacityVal = $("bgOpacityVal");
const fontSizeSlider = $("fontSize");
const fontSizeVal = $("fontSizeVal");
const btnTranslate = $("btnTranslate");
const btnClear = $("btnClear");
const statusMsg = $("statusMsg");

function buildTargetLangSelect() {
  TARGET_LANGUAGES.forEach(({ code, name }) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = name;
    targetLangSel.appendChild(opt);
  });
}

function showStatus(msg, type = "info", duration = 3000) {
  statusMsg.textContent = msg;
  statusMsg.className = `status ${type}`;
  statusMsg.classList.remove("hidden");
  if (duration > 0) setTimeout(() => statusMsg.classList.add("hidden"), duration);
}

function buildBgColor(hex, opacity) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity / 100})`;
}

function saveSettings() {
  const bgColor = buildBgColor(bgColorPicker.value, parseInt(bgOpacitySlider.value));
  chrome.storage.sync.set({
    enabled: enabledToggle.checked,
    targetLang: targetLangSel.value,
    sourceLang: sourceLangSel.value,
    mode: modeSel.value,
    textColor: textColorPicker.value,
    bgColor,
    fontSize: fontSizeSlider.value,
  });
}

function loadSettings() {
  chrome.storage.sync.get(
    {
      enabled: true,
      targetLang: "ar",
      sourceLang: "auto",
      mode: "auto",
      textColor: "#ffffff",
      bgColor: "rgba(0,0,0,0.75)",
      fontSize: "13",
    },
    (data) => {
      enabledToggle.checked = data.enabled;
      targetLangSel.value = data.targetLang;
      sourceLangSel.value = data.sourceLang;
      modeSel.value = data.mode;
      textColorPicker.value = data.textColor;
      textColorHex.textContent = data.textColor;
      fontSizeSlider.value = data.fontSize;
      fontSizeVal.textContent = `${data.fontSize}px`;

      const match = data.bgColor.match(/rgba?\((\d+),(\d+),(\d+),?([\d.]+)?\)/);
      if (match) {
        const r = parseInt(match[1]).toString(16).padStart(2, "0");
        const g = parseInt(match[2]).toString(16).padStart(2, "0");
        const b = parseInt(match[3]).toString(16).padStart(2, "0");
        bgColorPicker.value = `#${r}${g}${b}`;
        const opacity = Math.round((parseFloat(match[4] ?? "0.75")) * 100);
        bgOpacitySlider.value = opacity;
        bgOpacityVal.textContent = `${opacity}%`;
      }
    }
  );
}

function setupListeners() {
  [enabledToggle, targetLangSel, sourceLangSel, modeSel, textColorPicker, bgColorPicker, bgOpacitySlider, fontSizeSlider]
    .forEach((el) => el.addEventListener("change", saveSettings));

  textColorPicker.addEventListener("input", () => {
    textColorHex.textContent = textColorPicker.value;
    saveSettings();
  });

  bgOpacitySlider.addEventListener("input", () => {
    bgOpacityVal.textContent = `${bgOpacitySlider.value}%`;
    saveSettings();
  });

  fontSizeSlider.addEventListener("input", () => {
    fontSizeVal.textContent = `${fontSizeSlider.value}px`;
    saveSettings();
  });

  document.querySelectorAll(".preset").forEach((el) => {
    el.addEventListener("click", () => {
      textColorPicker.value = el.dataset.color;
      textColorHex.textContent = el.dataset.color;
      saveSettings();
    });
  });

  btnTranslate.addEventListener("click", async () => {
    showStatus("⏳ جارٍ الترجمة...", "info", 0);
    btnTranslate.disabled = true;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { type: "TRANSLATE_NOW" });
      showStatus("✅ تم إرسال أمر الترجمة!", "success");
    } catch {
      showStatus("❌ أعد تحميل الصفحة ثم حاول مرة أخرى", "error");
    } finally {
      btnTranslate.disabled = false;
    }
  });

  btnClear.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { type: "CLEAR_OVERLAYS" });
      showStatus("✅ تم مسح الترجمات", "success");
    } catch {
      showStatus("❌ تعذّر التواصل مع الصفحة", "error");
    }
  });
}

buildTargetLangSelect();
loadSettings();
setupListeners();
