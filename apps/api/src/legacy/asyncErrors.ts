/**
 * Express 4 does not catch errors thrown by async route handlers: the rejected promise is unhandled and Node stops
 * the whole process (every hotel goes offline until PM2 restarts it and the state cache reloads).
 * This forwards such errors to Express (`next(err)`), so only that one request fails with HTTP 500.
 * Imported by legacy/main.ts before the server is created.
 */
import express from 'express';

type Handler = (...args: any[]) => any;
const WRAPPED = Symbol('asyncErrorsWrapped');

export function forwardAsyncErrors(fn: Handler): Handler {
  // error handlers must keep arity 4; routers / sub-apps (they have .handle) deal with their own errors
  if (typeof fn !== 'function' || (fn as any)[WRAPPED] || fn.length === 4 || typeof (fn as any).handle === 'function') return fn;
  const wrapped = function (this: unknown, req: any, res: any, next: any) {
    try {
      const out = fn.call(this, req, res, next);
      if (out && typeof out.then === 'function') {
        out.then(undefined, (err: unknown) => {
          console.error(`[api] ${req?.method} ${req?.originalUrl || req?.url} failed:`, (err as any)?.stack || err);
          if (res?.headersSent) return;
          if (typeof next === 'function') next(err);
        });
      }
      return out;
    } catch (err) {
      if (typeof next === 'function') return next(err);
      throw err;
    }
  };
  (wrapped as any)[WRAPPED] = true;
  return wrapped;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'all', 'use'] as const;
function patch(target: any) {
  for (const m of METHODS) {
    const orig = target[m];
    if (typeof orig !== 'function' || orig[WRAPPED]) continue;
    const patched = function (this: any, ...args: any[]) {
      // a get() call with only a setting name is a settings getter, not a route
      if (m === 'get' && args.length === 1 && typeof args[0] === 'string') return orig.apply(this, args);
      return orig.apply(
        this,
        args.map((a) => (Array.isArray(a) ? a.map((x) => (typeof x === 'function' ? forwardAsyncErrors(x) : x)) : typeof a === 'function' ? forwardAsyncErrors(a) : a))
      );
    };
    (patched as any)[WRAPPED] = true;
    target[m] = patched;
  }
}

patch((express as any).application);
patch((express as any).Router);
