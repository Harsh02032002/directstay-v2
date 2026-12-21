// Reads a guest's ID photo on our own server (the image never leaves it): first the Aadhaar QR code (exact
// data), then OCR of the printed text for what the QR lacks (the full Aadhaar number) or when there is no QR.

import path from 'node:path';
import { createRequire } from 'node:module';
import { IdProofFields, mergeIdFields, parseIdOcrText, parseIdQrText } from './idProofParse';

const req = createRequire(__filename);

export interface DecodedImage {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA
}

const MAX_BYTES = 8 * 1024 * 1024;

/** data:image/jpeg|png;base64,... -> RGBA pixels. PDFs and other formats are not supported. */
export function decodeDataUrlImage(dataUrl: string): DecodedImage | null {
  const m = String(dataUrl || '').match(/^data:image\/(jpe?g|png);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_BYTES) return null;
  try {
    if (/png/i.test(m[1])) {
      const { PNG } = req('pngjs');
      const png = PNG.sync.read(buf);
      return { width: png.width, height: png.height, data: new Uint8ClampedArray(png.data.buffer, png.data.byteOffset, png.data.length) };
    }
    const jpeg = req('jpeg-js');
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 512, maxResolutionInMP: 60 });
    return { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, img.data.length) };
  } catch {
    return null;
  }
}

/** Box-filter downscale so the longest side is at most maxSide (keeps QR modules readable). */
export function downscale(img: DecodedImage, maxSide: number): DecodedImage {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  if (scale >= 1) return img;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const out = new Uint8ClampedArray(w * h * 4);
  const fx = img.width / w;
  const fy = img.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * fy);
    const y1 = Math.min(img.height, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * fx);
      const x1 = Math.min(img.width, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * img.width + xx) * 4;
          r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

export function readQrText(img: DecodedImage): string | null {
  const jsQR = req('jsqr');
  const fn = typeof jsQR === 'function' ? jsQR : jsQR.default;
  for (const side of [1600, 1200, 2400]) {
    const im = downscale(img, side);
    try {
      const code = fn(im.data, im.width, im.height, { inversionAttempts: 'attemptBoth' });
      if (code?.data) return String(code.data);
    } catch {
      /* try the next size */
    }
  }
  return null;
}

// One OCR worker for the whole server, used one image at a time (Tesseract is CPU heavy).
let workerPromise: Promise<any> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function getWorker(): Promise<any> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = req('tesseract.js');
      const engData = req('@tesseract.js-data/eng');
      const cachePath = path.join(process.env.OCR_CACHE_DIR || path.join(process.cwd(), '.ocr-cache'));
      return createWorker('eng', 1, { langPath: engData.langPath, gzip: true, cachePath, logger: () => {} });
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

async function ocrText(dataUrl: string, timeoutMs: number): Promise<string> {
  const run = queue.then(async () => {
    const worker = await getWorker();
    const { data } = await worker.recognize(dataUrl);
    return String(data?.text || '');
  });
  queue = run.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<string>((_, reject) => {
    timer = setTimeout(() => reject(new Error('OCR timed out')), timeoutMs);
  });
  try {
    return await Promise.race([run, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface IdReadResult {
  fields: IdProofFields;
  source: 'qr' | 'ocr' | 'qr+ocr' | 'none';
  /** Field names that were found. */
  found: string[];
}

export async function readIdProof(images: string[], opts: { timeoutMs?: number } = {}): Promise<IdReadResult> {
  let qr: IdProofFields | null = null;
  let ocr: IdProofFields | null = null;
  const texts: string[] = [];
  for (const dataUrl of images.slice(0, 2)) {
    const img = decodeDataUrlImage(dataUrl);
    if (!img) continue;
    if (!qr) {
      const t = readQrText(img);
      if (t) qr = parseIdQrText(t);
    }
  }
  const needOcr = !qr || !qr.idNumber;
  if (needOcr) {
    for (const dataUrl of images.slice(0, 2)) {
      if (!/^data:image\/(jpe?g|png);base64,/i.test(dataUrl)) continue;
      try {
        texts.push(await ocrText(dataUrl, opts.timeoutMs ?? 30000));
      } catch {
        /* keep whatever the QR gave */
      }
    }
    if (texts.length) ocr = parseIdOcrText(texts.join('\n'));
  }
  const fields = mergeIdFields(qr, ocr);
  const found = Object.entries(fields).filter(([, v]) => Boolean(v)).map(([k]) => k);
  const source: IdReadResult['source'] = qr && ocr && Object.keys(ocr).length ? 'qr+ocr' : qr ? 'qr' : ocr && found.length ? 'ocr' : 'none';
  return { fields, source, found };
}
