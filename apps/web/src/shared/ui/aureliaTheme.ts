import { useSyncExternalStore } from 'react';

/**
 * The two designs of /admin: "dark" (black page, build/nightTheme.ts and styles/night.css) and
 * "light" (Aurelia, styles/aurelia.css). Each person picks one with the switch in the top bar; the
 * choice is kept in their browser. Until they pick, directstay.online keeps its original look and the
 * staging site (admin.*) shows light.
 */
export type AdminDesign = 'dark' | 'light';

const CLASS_NAME = 'ds-aurelia';
const NIGHT_CLASS_NAME = 'ds-night';
const STORAGE_KEY = 'ds_aurelia'; // '1' = light, '0' = dark

type PageLocation = { hostname: string; pathname: string };

let chosen: AdminDesign | null = null; // keeps the choice for this visit when storage is blocked

function savedDesign(): AdminDesign | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === '1') return 'light';
    if (value === '0') return 'dark';
  } catch {
    /* private mode */
  }
  return chosen;
}

export function isAdminPage(loc: PageLocation = window.location): boolean {
  return /^\/admin(\/|$)/i.test(loc.pathname);
}

/** The design showing now; null = the original look (nothing picked yet) or not an admin page. */
export function activeDesign(loc: PageLocation = window.location): AdminDesign | null {
  if (!isAdminPage(loc)) return null;
  return savedDesign() ?? (loc.hostname.toLowerCase().startsWith('admin.') ? 'light' : null);
}

export function aureliaEnabled(loc: PageLocation = window.location): boolean {
  return activeDesign(loc) === 'light';
}

const listeners = new Set<() => void>();

function sync(): void {
  const design = activeDesign();
  document.documentElement.classList.toggle(CLASS_NAME, design === 'light');
  document.documentElement.classList.toggle(NIGHT_CLASS_NAME, design === 'dark');
  listeners.forEach((notify) => notify());
}

export function setAdminDesign(design: AdminDesign): void {
  chosen = design;
  try {
    window.localStorage.setItem(STORAGE_KEY, design === 'light' ? '1' : '0');
  } catch {
    /* private mode */
  }
  sync();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** True while the light design is showing; re-renders the caller when it changes. */
export function useAureliaEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => aureliaEnabled());
}

export function useAdminDesign(): AdminDesign | null {
  return useSyncExternalStore(subscribe, () => activeDesign());
}

let installed = false;
/** Sets the class now and keeps it right while the app moves between pages. */
export function installAureliaTheme(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  sync();
  for (const key of ['pushState', 'replaceState'] as const) {
    const original = window.history[key];
    window.history[key] = function (this: History, ...args: Parameters<History['pushState']>) {
      const result = original.apply(this, args);
      // After the current render: a page change can happen while React is rendering.
      queueMicrotask(sync);
      return result;
    } as History['pushState'];
  }
  window.addEventListener('popstate', sync);
  // Another tab of the same browser changed the design.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) sync();
  });
}
