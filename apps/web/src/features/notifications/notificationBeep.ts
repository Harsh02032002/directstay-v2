// Loud "beep-beep-beep" for new notifications on the POS screen. Made with the Web Audio API, so there is no sound
// file to load. Browsers only allow sound after the person has clicked or typed on the page once; until then the
// beep is silently skipped. The computer's own volume still controls how loud it is.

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
let audioOut: AudioNode | null = null;

/**
 * Puts one beep (three short bright tones, about 0.6 s) on an audio context, starting at `startAt`.
 * Square waves near 2 kHz, where people and laptop speakers hear best, sound far louder than a soft sine at the same
 * volume; the compressor in front of the speakers keeps them from crackling.
 */
export function scheduleNotificationBeep(ctx: BaseAudioContext, destination: AudioNode, startAt: number): void {
  [1760, 2093, 1760].forEach((frequency, i) => {
    const t = startAt + i * 0.2;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.9, t + 0.01);
    gain.gain.setValueAtTime(0.9, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(destination);
    osc.start(t);
    osc.stop(t + 0.17);
  });
}

/** Compressor in front of the speakers: lets the beep be loud without distorting. */
export function createBeepOutput(ctx: BaseAudioContext): AudioNode {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -6;
  compressor.knee.value = 6;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.1;
  compressor.connect(ctx.destination);
  return compressor;
}

export function playNotificationBeep(): void {
  try {
    const Ctx: typeof AudioContext | undefined =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    const ctx = audioCtx;
    if (!audioOut) audioOut = createBeepOutput(ctx);
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    scheduleNotificationBeep(ctx, audioOut, ctx.currentTime + 0.02);
  } catch {
    /* no sound available: ignore */
  }
}

/** True for an order a guest placed from the QR menu (the server stamps these with "Digital QR Menu"). */
export function isGuestQrOrder(order: { orderNumber?: unknown; updatedBy?: unknown } | null | undefined): boolean {
  if (!order) return false;
  return order.updatedBy === 'Digital QR Menu' || String(order.orderNumber || '').startsWith('QR-');
}
