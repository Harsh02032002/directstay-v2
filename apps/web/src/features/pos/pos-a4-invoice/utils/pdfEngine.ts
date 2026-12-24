// ---------------------------------------------------------------------------
// Native Zero-Dependency Vector A4 PDF Generator (595.28 x 841.89 pt)
// Uses exact Adobe Base-14 Helvetica / Helvetica-Bold AFM glyph metrics,
// width-accurate multi-line text wrapping, explicit per-shape color state,
// and optional JPEG XObject hotel logo embedding to match the A4 Print layout.
// ---------------------------------------------------------------------------

// Official Adobe AFM character widths (1/1000 em) for ASCII 32..126
const HELVETICA_WIDTHS: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const HELVETICA_BOLD_WIDTHS: readonly number[] = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

function toPdfAscii(input: unknown): string {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/→/g, 'to')
    .replace(/[•·]/g, '|')
    .replace(/[—–−]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function escapePdfLiteral(ascii: string): string {
  return ascii
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function measurePdfTextWidth(ascii: string, size: number, bold: boolean): number {
  const table = bold ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS;
  let units = 0;
  for (let i = 0; i < ascii.length; i++) {
    const code = ascii.charCodeAt(i);
    const idx = code - 32;
    units += idx >= 0 && idx < table.length ? table[idx] : 556;
  }
  return (units * size) / 1000;
}

export function wrapPdfTextByWidth(
  input: unknown,
  maxWidthPt: number,
  size: number,
  bold: boolean
): string[] {
  const clean = toPdfAscii(input);
  if (!clean) return [];
  const safeMax = Math.max(20, maxWidthPt);
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';

  const pushLongToken = (token: string) => {
    let chunk = '';
    for (let i = 0; i < token.length; i++) {
      const next = chunk + token[i];
      if (chunk && measurePdfTextWidth(next, size, bold) > safeMax) {
        lines.push(chunk);
        chunk = token[i];
      } else {
        chunk = next;
      }
    }
    if (chunk) cur = chunk;
  };

  for (const w of words) {
    if (!w) continue;
    if (!cur) {
      if (measurePdfTextWidth(w, size, bold) <= safeMax) {
        cur = w;
      } else {
        pushLongToken(w);
      }
    } else {
      const candidate = `${cur} ${w}`;
      if (measurePdfTextWidth(candidate, size, bold) <= safeMax) {
        cur = candidate;
      } else {
        lines.push(cur);
        cur = '';
        if (measurePdfTextWidth(w, size, bold) <= safeMax) {
          cur = w;
        } else {
          pushLongToken(w);
        }
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export interface EmbeddedPdfJpeg {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export class A4PdfWriter {
  private pages: string[][] = [[]];
  private pageIndex = 0;
  private images: Array<{ name: string; jpeg: EmbeddedPdfJpeg }> = [];

  private ops(): string[] {
    return this.pages[this.pageIndex];
  }

  addPage() {
    this.pages.push([]);
    this.pageIndex = this.pages.length - 1;
  }

  registerJpeg(jpeg: EmbeddedPdfJpeg): string {
    const name = `Im${this.images.length + 1}`;
    this.images.push({ name, jpeg });
    return name;
  }

  drawImage(name: string, x: number, yTop: number, w: number, h: number) {
    const y = 841.89 - yTop - h;
    this.ops().push(
      `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /${name} Do Q`
    );
  }

  setFill(r: number, g: number, b: number) {
    this.ops().push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`);
  }

  setStroke(r: number, g: number, b: number) {
    this.ops().push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`);
  }

  setLineWidth(w: number) {
    this.ops().push(`${w.toFixed(2)} w`);
  }

  setDash(on = 0, off = 0) {
    if (on > 0 && off > 0) {
      this.ops().push(`[${on.toFixed(1)} ${off.toFixed(1)}] 0 d`);
    } else {
      this.ops().push('[] 0 d');
    }
  }

  fillRect(x: number, yTop: number, w: number, h: number) {
    const y = 841.89 - yTop - h;
    this.ops().push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  strokeRect(x: number, yTop: number, w: number, h: number) {
    const y = 841.89 - yTop - h;
    this.ops().push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }

  fillAndStrokeRect(x: number, yTop: number, w: number, h: number) {
    const y = 841.89 - yTop - h;
    this.ops().push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
  }

  line(x1: number, yTop1: number, x2: number, yTop2: number) {
    this.ops().push(
      `${x1.toFixed(2)} ${(841.89 - yTop1).toFixed(2)} m ${x2.toFixed(2)} ${(841.89 - yTop2).toFixed(2)} l S`
    );
  }

  text(
    str: unknown,
    x: number,
    yTop: number,
    size = 9,
    bold = false,
    rgb: [number, number, number] = [23, 18, 15],
    align: 'left' | 'right' | 'center' = 'left'
  ) {
    const ascii = toPdfAscii(str);
    if (!ascii) return;
    const widthPt = measurePdfTextWidth(ascii, size, bold);
    let drawX = x;
    if (align === 'right') drawX = x - widthPt;
    else if (align === 'center') drawX = x - widthPt / 2;
    const y = 841.89 - yTop;
    const escaped = escapePdfLiteral(ascii);
    this.setFill(rgb[0], rgb[1], rgb[2]);
    this.ops().push(
      `BT /${bold ? 'F2' : 'F1'} ${size.toFixed(1)} Tf ${drawX.toFixed(2)} ${y.toFixed(2)} Td (${escaped}) Tj ET`
    );
  }

  buildBytes(): Uint8Array {
    // Object layout:
    // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
    // 5..4+images.length: Image XObjects (JPEG)
    // Remaining pairs: contentObj, pageObj
    const enc = new TextEncoder();
    const objectBodies: Uint8Array[] = [];
    const setObjStr = (num: number, str: string) => {
      objectBodies[num] = enc.encode(str);
    };

    setObjStr(1, '<< /Type /Catalog /Pages 2 0 R >>');
    setObjStr(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    setObjStr(
      4,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
    );

    const xObjectEntries: string[] = [];
    let nextObj = 5;
    for (const img of this.images) {
      const imgObjNum = nextObj++;
      xObjectEntries.push(`/${img.name} ${imgObjNum} 0 R`);
      const header = enc.encode(
        `<< /Type /XObject /Subtype /Image /Width ${img.jpeg.width} /Height ${img.jpeg.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpeg.bytes.length} >>\nstream\n`
      );
      const footer = enc.encode('\nendstream');
      const combined = new Uint8Array(header.length + img.jpeg.bytes.length + footer.length);
      combined.set(header, 0);
      combined.set(img.jpeg.bytes, header.length);
      combined.set(footer, header.length + img.jpeg.bytes.length);
      objectBodies[imgObjNum] = combined;
    }

    const xObjResource =
      xObjectEntries.length > 0 ? ` /XObject << ${xObjectEntries.join(' ')} >>` : '';

    const pageObjNums: number[] = [];
    this.pages.forEach((pageOps) => {
      const contentNum = nextObj++;
      const pageNum = nextObj++;
      pageObjNums.push(pageNum);
      const streamBytes = enc.encode(pageOps.join('\n'));
      const header = enc.encode(`<< /Length ${streamBytes.length} >>\nstream\n`);
      const footer = enc.encode('\nendstream');
      const combined = new Uint8Array(header.length + streamBytes.length + footer.length);
      combined.set(header, 0);
      combined.set(streamBytes, header.length);
      combined.set(footer, header.length + streamBytes.length);
      objectBodies[contentNum] = combined;

      setObjStr(
        pageNum,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ` +
          `/Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjResource} >> /Contents ${contentNum} 0 R >>`
      );
    });

    setObjStr(
      2,
      `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`
    );

    const chunks: Uint8Array[] = [];
    let byteOffset = 0;
    const pushBytes = (b: Uint8Array) => {
      chunks.push(b);
      byteOffset += b.length;
    };
    const pushStr = (s: string) => pushBytes(enc.encode(s));

    // Binary comment marker signals binary streams to PDF readers
    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const offsets: number[] = [0];
    const totalObjs = nextObj;
    for (let i = 1; i < totalObjs; i++) {
      offsets[i] = byteOffset;
      pushStr(`${i} 0 obj\n`);
      pushBytes(objectBodies[i]);
      pushStr('\nendobj\n');
    }

    const xrefPos = byteOffset;
    pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let i = 1; i < totalObjs; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    const out = new Uint8Array(byteOffset);
    let cursor = 0;
    for (const c of chunks) {
      out.set(c, cursor);
      cursor += c.length;
    }
    return out;
  }
}

/**
 * Loads a hotel logo URL / DataURL in the browser and rasterizes it into a clean
 * white-backed JPEG so it embeds directly into the vector PDF header.
 * Returns null safely if unavailable, offline, or blocked by third-party CORS.
 */
export async function loadLogoAsPdfJpeg(
  logoUrl?: string,
  opts: { keepAspect?: boolean } = {}
): Promise<EmbeddedPdfJpeg | null> {
  const url = String(logoUrl || '').trim();
  if (!url || typeof window === 'undefined' || typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: EmbeddedPdfJpeg | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), 1800);
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 160;
        const natW = img.naturalWidth || img.width || size;
        const natH = img.naturalHeight || img.height || size;
        // keepAspect: canvas takes the logo's own shape (e.g. a wide oval), so nothing is cropped or squeezed.
        const pad = opts.keepAspect ? 0 : 10;
        const canvasH = opts.keepAspect ? 240 : size;
        const canvasW = opts.keepAspect ? Math.max(1, Math.min(720, Math.round((canvasH * natW) / Math.max(1, natH)))) : size;
        const canvas = document.createElement('canvas');
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(null);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvasW, canvasH);

        const scale = Math.min((canvasW - pad * 2) / natW, (canvasH - pad * 2) / natH);
        const drawW = natW * scale;
        const drawH = natH * scale;
        const dx = (canvasW - drawW) / 2;
        const dy = (canvasH - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx < 0) return finish(null);
        const binStr = atob(dataUrl.slice(commaIdx + 1));
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        finish({ bytes, width: canvasW, height: canvasH });
      } catch {
        finish(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = url;
  });
}
