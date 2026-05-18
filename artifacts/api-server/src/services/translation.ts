import { logger } from "../lib/logger";

export interface TranslationResult {
  translatedText: string;
  success: boolean;
}

const MYMEMORY_LANG_MAP: Record<string, string> = {
  ar: "ar",
  en: "en",
  fr: "fr",
  es: "es",
  de: "de",
  it: "it",
  pt: "pt",
  ru: "ru",
  tr: "tr",
  nl: "nl",
  pl: "pl",
  sv: "sv",
  no: "no",
  da: "da",
  fi: "fi",
  cs: "cs",
  sk: "sk",
  hu: "hu",
  ro: "ro",
  el: "el",
  uk: "uk",
  bg: "bg",
  hr: "hr",
  sr: "sr",
  he: "he",
  fa: "fa",
  hi: "hi",
  bn: "bn",
  ur: "ur",
  th: "th",
  vi: "vi",
  id: "id",
  ms: "ms",
  tl: "tl",
  ja: "ja",
  ko: "ko",
  "zh-cn": "zh-CN",
  "zh-tw": "zh-TW",
  mn: "mn",
  az: "az",
  ka: "ka",
  kk: "kk",
  sw: "sw",
  am: "am",
  af: "af",
  sq: "sq",
  hy: "hy",
  be: "be",
  ca: "ca",
  et: "et",
  gl: "gl",
  is: "is",
  lv: "lv",
  lt: "lt",
  mk: "mk",
  mt: "mt",
  sl: "sl",
};

function chunkText(text: string, maxLen = 500): string[] {
  const sentences = text.split(/(?<=[.!?])\s+|(?<=\n)/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if ((current + " " + sentence).trim().length <= maxLen) {
      current = (current + " " + sentence).trim();
    } else {
      if (current) chunks.push(current);
      current = sentence.slice(0, maxLen);
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

async function translateChunk(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const from = MYMEMORY_LANG_MAP[sourceLang] ?? sourceLang;
  const to = MYMEMORY_LANG_MAP[targetLang] ?? targetLang;

  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;

  const res = await fetch(url, {
    headers: { "User-Agent": "MangaTranslator/1.0" },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const json = (await res.json()) as {
    responseData?: { translatedText?: string };
    responseStatus?: number;
  };

  if (
    json.responseStatus !== 200 &&
    json.responseData?.translatedText
  ) {
    return json.responseData.translatedText;
  }

  if (!json.responseData?.translatedText) {
    throw new Error("No translation returned");
  }

  return json.responseData.translatedText;
}

function detectSourceLang(tessLang: string): string {
  if (tessLang === "auto") return "en";
  const langMap: Record<string, string> = {
    eng: "en",
    jpn: "ja",
    kor: "ko",
    chi_sim: "zh-cn",
    chi_tra: "zh-tw",
    ara: "ar",
    rus: "ru",
    fra: "fr",
    deu: "de",
    spa: "es",
    ita: "it",
    por: "pt",
    tha: "th",
    vie: "vi",
    hin: "hi",
  };
  return langMap[tessLang] ?? "en";
}

export async function translateText(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<TranslationResult> {
  const cleanText = text.trim();
  if (!cleanText || cleanText.length < 2) {
    return { translatedText: cleanText, success: true };
  }

  const apiSourceLang = detectSourceLang(sourceLang);

  if (apiSourceLang === (MYMEMORY_LANG_MAP[targetLang] ?? targetLang)) {
    return { translatedText: cleanText, success: true };
  }

  try {
    const chunks = chunkText(cleanText);
    const translated: string[] = [];

    for (const chunk of chunks) {
      const result = await translateChunk(chunk, apiSourceLang, targetLang);
      translated.push(result);
    }

    return { translatedText: translated.join(" "), success: true };
  } catch (err) {
    logger.warn({ err, text: cleanText.slice(0, 50) }, "Translation failed");
    return { translatedText: cleanText, success: false };
  }
}

export async function translateBatch(
  texts: string[],
  sourceLang: string,
  targetLang: string
): Promise<string[]> {
  const results = await Promise.allSettled(
    texts.map((t) => translateText(t, sourceLang, targetLang))
  );

  return results.map((r, i) =>
    r.status === "fulfilled" ? r.value.translatedText : texts[i]
  );
}
