// Short "ding-ding" for new notifications on the POS screen. Made with the Web Audio API, so there is no sound
// file to load. Browsers only allow sound after the person has clicked or typed on the page once; until then the
// beep is silently skipped.

const STORAGE_KEY = 'ds_pos_notification_beep';

export function isNotificationBeepOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setNotificationBeepOn(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* private mode: setting is not kept */
  }
}

let audioCtx: AudioContext | null = null;

export function playNotificationBeep(): void {
  try {
    const Ctx: typeof AudioContext | undefined =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    const ctx = audioCtx;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const start = ctx.currentTime + 0.02;
    // Two short tones: 0.15 s each, 0.1 s apart.
    [0, 0.25].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 0 ? 880 : 1175;
      const t = start + offset;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  } catch {
    /* no sound available: ignore */
  }
}

/** True for an order a guest placed from the QR menu (the server stamps these with "Digital QR Menu"). */
export function isGuestQrOrder(order: { orderNumber?: unknown; updatedBy?: unknown } | null | undefined): boolean {
  if (!order) return false;
  return order.updatedBy === 'Digital QR Menu' || String(order.orderNumber || '').startsWith('QR-');
}
