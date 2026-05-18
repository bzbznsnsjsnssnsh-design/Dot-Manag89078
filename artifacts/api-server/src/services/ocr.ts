import Tesseract from "tesseract.js";
import { logger } from "../lib/logger";

export interface TextRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface OCRResult {
  regions: TextRegion[];
  fullText: string;
  imageWidth: number;
  imageHeight: number;
}

const TESSERACT_LANG_MAP: Record<string, string> = {
  auto: "eng+jpn+kor+chi_sim",
  eng: "eng",
  jpn: "jpn",
  kor: "kor",
  chi_sim: "chi_sim",
  chi_tra: "chi_tra",
  ara: "ara",
  rus: "rus",
  fra: "fra",
  deu: "deu",
  spa: "spa",
  ita: "ita",
  por: "por",
  tha: "tha",
  vie: "vie",
  hin: "hin",
};

function groupWordsIntoRegions(
  words: Tesseract.Word[],
  lineThreshold = 20,
  colThreshold = 40
): TextRegion[] {
  if (!words || words.length === 0) return [];

  const filtered = words.filter(
    (w) => w.text.trim().length > 0 && w.confidence > 30
  );
  if (filtered.length === 0) return [];

  const sorted = [...filtered].sort((a, b) => {
    const rowDiff = a.bbox.y0 - b.bbox.y0;
    if (Math.abs(rowDiff) < lineThreshold) return a.bbox.x0 - b.bbox.x0;
    return rowDiff;
  });

  const regions: TextRegion[] = [];
  let current: Tesseract.Word[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const verticalGap = curr.bbox.y0 - prev.bbox.y1;
    const horizontalGap = curr.bbox.x0 - prev.bbox.x1;
    const sameRow = Math.abs(curr.bbox.y0 - prev.bbox.y0) < lineThreshold;
    const close =
      sameRow ? horizontalGap < colThreshold : verticalGap < lineThreshold * 2;

    if (close) {
      current.push(curr);
    } else {
      regions.push(buildRegion(current));
      current = [curr];
    }
  }
  if (current.length > 0) regions.push(buildRegion(current));

  return regions.filter((r) => r.text.trim().length > 0);
}

function buildRegion(words: Tesseract.Word[]): TextRegion {
  const minX = Math.min(...words.map((w) => w.bbox.x0));
  const minY = Math.min(...words.map((w) => w.bbox.y0));
  const maxX = Math.max(...words.map((w) => w.bbox.x1));
  const maxY = Math.max(...words.map((w) => w.bbox.y1));
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    text: words.map((w) => w.text).join(" ").trim(),
  };
}

export async function performOCR(
  imageBuffer: Buffer,
  sourceLang = "auto"
): Promise<OCRResult> {
  const tessLang = TESSERACT_LANG_MAP[sourceLang] ?? "eng+jpn+kor+chi_sim";

  logger.info({ tessLang }, "Starting OCR");

  const worker = await Tesseract.createWorker(tessLang, 1, {
    logger: () => {},
    errorHandler: (err: unknown) => logger.warn({ err }, "Tesseract error"),
  });

  try {
    const result = await worker.recognize(imageBuffer);
    const { data } = result;

    let imageWidth = 0;
    let imageHeight = 0;

    if (data.blocks && data.blocks.length > 0) {
      for (const block of data.blocks) {
        imageWidth = Math.max(imageWidth, block.bbox.x1);
        imageHeight = Math.max(imageHeight, block.bbox.y1);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const words: Tesseract.Word[] = (data as any).words ?? [];
    const regions = groupWordsIntoRegions(words);

    logger.info(
      { regionCount: regions.length, imageWidth, imageHeight },
      "OCR complete"
    );

    return {
      regions,
      fullText: data.text,
      imageWidth,
      imageHeight,
    };
  } finally {
    await worker.terminate();
  }
}
