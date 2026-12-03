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
