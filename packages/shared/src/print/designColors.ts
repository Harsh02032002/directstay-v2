/**
 * Colour of a bill design. Every design except Classic can be printed in a colour the hotel picks in
 * Tax Setup → Invoice Templates (or Property Setup → Bill Header). The colour is saved per design in
 * hotel.invoiceDesignColors, so switching design keeps each design's own colour. A design without a saved
 * colour prints in its own original colours. Only the look changes, never an amount.
 */

/** Designs that always print in one main colour (blue when none is set). They used hotel.invoiceAccentColor first. */
export const ACCENT_DESIGN_IDS: readonly string[] = ['modern', 'executive', 'signature'];

/** Colour choices offered next to the colour picker. The first six were the original Modern / Executive colours. */
export const INVOICE_COLOUR_SWATCHES: Array<{ id: string; label: string }> = [
  { id: '#1e3a8a', label: 'Blue' },
  { id: '#065f46', label: 'Green' },
  { id: '#7f1d1d', label: 'Maroon' },
  { id: '#111827', label: 'Black' },
  { id: '#9a3412', label: 'Orange' },
  { id: '#5b21b6', label: 'Purple' },
  { id: '#0f766e', label: 'Teal' },
  { id: '#a16207', label: 'Gold' },
  { id: '#be185d', label: 'Pink' },
  { id: '#78350f', label: 'Brown' },
  { id: '#334155', label: 'Grey' },
  { id: '#0369a1', label: 'Sky' },
];

export function isHexColour(raw: unknown): raw is string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw.trim());
}

export function normaliseHexColour(raw: unknown): string {
  return isHexColour(raw) ? raw.trim().toLowerCase() : '';
}

/**
 * The colour a hotel's current bill design prints in: the colour saved for that design, else (Modern, Executive,
 * Signature only) the older hotel accent colour, else '' = the design's own colours. Classic never takes a colour.
 */
export function resolveDesignColour(h: { invoiceDesign?: unknown; invoiceDesignColors?: unknown; invoiceAccentColor?: unknown } | null | undefined): string {
  const design = String(h?.invoiceDesign || '').trim().toLowerCase();
  if (!design || design === 'classic') return '';
  const saved = h?.invoiceDesignColors && typeof h.invoiceDesignColors === 'object' ? (h.invoiceDesignColors as Record<string, unknown>)[design] : '';
  if (isHexColour(saved)) return saved.trim();
  if (ACCENT_DESIGN_IDS.includes(design) && isHexColour(h?.invoiceAccentColor)) return String(h?.invoiceAccentColor).trim();
  return '';
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (c: [number, number, number]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;

/** Mix colour a into colour b: t = 0 gives a, t = 1 gives b. */
export function mixHex(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** Lighter version of a colour for backgrounds (t = how much white). */
export const tintHex = (c: string, t: number) => mixHex(c, '#ffffff', t);
/** Darker version of a colour (t = how much black). */
export const shadeHex = (c: string, t: number) => mixHex(c, '#000000', t);

/** True for light colours, where white text would be hard to read. */
export function isLightHex(c: string): boolean {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}

/** Colour for text and lines on white: the colour itself, or a darker version of a light colour. */
export const inkHex = (c: string) => (isLightHex(c) ? shadeHex(c, 0.55) : c);

/**
 * Black-and-white designs (Hotel Register, GST Format): with a picked colour their black lines and grey header
 * fills take the colour; body text stays black. No colour = the CSS unchanged.
 */
export function recolourMonoCss(css: string, colour: string): string {
  const pick = normaliseHexColour(colour);
  if (!pick) return css;
  const ink = inkHex(pick);
  return css
    .replace(/#000(?![0-9a-f])/gi, ink)
    .replace(/#d9d9d9/gi, tintHex(ink, 0.8))
    .replace(/#f2f2f2/gi, tintHex(ink, 0.9));
}
