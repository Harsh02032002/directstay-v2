export const toLocalYmd = (raw?: string): string => {
  const s = String(raw || '').trim();
  if (!s) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  return s.slice(0, 10);
};

export const normalizeMode = (raw?: string): 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' => {
  const m = String(raw || '').toLowerCase();
  if (m.includes('cash')) return 'Cash';
  if (m.includes('card') || m.includes('pos')) return 'Card';
  if (m.includes('bank') || m.includes('neft') || m.includes('rtgs') || m.includes('imps') || m.includes('icici')) {
    return 'Bank Transfer';
  }
  return 'UPI';
};

/** "02:30 PM", "2:30 pm", "14:30" or an ISO date-time -> "HH:mm" (24h, IST for ISO). Empty when unknown. */
export const toTime24 = (raw?: unknown): string => {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const ampm = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?m\.?$/i);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toLowerCase() === 'p') h += 12;
    return `${String(h).padStart(2, '0')}:${ampm[2]}`;
  }
  const plain = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (plain && Number(plain[1]) < 24) return `${plain[1].padStart(2, '0')}:${plain[2]}`;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
    }
  }
  return '';
};

/** "14:30" -> "02:30 PM" (the format stays and invoices store). */
export const toTime12 = (hhmm: string): string => {
  const m = String(hhmm || '').match(/^(\d{2}):(\d{2})$/);
  if (!m) return '';
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, '0')}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};
