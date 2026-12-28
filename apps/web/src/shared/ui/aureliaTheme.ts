/**
 * Aurelia look for /admin (styles/aurelia.css), shown only where it is being reviewed:
 * the staging site (admin.directstay.online) and local development, on /admin pages.
 * directstay.online keeps today's look until it is approved.
 * Override in the browser console: localStorage.setItem('ds_aurelia', '1' | '0').
 */
const CLASS_NAME = 'ds-aurelia';

function isReviewHost(host: string): boolean {
  return host.startsWith('admin.') || host === 'localhost' || host === '127.0.0.1';
}

export function aureliaEnabled(loc: { hostname: string; pathname: string } = window.location): boolean {
  let forced: string | null = null;
  try {
    forced = window.localStorage.getItem('ds_aurelia');
  } catch {
    forced = null;
  }
  if (forced === '0') return false;
  const adminPage = /^\/admin(\/|$)/i.test(loc.pathname);
  if (forced === '1') return adminPage;
  return adminPage && isReviewHost(loc.hostname.toLowerCase());
}

function sync(): void {
  document.documentElement.classList.toggle(CLASS_NAME, aureliaEnabled());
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
      sync();
      return result;
    } as History['pushState'];
  }
  window.addEventListener('popstate', sync);
}
