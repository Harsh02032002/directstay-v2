/**
 * Marks a test server so nobody mistakes it for the live PMS. The server says so in GET /api/version
 * (`testSite: true` only when TEST_SITE_BANNER is set and DIRECTSTAY_MODE is not production). Plain DOM on
 * purpose: it runs outside React and cannot break any screen.
 */
export function showTestSiteBannerIfNeeded(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  fetch(`/api/version?_t=${Date.now()}`, { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      if (!json || json.testSite !== true) return;
      if (document.getElementById('ds-test-site-banner')) return;
      const bar = document.createElement('div');
      bar.id = 'ds-test-site-banner';
      bar.setAttribute('role', 'status');
      bar.setAttribute('translate', 'no');
      bar.textContent = 'TEST SITE · data here does not reach the live PMS (directstay.online)';
      Object.assign(bar.style, {
        position: 'fixed',
        top: '0',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '2147483647',
        background: '#B91C1C',
        color: '#fff',
        font: '600 11px/1.2 system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
        letterSpacing: '0.02em',
        padding: '4px 12px',
        borderRadius: '0 0 8px 8px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        maxWidth: '96vw',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      } as Partial<CSSStyleDeclaration>);
      document.body.appendChild(bar);
      if (!document.title.startsWith('TEST · ')) document.title = `TEST · ${document.title}`;
    })
    .catch(() => {});
}
