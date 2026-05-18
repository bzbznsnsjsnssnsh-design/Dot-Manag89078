import Tesseract from "tesseract.js";
import sharp from "sharp";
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
};

// Target OCR width (wider = better quality for Tesseract)
const TARGET_OCR_WIDTH = 1800;
// Max height per OCR chunk (split tall manhwa strips)
const MAX_OCR_CHUNK_H = 2500;
// DPI to embed in PNG for Tesseract
const OCR_DPI = 150;
// Min word confidence to keep (0-100)
const MIN_CONFIDENCE = 10;

interface WordBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface WordData {
  text: string;
  confidence: number;
  bbox: WordBBox;
}

/**
 * Normalise any image format → upscaled PNG chunks suitable for Tesseract.
 * - Converts WebP/JPEG → greyscale PNG with enhanced contrast
 * - Upscales to TARGET_OCR_WIDTH for better character recognition
 * - Splits very tall manhwa strips into overlapping chunks
 */
async function prepareImageChunks(
  inputBuffer: Buffer
): Promise<Array<{ buf: Buffer; offsetY: number; width: number; height: number; scale: number }>> {
  const meta = await sharp(inputBuffer).metadata();
  const origW = meta.width ?? 900;
  const origH = meta.height ?? 1200;

  const scale = TARGET_OCR_WIDTH / origW;
  const targetW = TARGET_OCR_WIDTH;
  const targetH = Math.round(origH * scale);

  logger.info({ origW, origH, targetW, targetH, scale: scale.toFixed(2) }, "Image preprocessing");

  // Preprocessing: grayscale + normalize + sharpen for better OCR
  const preprocess = (s: sharp.Sharp) =>
    s
      .grayscale()
      .normalize()
      .sharpen({ sigma: 1.5 })
      .png({ compressionLevel: 1 })
      .withMetadata({ density: OCR_DPI });

  // If height is manageable, return single chunk
  if (targetH <= MAX_OCR_CHUNK_H) {
    const buf = await preprocess(
      sharp(inputBuffer).resize(targetW, targetH, { fit: "fill", kernel: "lanczos3" })
    ).toBuffer();
    return [{ buf, offsetY: 0, width: origW, height: origH, scale }];
  }

  // Split tall image into overlapping chunks (coordinates in ORIGINAL space)
  const chunks: Array<{ buf: Buffer; offsetY: number; width: number; height: number; scale: number }> = [];
  const chunkOrigH = Math.round(MAX_OCR_CHUNK_H / scale);
  const overlapOrigH = Math.round(100 / scale);
  let srcY = 0;

  while (srcY < origH) {
    const rawSliceH = Math.min(chunkOrigH, origH - srcY);
    if (rawSliceH < 10) break; // Skip tiny trailing slices

    const scaledSliceH = Math.round(rawSliceH * scale);

    const buf = await preprocess(
      sharp(inputBuffer)
        .extract({ left: 0, top: srcY, width: origW, height: rawSliceH })
        .resize(targetW, scaledSliceH, { fit: "fill", kernel: "lanczos3" })
    ).toBuffer();

    chunks.push({ buf, offsetY: srcY, width: origW, height: rawSliceH, scale });
    srcY += chunkOrigH - overlapOrigH;
  }

  return chunks;
}

/**
 * Extract all words from Tesseract.js v7 blocks structure.
 * In v7, words live under blocks[].paragraphs[].lines[].words[]
 */
function extractWordsFromBlocks(blocks: Tesseract.Block[]): WordData[] {
  const words: WordData[] = [];
  for (const block of blocks) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const word of line.words ?? []) {
          const text = word.text?.trim();
          if (!text) continue;
          if ((word.confidence ?? 0) < MIN_CONFIDENCE) continue;
          words.push({
            text,
            confidence: word.confidence ?? 0,
            bbox: word.bbox,
          });
        }
      }
    }
  }
  return words;
}

/**
 * Group nearby words into cohesive text regions (speech bubbles / panels).
 * Uses Tesseract block bounding boxes as natural groupings first,
 * then falls back to proximity-based grouping of individual words.
 */
function groupWordsIntoRegions(
  words: WordData[],
  blocks: Tesseract.Block[]
): TextRegion[] {
  if (!words || words.length === 0) return [];

  // Prefer to use Tesseract blocks directly — each block = a natural text region
  const blockRegions: TextRegion[] = [];
  for (const block of blocks ?? []) {
    const blockWords: WordData[] = [];
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const word of line.words ?? []) {
          const text = word.text?.trim();
          if (text && (word.confidence ?? 0) >= MIN_CONFIDENCE) {
            blockWords.push({ text, confidence: word.confidence ?? 0, bbox: word.bbox });
          }
        }
      }
    }
    if (blockWords.length === 0) continue;
    const combinedText = blockWords.map((w) => w.text).join(" ").trim();
    if (!combinedText) continue;

    const minX = Math.min(...blockWords.map((w) => w.bbox.x0));
    const minY = Math.min(...blockWords.map((w) => w.bbox.y0));
    const maxX = Math.max(...blockWords.map((w) => w.bbox.x1));
    const maxY = Math.max(...blockWords.map((w) => w.bbox.y1));

    blockRegions.push({ x: minX, y: minY, width: maxX - minX, height: maxY - minY, text: combinedText });
  }

  return blockRegions.filter((r) => r.text.trim().length > 0);
}

async function runOCROnChunk(
  buf: Buffer,
  tessLang: string
): Promise<{ regions: TextRegion[] }> {
  const worker = await Tesseract.createWorker(tessLang, 1, {
    logger: () => {},
    errorHandler: (err: unknown) => logger.warn({ err }, "Tesseract error"),
  });

  try {
    // Tesseract.js v7 requires explicit output options to populate blocks/words
    const result = await worker.recognize(
      buf,
      {},
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { text: true, blocks: true } as any
    );
    const { data } = result;

    // data.blocks is null unless we request it explicitly — this is the fix
    const blocks: Tesseract.Block[] = (data.blocks as unknown as Tesseract.Block[]) ?? [];
    const words = extractWordsFromBlocks(blocks);

    logger.debug(
      { blocks: blocks.length, words: words.length, textSnippet: data.text?.slice(0, 80) },
      "Chunk OCR result"
    );

    const regions = groupWordsIntoRegions(words, blocks);
    return { regions };
  } finally {
    await worker.terminate();
  }
}

export async function performOCR(
  imageBuffer: Buffer,
  sourceLang = "auto"
): Promise<OCRResult> {
  const tessLang = TESSERACT_LANG_MAP[sourceLang] ?? "eng+jpn+kor+chi_sim";
  logger.info({ tessLang }, "Starting OCR");

  const chunks = await prepareImageChunks(imageBuffer);
  logger.info({ chunks: chunks.length }, "Image chunked");

  const meta = await sharp(imageBuffer).metadata();
  const imageWidth = meta.width ?? 0;
  const imageHeight = meta.height ?? 0;

  const allRegions: TextRegion[] = [];

  for (const chunk of chunks) {
    const { regions } = await runOCROnChunk(chunk.buf, tessLang);
    const invScale = 1 / chunk.scale;

    // Convert OCR coords (in upscaled space) back to original image space
    const adjusted = regions.map((r) => ({
      x: Math.round(r.x * invScale),
      y: Math.round(r.y * invScale) + chunk.offsetY,
      width: Math.round(r.width * invScale),
      height: Math.round(r.height * invScale),
      text: r.text,
    }));
    allRegions.push(...adjusted);
  }

  // Deduplicate overlapping regions (from chunk overlap)
  const deduped = deduplicateRegions(allRegions);

  logger.info(
    { regionCount: deduped.length, imageWidth, imageHeight },
    "OCR complete"
  );

  return {
    regions: deduped,
    fullText: deduped.map((r) => r.text).join("\n"),
    imageWidth,
    imageHeight,
  };
}

/** Remove regions that are almost identical (from chunk overlap) */
function deduplicateRegions(regions: TextRegion[]): TextRegion[] {
  const result: TextRegion[] = [];
  for (const r of regions) {
    const isDupe = result.some(
      (existing) =>
        existing.text === r.text &&
        Math.abs(existing.x - r.x) < 20 &&
        Math.abs(existing.y - r.y) < 20
    );
    if (!isDupe) result.push(r);
  }
  return result;
}
