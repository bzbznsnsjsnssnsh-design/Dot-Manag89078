import { Router } from "express";
import { performOCR } from "../services/ocr";
import { translateBatch } from "../services/translation";
import type { TextRegion } from "../services/ocr";

const router = Router();

interface TranslateImageBody {
  image_base64: string;
  source_lang?: string;
  target_lang?: string;
}

interface TranslatePageBody {
  image_base64: string;
  source_lang?: string;
  target_lang?: string;
}

function base64ToBuffer(base64: string): Buffer {
  const clean = base64.replace(/^data:image\/[a-z]+;base64,/, "");
  return Buffer.from(clean, "base64");
}

async function processImageTranslation(
  imageBuffer: Buffer,
  sourceLang: string,
  targetLang: string
): Promise<{ regions: TextRegion[]; pageWidth: number; pageHeight: number }> {
  const ocr = await performOCR(imageBuffer, sourceLang);

  const regionTexts = ocr.regions.map((r) => r.text);
  const translated = await translateBatch(regionTexts, sourceLang, targetLang);

  const translatedRegions: TextRegion[] = ocr.regions.map((r, i) => ({
    ...r,
    text: translated[i] ?? r.text,
  }));

  return {
    regions: translatedRegions,
    pageWidth: ocr.imageWidth,
    pageHeight: ocr.imageHeight,
  };
}

router.post(
  "/translate-image",
  async (req, res): Promise<void> => {
    const { image_base64, source_lang = "auto", target_lang = "ar" } =
      req.body as TranslateImageBody;

    if (!image_base64) {
      res.status(400).json({ success: false, error: "image_base64 is required" });
      return;
    }

    try {
      const buffer = base64ToBuffer(image_base64);
      const result = await processImageTranslation(buffer, source_lang, target_lang);

      res.json({
        success: true,
        regions: result.regions,
        image_width: result.pageWidth,
        image_height: result.pageHeight,
      });
    } catch (err) {
      req.log.error({ err }, "translate-image failed");
      res.status(500).json({ success: false, error: "Translation failed" });
    }
  }
);

router.post(
  "/translate-page",
  async (req, res): Promise<void> => {
    const { image_base64, source_lang = "auto", target_lang = "ar" } =
      req.body as TranslatePageBody;

    if (!image_base64) {
      res.status(400).json({ success: false, error: "image_base64 is required" });
      return;
    }

    try {
      const buffer = base64ToBuffer(image_base64);
      const result = await processImageTranslation(buffer, source_lang, target_lang);

      res.json({
        success: true,
        regions: result.regions,
        page_width: result.pageWidth,
        page_height: result.pageHeight,
      });
    } catch (err) {
      req.log.error({ err }, "translate-page failed");
      res.status(500).json({ success: false, error: "Translation failed" });
    }
  }
);

router.get("/languages", (_req, res): void => {
  res.json({
    success: true,
    target_languages: [
      { code: "ar", name: "العربية", dir: "rtl" },
      { code: "en", name: "English", dir: "ltr" },
      { code: "fr", name: "Français", dir: "ltr" },
      { code: "es", name: "Español", dir: "ltr" },
      { code: "de", name: "Deutsch", dir: "ltr" },
      { code: "it", name: "Italiano", dir: "ltr" },
      { code: "pt", name: "Português", dir: "ltr" },
      { code: "ru", name: "Русский", dir: "ltr" },
      { code: "tr", name: "Türkçe", dir: "ltr" },
      { code: "nl", name: "Nederlands", dir: "ltr" },
      { code: "pl", name: "Polski", dir: "ltr" },
      { code: "sv", name: "Svenska", dir: "ltr" },
      { code: "no", name: "Norsk", dir: "ltr" },
      { code: "da", name: "Dansk", dir: "ltr" },
      { code: "fi", name: "Suomi", dir: "ltr" },
      { code: "cs", name: "Čeština", dir: "ltr" },
      { code: "sk", name: "Slovenčina", dir: "ltr" },
      { code: "hu", name: "Magyar", dir: "ltr" },
      { code: "ro", name: "Română", dir: "ltr" },
      { code: "el", name: "Ελληνικά", dir: "ltr" },
      { code: "uk", name: "Українська", dir: "ltr" },
      { code: "bg", name: "Български", dir: "ltr" },
      { code: "hr", name: "Hrvatski", dir: "ltr" },
      { code: "sr", name: "Српски", dir: "ltr" },
      { code: "he", name: "עברית", dir: "rtl" },
      { code: "fa", name: "فارسی", dir: "rtl" },
      { code: "ur", name: "اردو", dir: "rtl" },
      { code: "hi", name: "हिन्दी", dir: "ltr" },
      { code: "bn", name: "বাংলা", dir: "ltr" },
      { code: "th", name: "ภาษาไทย", dir: "ltr" },
      { code: "vi", name: "Tiếng Việt", dir: "ltr" },
      { code: "id", name: "Bahasa Indonesia", dir: "ltr" },
      { code: "ms", name: "Bahasa Melayu", dir: "ltr" },
      { code: "tl", name: "Filipino", dir: "ltr" },
      { code: "ja", name: "日本語", dir: "ltr" },
      { code: "ko", name: "한국어", dir: "ltr" },
      { code: "zh-cn", name: "中文(简体)", dir: "ltr" },
      { code: "zh-tw", name: "中文(繁體)", dir: "ltr" },
      { code: "mn", name: "Монгол", dir: "ltr" },
      { code: "az", name: "Azərbaycan", dir: "ltr" },
      { code: "ka", name: "ქართული", dir: "ltr" },
      { code: "kk", name: "Қазақша", dir: "ltr" },
      { code: "sw", name: "Kiswahili", dir: "ltr" },
      { code: "af", name: "Afrikaans", dir: "ltr" },
      { code: "sq", name: "Shqip", dir: "ltr" },
      { code: "hy", name: "Հայերեն", dir: "ltr" },
      { code: "be", name: "Беларуская", dir: "ltr" },
      { code: "ca", name: "Català", dir: "ltr" },
      { code: "et", name: "Eesti", dir: "ltr" },
      { code: "gl", name: "Galego", dir: "ltr" },
      { code: "is", name: "Íslenska", dir: "ltr" },
      { code: "lv", name: "Latviešu", dir: "ltr" },
      { code: "lt", name: "Lietuvių", dir: "ltr" },
      { code: "mk", name: "Македонски", dir: "ltr" },
      { code: "mt", name: "Malti", dir: "ltr" },
      { code: "sl", name: "Slovenščina", dir: "ltr" },
    ],
    source_languages: [
      { code: "auto", name: "Auto Detect" },
      { code: "eng", name: "English" },
      { code: "jpn", name: "Japanese" },
      { code: "kor", name: "Korean" },
      { code: "chi_sim", name: "Chinese Simplified" },
      { code: "chi_tra", name: "Chinese Traditional" },
    ],
  });
});

export default router;
