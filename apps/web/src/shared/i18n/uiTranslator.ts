/**
 * Lightweight on-screen translator for the /admin panel.
 *
 * Only known menu and button labels are replaced (exact phrase match), so
 * guest names, amounts, room numbers, invoice numbers, GSTIN and anything
 * typed by users are never touched. Printed bills, inputs, and anything
 * marked translate="no" / data-no-translate stay as they are. The choice is
 * per browser (per user), English remains the default.
 */
import { UI_DICTIONARY, type UiLanguage } from './uiDictionary';

export type { UiLanguage };
export const UI_LANGUAGES: Array<{ id: UiLanguage; label: string; native: string }> = [
  { id: 'en', label: 'English', native: 'English' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी (Hindi)' },
  { id: 'bn', label: 'Bengali', native: 'বাংলা (Bengali)' },
  { id: 'te', label: 'Telugu', native: 'తెలుగు (Telugu)' },
  { id: 'mr', label: 'Marathi', native: 'मराठी (Marathi)' },
  { id: 'ta', label: 'Tamil', native: 'தமிழ் (Tamil)' },
  { id: 'ur', label: 'Urdu', native: 'اردو (Urdu)' },
  { id: 'gu', label: 'Gujarati', native: 'ગુજરાતી (Gujarati)' },
  { id: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ (Kannada)' },
  { id: 'or', label: 'Odia', native: 'ଓଡ଼ିଆ (Odia)' },
  { id: 'ml', label: 'Malayalam', native: 'മലയാളം (Malayalam)' },
  { id: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ (Punjabi)' },
  { id: 'as', label: 'Assamese', native: 'অসমীয়া (Assamese)' },
];

const STORAGE_KEY = 'ds_ui_language';
const EVENT = 'ds-ui-language';

export function getUiLanguage(): UiLanguage {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    const hit = UI_LANGUAGES.find((l) => l.id === v);
    if (hit) return hit.id;
  } catch {
    /* storage unavailable */
  }
  return 'en';
}

export function setUiLanguage(lang: UiLanguage): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: lang }));
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'CODE', 'PRE', 'svg', 'SVG', 'IFRAME', 'NOSCRIPT']);
const original = new WeakMap<Text, string>();
const translatedValue = new WeakMap<Text, string>();

function normalize(s: string): string {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

let lookup: Map<string, string> | null = null;
let lookupLang: UiLanguage = 'en';
function getLookup(lang: UiLanguage): Map<string, string> | null {
  if (lang === 'en') return null;
  if (lookup && lookupLang === lang) return lookup;
  const m = new Map<string, string>();
  for (const [en, tr] of Object.entries(UI_DICTIONARY)) {
    const v = tr[lang];
    if (v) m.set(normalize(en), v);
  }
  lookup = m;
  lookupLang = lang;
  return m;
}

function isSkipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName)) return true;
    if (e.getAttribute('translate') === 'no' || e.hasAttribute('data-no-translate')) return true;
    if ((e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

/** Translate one text node, keeping any leading/trailing punctuation like "*", ":" or "→". */
function translateNode(node: Text, map: Map<string, string> | null): void {
  const current = node.nodeValue || '';
  // If React changed the text since we translated it, treat the new text as the original.
  const prevTranslated = translatedValue.get(node);
  let base = original.get(node);
  if (base === undefined || (prevTranslated !== undefined && current !== prevTranslated)) {
    base = current;
    original.set(node, base);
  }
  if (!map) {
    if (prevTranslated !== undefined && current === prevTranslated && current !== base) node.nodeValue = base;
    translatedValue.delete(node);
    return;
  }
  const m = /^(\s*[\d.]*\s*)(.*?)(\s*[:*?→›]*\s*)$/s.exec(base);
  if (!m) return;
  const core = m[2];
  if (!core || core.length > 60 || /^[\d\s₹.,%/-]+$/.test(core)) return;
  const tr = map.get(normalize(core));
  if (!tr) {
    if (prevTranslated !== undefined && current === prevTranslated) node.nodeValue = base;
    translatedValue.delete(node);
    return;
  }
  const next = `${m[1]}${tr}${m[3]}`;
  if (node.nodeValue !== next) node.nodeValue = next;
  translatedValue.set(node, next);
}

function walk(root: Node, map: Map<string, string> | null): void {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!isSkipped((root as Text).parentElement)) translateNode(root as Text, map);
    return;
  }
  if (!(root instanceof Element) && root !== document.body) return;
  if (root instanceof Element && isSkipped(root)) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => ((n.nodeValue || '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes: Text[] = [];
  for (let n = tw.nextNode(); n; n = tw.nextNode()) nodes.push(n as Text);
  for (const t of nodes) if (!isSkipped(t.parentElement)) translateNode(t, map);
}

let observer: MutationObserver | null = null;
let pending = new Set<Node>();
let scheduled = false;

function apply(lang: UiLanguage): void {
  const map = getLookup(lang);
  document.documentElement.setAttribute('lang', lang === 'en' ? 'en' : lang);
  walk(document.body, map);
  if (observer) observer.disconnect();
  if (!map) {
    observer = null;
    return;
  }
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') pending.add(r.target);
      r.addedNodes.forEach((n) => pending.add(n));
    }
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const batch = pending;
      pending = new Set();
      observer?.disconnect();
      batch.forEach((n) => n.isConnected && walk(n, map));
      observer?.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

let started = false;
/** Call once at app start; follows later language changes automatically. */
export function startUiTranslator(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const run = () => apply(getUiLanguage());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
  window.addEventListener(EVENT, run);
  // Anything printed from this window (reports, vouchers) stays in English.
  window.addEventListener('beforeprint', () => apply('en'));
  window.addEventListener('afterprint', run);
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) run();
  });
}
