// Tiny bridge so the legacy notification writer can hand new notifications to the push module
// without importing it (avoids an import cycle). The push module registers the hook at start-up.
type Hook = (notifications: any[]) => void;
let hook: Hook | null = null;

export function setNotificationPushHook(fn: Hook | null): void {
  hook = fn;
}

export function notifyPushHook(notifications: any[]): void {
  try {
    if (hook && notifications?.length) hook(notifications);
  } catch {
    /* push must never break notification writes */
  }
}
