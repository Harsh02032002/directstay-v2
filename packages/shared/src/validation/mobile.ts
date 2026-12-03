/** Last 10 digits of an Indian mobile number — the key used to match a guest across stays. */
export function mobileKey(mobile: unknown): string {
  return String(mobile ?? '').replace(/\D/g, '').slice(-10);
}

export function isValidIndianMobile(mobile: unknown): boolean {
  return /^[6-9]\d{9}$/.test(mobileKey(mobile));
}
