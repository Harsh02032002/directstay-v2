import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { fitThermalPageToContent } from '@directstay/shared/print/printDocument';
export const BUILTIN_COUPONS: { code: string; type: 'percent' | 'fixed'; value: number; minSubtotal: number }[] = [
  { code: 'WELCOME10', type: 'percent', value: 10, minSubtotal: 200 },
  { code: 'FESTIVE15', type: 'percent', value: 15, minSubtotal: 500 },
  { code: 'FLAT100', type: 'fixed', value: 100, minSubtotal: 600 },
  { code: 'VIP20', type: 'percent', value: 20, minSubtotal: 1000 },
];

export const getIstTodayStr = (): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  return getTodayIst();
};

export const getIstDateTimeStr = (): string => {
  const datePart = getIstTodayStr();
  try {
    const timePart = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(new Date())
      .toUpperCase();
    return `${datePart} ${timePart}`;
  } catch {
    return datePart;
  }
};

export const escapeHtml = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Prints ONLY a compact 80mm thermal document (KOT or POS Tax Invoice) inside an isolated offscreen iframe
 * so the background POS interface, sidebar, modals and extra blank pages are NEVER printed.
 */
export const printThermalDocument = (docTitle: string, bodyHtml: string) => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: 80mm 297mm; margin: 2mm; }
    * { box-sizing: border-box; }
    html, body {
      width: 74mm;
      max-width: 74mm;
      margin: 0 auto;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 11px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .kot-wrap { padding: 2mm 1mm; page-break-inside: avoid; break-inside: avoid; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .xbold { font-weight: 800; }
    .mono { font-family: 'Courier New', Consolas, monospace; }
    .divider { border-top: 1px dashed #000; margin: 5px 0; }
    .solid-divider { border-top: 1.5px solid #000; margin: 5px 0; }
    .tag {
      display: inline-block;
      border: 1px solid #000;
      padding: 1px 5px;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.3px;
      margin: 2px 2px 3px;
    }
    .meta-grid { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    .meta-grid td { padding: 1.5px 0; vertical-align: top; }
    .items-tbl { width: 100%; border-collapse: collapse; margin-top: 3px; }
    .items-tbl th {
      font-size: 9.5px;
      text-transform: uppercase;
      border-bottom: 1px solid #000;
      padding: 2px 0;
      text-align: left;
    }
    .items-tbl td { padding: 3px 0; vertical-align: top; border-bottom: 0.5px dotted #666; }
    .portion-pill {
      display: inline-block;
      border: 1px solid #000;
      padding: 0 4px;
      font-size: 9.5px;
      font-weight: 800;
      margin-left: 3px;
    }
    .station-lbl { font-size: 9px; font-weight: 700; color: #222; }
    .note-box { font-size: 10px; font-weight: 700; margin-top: 1px; }
    .order-note { border: 1px dashed #000; padding: 4px; margin-top: 5px; font-size: 10px; }
  </style>
</head>
<body>
  <div class="kot-wrap">${bodyHtml}</div>
</body>
</html>`;

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      fitThermalPageToContent(doc, 80, 2);
      win.focus();
      win.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1200);
    }
  };

  if (doc.readyState === 'complete') {
    setTimeout(triggerPrint, 80);
  } else {
    iframe.onload = () => setTimeout(triggerPrint, 80);
  }
};

export const makeCartLineId = (itemId: string, variant?: string, addons?: string[]): string =>
  `${itemId}::${String(variant || '').trim().toLowerCase()}::${(addons || [])
    .map((a) => a.trim().toLowerCase())
    .sort()
    .join('|')}`;

export const SUB_TABS = [
  { id: 'terminal', label: 'POS Billing Terminal' },
  { id: 'advance_booking', label: 'POS Advance Booking' },
  { id: 'kds', label: 'Kitchen Display (KDS / KOT)' },
  { id: 'orders', label: 'All Food Orders' },
  { id: 'tables', label: 'Restaurant Tables' },
  { id: 'catalog', label: 'Menu & Recipe Master' },
  { id: 'qr_menu', label: 'Digital Menu QR Code' },
  { id: 'daily_sales', label: 'Daily Sales Report' },
  { id: 'monthly_sales', label: 'Monthly Sales & GST' },
  { id: 'reports', label: 'F&B Sales Summary' },
];
