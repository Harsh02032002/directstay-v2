import postcss, { type AtRule, type ChildNode, type Container, type Declaration, type Rule } from 'postcss';
import type { Plugin } from 'vite';

/**
 * Dark design of /admin (black page, dark cards, light text), active while <html> has the class "ds-night".
 *
 * The screens colour themselves with Tailwind classes such as bg-white or text-[#263449]. This plugin reads
 * the finished stylesheet and, for every colour in it, writes the dark counterpart under html.ds-night, so
 * new screens are covered without touching them. Screen only: printed bills keep their colours.
 */

type Role = 'surface' | 'text' | 'line';
type Rgb = [number, number, number];

const SCOPE = 'html.ds-night';

const roleOf = (prop: string): Role | null => {
  if (/^(background(-color|-image)?|--tw-gradient-(from|via|to))$/.test(prop)) return 'surface';
  if (/^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color)$/.test(prop)) return 'text';
  if (/^(border(-(top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?(-color)?|outline-color|--tw-ring-color|--tw-ring-offset-color)$/.test(prop)) return 'line';
  return null;
};

function parseHex(hex: string): { rgb: Rgb; alpha: string } | null {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  if (h.length !== 6 && h.length !== 8) return null;
  return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb, alpha: h.slice(6) };
}

function oklchToRgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  return oklabToRgb(l, c * Math.cos(h), c * Math.sin(h));
}

function oklabToRgb(l: number, a: number, b: number): Rgb {
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
  return lin.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  }) as Rgb;
}

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === x ? ((y - z) / d) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

const hex = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
/** How colourful it looks (0 = grey). Slate greys stay under 0.2. */
const chroma = ([r, g, b]: Rgb) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

/** The dark counterpart of a colour. */
export function nightColor(rgb: Rgb, role: Role): Rgb {
  const [h, s, l] = toHsl(rgb);
  const c = chroma(rgb);
  const grey = c < 0.07 || (c < 0.2 && s < 0.5);
  if (role === 'surface') {
    if (l > 0.985) return [21, 23, 28]; // white card
    if (l > 0.72) return grey ? fromHsl(220, 0.13, 0.145 + (0.985 - l) * 0.45) : fromHsl(h, Math.min(0.45, s), 0.13 + (0.985 - l) * 0.3);
    if (l < 0.3 && grey) return fromHsl(220, 0.12, 0.2); // near-black buttons must stand out from the card
    return rgb;
  }
  if (role === 'text') {
    if (l >= 0.68) return rgb;
    return grey || (c < 0.25 && l < 0.35) ? fromHsl(218, 0.16, Math.min(0.93, 0.98 - l * 0.55)) : fromHsl(h, Math.min(0.75, s), 0.68);
  }
  if (l > 0.72) return grey ? fromHsl(220, 0.12, 0.215) : fromHsl(h, Math.min(0.4, s), 0.27);
  if (l < 0.3) return fromHsl(220, 0.12, 0.34);
  return rgb;
}

export function nightCss(css: string): string {
  const root = postcss.parse(css);

  // --color-slate-500 and the like, as declared by the theme.
  const themeVars = new Map<string, string>();
  root.walkDecls(/^--color-/, (d) => {
    themeVars.set(d.prop, d.value.trim());
  });
  const readColor = (raw: string): { rgb: Rgb; alpha: string } | null => {
    if (raw.startsWith('#')) return parseHex(raw);
    const lch = raw.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/);
    if (lch) return { rgb: oklchToRgb(Number(lch[1]) / (lch[2] ? 100 : 1), Number(lch[3]), Number(lch[4])), alpha: '' };
    // Tailwind writes "colour at 60%" as oklab(L a b / 0.6).
    const lab = raw.match(/^oklab\(\s*([\d.]+)(%?)\s+(-?[\d.e-]+)\s+(-?[\d.e-]+)\s*(?:\/\s*([\d.]+)(%?))?/);
    if (lab) {
      const a = lab[5] === undefined ? 1 : Number(lab[5]) / (lab[6] ? 100 : 1);
      const alpha = a >= 1 ? '' : Math.round(a * 255).toString(16).padStart(2, '0');
      return { rgb: oklabToRgb(Number(lab[1]) / (lab[2] ? 100 : 1), Number(lab[3]), Number(lab[4])), alpha };
    }
    return null;
  };
  const brightSurfaces = new Set<string>();
  const darkTexts = new Set<string>();
  /** The plain, opaque colour classes of a rule: .bg-x, .from-x, .text-x (no hover:, no /50). */
  const plainClasses = (rule: Container | undefined): string[] =>
    rule?.type === 'rule' ? (rule as Rule).selectors.filter((s) => /^\.(bg|from|text)-(?:\\.|[\w-])+$/.test(s) && !/\\\/[\d.]+$/.test(s)) : [];

  const convert = (decl: Declaration, role: Role): string => {
    const classes = plainClasses(decl.parent as Container);
    let value = decl.value;
    if (role === 'text') {
      if (/var\(--ds-primary/.test(value)) classes.forEach((c) => darkTexts.add(c));
      value = value
        .replace(/var\(--ds-primary(?:-2)?\s*,[^()]*\)|var\(--ds-primary(?:-2)?\)/g, '#F1ECE2')
        .replace(/var\(--ds-accent-dark\s*,[^()]*\)|var\(--ds-accent-dark\)/g, 'color-mix(in srgb, var(--ds-accent, #C49A3A) 78%, white)');
    } else if (role === 'surface' && /var\(--ds-accent/.test(value) && !/color-mix/.test(value)) {
      classes.forEach((c) => brightSurfaces.add(c));
    }
    const night = (raw: string, keep: string) => {
      const col = readColor(raw);
      if (!col) return keep;
      const out = nightColor(col.rgb, role);
      const [, , l] = toHsl(out);
      if (!col.alpha && !/color-mix/.test(value)) {
        if (role === 'surface' && l > 0.3) classes.forEach((c) => brightSurfaces.add(c));
        if (role === 'text' && toHsl(col.rgb)[2] < 0.4) classes.forEach((c) => darkTexts.add(c));
      }
      return hex(out) + col.alpha;
    };
    // Hex inside a var(--ds-…, #hex) fallback belongs to the hotel's theme: leave it.
    return value.replace(/var\(--ds-[\w-]+\s*,\s*#[0-9a-f]+\s*\)|var\((--color-[\w-]+)\)|#[0-9a-f]{3,8}\b|okl(?:ch|ab)\([^()]*\)|\b(?:white|black)\b/gi, (token, name) => {
      if (/^var\(--ds-/.test(token)) return token;
      if (/^white$/i.test(token)) return decl.prop.startsWith('--') || value === token ? night('#ffffff', token) : token;
      if (/^black$/i.test(token)) return token;
      return night(name ? themeVars.get(name) || '' : token, token);
    });
  };

  const skipAt = /^(media\s+print|property|theme|font-face|keyframes|import|charset|utility)/;
  const build = (from: Container, to: Container) => {
    from.each((node: ChildNode) => {
      if (node.type === 'decl') {
        const role = roleOf(node.prop);
        if (!role || !/#[0-9a-f]{3}|var\(--(color|ds)|oklch|oklab|color-mix|gradient|transparent|inherit|currentcolor|rgba?\(|white/i.test(node.value)) return;
        to.append(node.clone({ value: convert(node, role) }));
      } else if (node.type === 'rule') {
        const rule = node.clone({ nodes: [] });
        build(node, rule);
        if (rule.nodes?.length) to.append(rule);
      } else if (node.type === 'atrule') {
        const at = node as AtRule;
        if (!at.nodes || skipAt.test(`${at.name} ${at.params}`)) return;
        if (at.name === 'layer') {
          if (/theme|properties/.test(at.params)) return;
          build(at, to); // layers are dropped: the dark rules must win over the utilities
          return;
        }
        const copy = at.clone({ nodes: [] });
        build(at, copy);
        if (copy.nodes?.length) to.append(copy);
      }
    });
  };

  const out = postcss.root();
  build(root, out);
  // Prefix every top-level selector (nested "&" rules follow their parent).
  out.walkRules((rule) => {
    let p = rule.parent as ChildNode | Container | undefined;
    while (p && p.type !== 'root') {
      if (p.type === 'rule') return;
      p = (p as ChildNode).parent as Container | undefined;
    }
    rule.selectors = rule.selectors
      .filter((s) => !/^(html|body|:root|:host|::backdrop|\*)/.test(s.trim()))
      .map((s) => `${SCOPE} ${s}`);
  });
  out.walkRules((rule) => {
    if (!rule.selector.trim()) rule.remove();
  });

  const bright = [...brightSurfaces].join(',');
  const dark = [...darkTexts].join(',');
  const onGold = bright && dark ? `${SCOPE} :is(${bright}):is(${dark}),${SCOPE} :is(${bright})>:is(${dark}):not([class*="bg-"]){color:#17120F}` : '';
  return `@media screen{${out.toString()}\n${onGold}}`;
}

export function nightTheme(): Plugin {
  return {
    name: 'directstay-night-theme',
    enforce: 'pre', // after Tailwind has written the utilities, before Vite bundles the CSS
    transform(code, id) {
      if (!/\/src\/index\.css$/.test(id.split('?')[0].replace(/\\/g, '/'))) return null;
      return { code: `${code}\n${nightCss(code)}`, map: null };
    },
  };
}
