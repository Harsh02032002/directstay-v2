// DirectStay's own subscription (membership) tax invoice: the A4 page the SuperAdmin opens from Hotel Properties ->
// Invoice and the hotel owner opens from Membership. Same layout as the invoices made by hand for clients.
// Amounts are printed exactly as stored on the invoice; nothing is recalculated here.
import type { SubscriptionInvoice } from '../types/pms';
import { amountToIndianWords } from '../billing/billCalculator';
import { esc } from './printTemplates';

export interface SubscriptionInvoiceSeller {
  name?: string;
  tagline?: string;
  gstin?: string;
  sac?: string;
  email?: string;
  phone?: string;
  website?: string;
}

const DEFAULT_SELLER: Required<SubscriptionInvoiceSeller> = {
  name: 'DirectStay PMS',
  tagline: 'Hotel Management Software & Mobile App',
  gstin: '21AABCU9603R1ZM',
  sac: '998315',
  email: 'contact@directstay.online',
  phone: '+91 79785 63771',
  website: 'directstay.online',
};

/** GST state codes (first two digits of a GSTIN). DirectStay is registered in Odisha (21). */
const GST_STATES: Record<string, string> = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
};

const STATE_NAME_ALIASES: Array<[RegExp, string]> = [
  [/\borissa\b/i, 'Odisha'],
  [/\bnew delhi\b/i, 'Delhi'],
  [/\bpondicherry\b/i, 'Puducherry'],
];

/** Place of supply: from the customer's GSTIN, else the last Indian state named in the address. */
export function placeOfSupplyOf(hotelGst?: string, address?: string): string {
  const code = String(hotelGst || '').trim().slice(0, 2);
  if (/^\d{2}$/.test(code) && GST_STATES[code]) return GST_STATES[code];
  const text = String(address || '');
  for (const [re, name] of STATE_NAME_ALIASES) if (re.test(text)) return name;
  let best = '';
  let bestAt = -1;
  for (const name of Object.values(GST_STATES)) {
    const at = text.toLowerCase().lastIndexOf(name.toLowerCase());
    if (at > bestAt || (at === bestAt && at >= 0 && name.length > best.length)) {
      best = name;
      bestAt = at;
    }
  }
  return bestAt >= 0 ? best : '';
}

const inr = (n: unknown): string =>
  `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (raw?: string): string => {
  const s = String(raw || '').trim();
  if (!s) return '';
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = ymd ? Date.parse(`${s}T12:00:00+05:30`) : Date.parse(s);
  if (!Number.isFinite(t)) return s;
  return new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
};

const PLAN_LABEL: Record<string, string> = { Trial: 'Free Trial', Monthly: 'Monthly', HalfYearly: '6 Months', Yearly: 'Yearly' };

const rate = (n: number): string => `${Number.isInteger(n) ? n : Math.round(n * 100) / 100}%`;

export function renderSubscriptionInvoiceHtml(
  invoice: SubscriptionInvoice,
  sellerIn: SubscriptionInvoiceSeller = {}
): string {
  const seller = { ...DEFAULT_SELLER, ...Object.fromEntries(Object.entries(sellerIn).filter(([, v]) => v)) } as Required<SubscriptionInvoiceSeller>;
  const sellerState = GST_STATES[seller.gstin.slice(0, 2)] || '';
  const pos = placeOfSupplyOf(invoice.hotelGst, invoice.hotelAddress);
  const gstRate = Number(invoice.gstRate) || 0;
  const gstAmount = Number(invoice.gstAmount) || Math.round(((Number(invoice.cgstAmount) || 0) + (Number(invoice.sgstAmount) || 0)) * 100) / 100;
  // Same state as DirectStay -> CGST + SGST; another state -> IGST (the tax amount is the one stored on the invoice).
  const interState = Boolean(pos && sellerState && pos !== sellerState);
  const taxRows =
    gstRate > 0 && gstAmount > 0
      ? interState
        ? `<tr class="sub"><td>IGST @ ${rate(gstRate)}</td><td class="r">${inr(gstAmount)}</td></tr>`
        : `<tr class="sub"><td>CGST @ ${rate(gstRate / 2)}</td><td class="r">${inr(invoice.cgstAmount)}</td></tr>` +
          `<tr class="sub"><td>SGST @ ${rate(gstRate / 2)}</td><td class="r">${inr(invoice.sgstAmount)}</td></tr>`
      : '';
  const isPaid = invoice.paymentStatus !== 'Pending';
  const plan = PLAN_LABEL[invoice.subscriptionPlan] || invoice.subscriptionPlan || '';
  const validity = [fmtDate(invoice.validFrom), fmtDate(invoice.validUntil)].filter(Boolean).join(' – ');
  const modules = (Array.isArray(invoice.includedModules) ? invoice.includedModules : []).filter(Boolean);
  const contact = [invoice.hotelPhone, invoice.hotelEmail].filter(Boolean).map((v) => esc(v)).join(' &nbsp;·&nbsp; ');
  const words = amountToIndianWords(Number(invoice.totalAmount) || 0).replace(/\.$/, '');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Tax Invoice ${esc(invoice.invoiceNumber)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Helvetica Neue", Arial, sans-serif; color: #1f1a17; font-size: 11.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; background: #fff; }
  .page { width: 210mm; min-height: 297mm; padding: 16mm 16mm 14mm; position: relative; margin: 0 auto; background: #fff; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo { width: 46px; height: 46px; border-radius: 12px; background: #1f1a17; color: #d4a94a; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 17px; letter-spacing: .5px; }
  .brand h1 { margin: 0; font-size: 20px; letter-spacing: .3px; }
  .brand p { margin: 2px 0 0; color: #7a6a5a; font-size: 10.5px; }
  .doc { text-align: right; }
  .doc .t { font-size: 22px; font-weight: 800; letter-spacing: 2px; color: #b8862b; }
  .doc .n { margin-top: 4px; font-size: 12px; font-weight: 700; }
  .doc .d { color: #7a6a5a; margin-top: 2px; }
  .paid { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; background: #e7f6ee; color: #137a45; font-weight: 800; font-size: 10px; letter-spacing: 1.5px; }
  .paid.due { background: #fff4e0; color: #a05a00; }
  .rule { height: 3px; background: linear-gradient(90deg, #b8862b, #e3c27a 60%, #f4e7c8); border-radius: 2px; margin: 16px 0 18px; }
  .from { color: #5d5047; font-size: 10.5px; line-height: 1.55; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; }
  .card { border: 1px solid #eadfcd; border-radius: 10px; padding: 12px 14px; background: #fffdf8; }
  .card h3 { margin: 0 0 8px; font-size: 9.5px; letter-spacing: 1.4px; color: #b8862b; text-transform: uppercase; }
  .card .name { font-size: 14px; font-weight: 800; margin-bottom: 4px; }
  .card div { line-height: 1.55; }
  .muted { color: #7a6a5a; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 20px; }
  table.items th { background: #1f1a17; color: #f1dfb5; text-align: left; font-size: 9.5px; letter-spacing: 1.2px; text-transform: uppercase; padding: 9px 12px; }
  table.items th:first-child { border-radius: 8px 0 0 0; }
  table.items th:last-child { border-radius: 0 8px 0 0; text-align: right; }
  table.items td { padding: 12px; border-bottom: 1px solid #eee4d4; vertical-align: top; }
  table.items td.r { text-align: right; white-space: nowrap; }
  .item-title { font-weight: 700; font-size: 12.5px; }
  .chips { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 5px; }
  .chip { font-size: 9.5px; padding: 2px 8px; border-radius: 999px; background: #f6efe2; color: #6b5536; }
  .bottom { display: flex; justify-content: space-between; gap: 20px; margin-top: 18px; }
  .pay { flex: 1; border: 1px dashed #d9c7a3; border-radius: 10px; padding: 12px 14px; }
  .pay h3 { margin: 0 0 8px; font-size: 9.5px; letter-spacing: 1.4px; color: #b8862b; text-transform: uppercase; }
  .pay table td { padding: 2px 0; }
  .pay table td:first-child { color: #7a6a5a; padding-right: 14px; }
  .totals { width: 260px; }
  .totals table { width: 100%; border-collapse: collapse; }
  .totals td { padding: 7px 12px; }
  .totals td.r { text-align: right; }
  .totals tr.sub td { border-bottom: 1px solid #eee4d4; }
  .totals tr.grand td { background: #1f1a17; color: #fff; font-weight: 800; font-size: 14px; }
  .totals tr.grand td.r { color: #e3c27a; }
  .totals tr.grand td:first-child { border-radius: 8px 0 0 8px; }
  .totals tr.grand td:last-child { border-radius: 0 8px 8px 0; }
  .words { margin-top: 14px; padding: 10px 14px; background: #faf6ee; border-radius: 8px; font-size: 11px; }
  .words b { color: #6b5536; }
  .note { margin-top: 10px; font-size: 10.5px; color: #5d5047; }
  .sign { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 46px; }
  .terms { color: #7a6a5a; font-size: 9.5px; line-height: 1.6; max-width: 60%; }
  .terms b { color: #1f1a17; }
  .sig { text-align: center; width: 200px; }
  .sig .for { font-size: 10.5px; font-weight: 700; margin-bottom: 34px; }
  .sig .line { border-top: 1px solid #1f1a17; padding-top: 5px; font-size: 10px; color: #5d5047; }
  .foot { position: absolute; left: 16mm; right: 16mm; bottom: 12mm; border-top: 1px solid #eadfcd; padding-top: 8px; display: flex; justify-content: space-between; color: #9a8a78; font-size: 9.5px; }
  @media screen { body { background: #f1ece4; padding: 12px 0; } .page { box-shadow: 0 2px 14px rgba(0,0,0,.12); } }
</style>
</head>
<body>
<div class="page">
  <div class="top">
    <div class="brand">
      <div class="logo">DS</div>
      <div>
        <h1>${esc(seller.name)}</h1>
        <p>${esc(seller.tagline)}</p>
      </div>
    </div>
    <div class="doc">
      <div class="t">TAX INVOICE</div>
      <div class="n">${esc(invoice.invoiceNumber)}</div>
      <div class="d">Date: ${esc(fmtDate(invoice.createdAt))}</div>
      <div class="paid${isPaid ? '' : ' due'}">${isPaid ? 'PAID' : 'PAYMENT PENDING'}</div>
    </div>
  </div>

  <div class="rule"></div>

  <div class="from">
    <b>${esc(seller.name)}</b> &nbsp;·&nbsp; GSTIN ${esc(seller.gstin)} &nbsp;·&nbsp; SAC ${esc(seller.sac)}<br>
    ${esc(seller.email)} &nbsp;·&nbsp; ${esc(seller.phone)} &nbsp;·&nbsp; ${esc(seller.website)}
  </div>

  <div class="grid">
    <div class="card">
      <h3>Billed to</h3>
      <div class="name">${esc(invoice.hotelName || 'Hotel Property')}</div>
      ${invoice.ownerName ? `<div>${esc(invoice.ownerName)}</div>` : ''}
      ${invoice.hotelAddress ? `<div class="muted">${esc(invoice.hotelAddress)}</div>` : ''}
      ${contact ? `<div class="muted">${contact}</div>` : ''}
      <div class="muted">GSTIN: ${invoice.hotelGst ? esc(invoice.hotelGst) : 'Unregistered (B2C)'}</div>
      ${pos ? `<div class="muted">Place of supply: ${esc(pos)}</div>` : ''}
    </div>
    <div class="card">
      <h3>Subscription</h3>
      <div class="name">${esc(invoice.packageName || 'DirectStay PMS')}</div>
      ${plan ? `<div><span class="muted">Plan:</span> ${esc(plan)}</div>` : ''}
      ${validity ? `<div><span class="muted">Validity:</span> ${esc(validity)}</div>` : ''}
      ${invoice.roomCapacityLabel ? `<div><span class="muted">Rooms:</span> ${esc(invoice.roomCapacityLabel)}</div>` : ''}
    </div>
  </div>

  <table class="items">
    <thead>
      <tr><th style="width:6%">#</th><th>Description</th><th style="width:14%">SAC</th><th style="width:18%">Amount</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>01</td>
        <td>
          <div class="item-title">${esc(invoice.packageName || 'DirectStay PMS')} subscription${plan ? ` (${esc(plan)} plan)` : ''}</div>
          <div class="muted" style="margin-top:3px">Cloud hotel management licence${validity ? `, ${esc(validity)}` : ''}</div>
          ${modules.length ? `<div class="chips">${modules.map((m) => `<span class="chip">${esc(m)}</span>`).join('')}</div>` : ''}
        </td>
        <td>${esc(seller.sac)}</td>
        <td class="r">${inr(invoice.baseAmount)}</td>
      </tr>
    </tbody>
  </table>

  <div class="bottom">
    <div class="pay">
      <h3>${isPaid ? 'Payment received' : 'Payment details'}</h3>
      <table>
        ${invoice.paymentMethod ? `<tr><td>Mode</td><td><b>${esc(invoice.paymentMethod)}</b></td></tr>` : ''}
        ${invoice.transactionReference ? `<tr><td>UTR / Reference</td><td><b>${esc(invoice.transactionReference)}</b></td></tr>` : ''}
        ${invoice.createdAt ? `<tr><td>Date</td><td>${esc(fmtDate(invoice.createdAt))}</td></tr>` : ''}
        <tr><td>Amount</td><td><b>${inr(invoice.totalAmount)}</b></td></tr>
      </table>
    </div>
    <div class="totals">
      <table>
        <tr class="sub"><td>Subtotal</td><td class="r">${inr(invoice.baseAmount)}</td></tr>
        ${taxRows}
        <tr class="grand"><td>${isPaid ? 'Total paid' : 'Total'}</td><td class="r">${inr(invoice.totalAmount)}</td></tr>
      </table>
    </div>
  </div>

  <div class="words"><b>Amount in words:</b> ${esc(words)}</div>
  ${invoice.notes ? `<div class="note"><b>Note:</b> ${esc(invoice.notes)}</div>` : ''}

  <div class="sign">
    <div class="terms">
      <b>Thank you for choosing DirectStay.</b><br>
      This is a computer-generated invoice. For support, WhatsApp ${esc(seller.phone)} or write to ${esc(seller.email)}.
    </div>
    <div class="sig">
      <div class="for">For ${esc(seller.name)}</div>
      <div class="line">Authorised Signatory</div>
    </div>
  </div>

  <div class="foot">
    <span>${esc(seller.name)} · ${esc(seller.website)}</span>
    <span>Invoice ${esc(invoice.invoiceNumber)}</span>
  </div>
</div>
</body>
</html>`;
}
