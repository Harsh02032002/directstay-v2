/**
 * Route / module level code splitting.
 *
 * `lazyScreen(() => import('...'))` returns a component used exactly like the original one. Its code is downloaded
 * the first time it is shown (a small loader shows meanwhile, only inside that screen's area), with one automatic
 * retry on a network error. After the app has started, `preloadScreens()` downloads the remaining screens in the
 * background, one at a time, so later navigation is instant without making the first page load wait for them.
 *
 * A chunk that no longer exists after a deploy is handled by main.tsx (reloads the page once).
 */
import React, { Suspense, lazy, type ComponentType } from 'react';

type AnyProps = Record<string, any>;
type Loader = () => Promise<{ default: ComponentType<any> }>;

const registered: Loader[] = [];
let preloadStarted = false;

function withRetry(load: Loader): Loader {
  let pending: ReturnType<Loader> | null = null;
  return () => {
    if (!pending) {
      pending = load().catch(
        () =>
          new Promise((resolve, reject) => {
            setTimeout(() => load().then(resolve, reject), 800);
          })
      ) as ReturnType<Loader>;
      pending.catch(() => {
        pending = null; // allow a later attempt (e.g. after the network comes back)
      });
    }
    return pending;
  };
}

export function ScreenLoader({ fullPage = false }: { fullPage?: boolean }) {
  return (
    <div
      className={`flex items-center justify-center ${fullPage ? 'min-h-screen' : 'py-24'} text-sm text-slate-400`}
      role="status"
      aria-live="polite"
    >
      <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
      Loading…
    </div>
  );
}

/** Lazily loaded component with its own Suspense boundary. */
export function lazyScreen<P extends AnyProps = AnyProps>(load: () => Promise<{ default: ComponentType<P> }>, opts: { fullPage?: boolean } = {}) {
  const loader = withRetry(load as Loader);
  registered.push(loader);
  const Lazy = lazy(loader);
  function LazyScreen(props: P) {
    return (
      <Suspense fallback={<ScreenLoader fullPage={opts.fullPage} />}>
        <Lazy {...(props as any)} />
      </Suspense>
    );
  }
  LazyScreen.preload = loader;
  return LazyScreen as ((props: P) => React.JSX.Element) & { preload: Loader };
}

/** Same as lazyScreen for a named export: `lazyNamed(() => import('./X'), 'HousekeepingView')`. */
export function lazyNamed<M extends Record<string, any>, K extends keyof M>(load: () => Promise<M>, name: K, opts: { fullPage?: boolean } = {}) {
  return lazyScreen<React.ComponentProps<M[K]>>(() => load().then((m) => ({ default: m[name] })), opts);
}

/** Downloads every registered screen in the background, one after another, when the browser is idle. */
export function preloadScreens(delayMs = 1500): void {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;
  const idle = (cb: () => void) =>
    'requestIdleCallback' in window ? (window as any).requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 200);
  setTimeout(() => {
    let i = 0;
    const next = () => {
      if (i >= registered.length) return;
      const load = registered[i++];
      load()
        .catch(() => undefined)
        .finally(() => idle(next));
    };
    idle(next);
  }, delayMs);
}
