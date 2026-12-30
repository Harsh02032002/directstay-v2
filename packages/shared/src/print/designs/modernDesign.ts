/**
 * "Modern" design: clean layout with the hotel's colour. Logo and name on the left, document title and number on
 * the right, a colour band with GSTIN / State / SAC / FSSAI, "Billed To" and "Stay / Order Details" cards, a
 * striped item table and a totals box.
 */
import { amt, DesignDoc, esc, pct } from './designDoc';
import { renderDesignPage } from './designFrame';

const DEFAULT_ACCENT = '#1e3a8a';

export function safeAccent(c?: string): string {
  const s = String(c || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s : DEFAULT_ACCENT;
}

const css = (accent: string) => `
  body { font-size: 12px; color: #1f2937; }
  .md-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 4px 2px 10px; }
  .md-brand { display: flex; gap: 12px; align-items: center; min-width: 0; flex: 1; }
  .md-logo { max-width: 110px; max-height: 70px; width: auto; height: auto; object-fit: contain; display: block; }
  .md-name { font-size: 20px; font-weight: 800; color: ${accent}; letter-spacing: 0.3px; }
  .md-tag { font-size: 12px; font-style: italic; color: #4b5563; margin-bottom: 2px; }
  .md-addr { font-size: 11.5px; color: #374151; line-height: 1.45; }
  .md-doc { text-align: right; flex-shrink: 0; }
  .md-title { font-size: 19px; font-weight: 800; letter-spacing: 1px; color: ${accent}; }
  .md-doc div { font-size: 12px; line-height: 1.5; }
  .md-copy { font-size: 10px !important; color: #6b7280; letter-spacing: 0.5px; }
  .md-bar { background: ${accent}; color: #fff; padding: 5px 10px; font-size: 11.5px; font-weight: 600; display: flex; flex-wrap: wrap; gap: 4px 18px; border-radius: 4px; }
  .md-cards { display: flex; gap: 10px; margin: 10px 0 10px; }
  .md-card { flex: 1; border: 1px solid #e5e7eb; border-top: 3px solid ${accent}; border-radius: 4px; padding: 7px 10px; }
  .md-card-h { font-size: 10.5px; font-weight: 800; color: ${accent}; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 3px; }
  .md-kv { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .md-kv td { padding: 1.5px 0; vertical-align: top; }
  .md-kv td.k { color: #6b7280; width: 38%; padding-right: 8px; white-space: nowrap; }
  .md-kv td.v { font-weight: 600; color: #111827; }
  .mm-ledger-table { font-size: 12px; }
  .mm-ledger-table th { background: ${accent}; color: #fff; font-weight: 700; padding: 6px 8px; text-align: left; font-size: 11.5px; }
  .mm-ledger-table td { padding: 5px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  .mm-ledger-table tbody tr:nth-child(even) td { background: #f8fafc; }
  .md-sum { width: 100%; border-collapse: collapse; margin-top: 10px; }
  .md-sum > tbody > tr > td { vertical-align: top; padding: 0; }
  .md-left { width: 56%; padding-right: 14px !important; }
  .md-words { background: #f3f4f6; border-radius: 4px; padding: 7px 10px; font-size: 11.5px; margin-bottom: 8px; }
  .md-words b { color: ${accent}; display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  .md-mini { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px; }
  .md-mini th { text-align: right; color: #6b7280; font-weight: 700; border-bottom: 1px solid #d1d5db; padding: 3px 6px; }
  .md-mini th:first-child, .md-mini td:first-child { text-align: left; }
  .md-mini td { text-align: right; padding: 3px 6px; border-bottom: 1px solid #f3f4f6; }
  .md-tot { width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 4px; font-size: 12px; }
  .md-tot td { padding: 4px 10px; }
  .md-tot td.v { text-align: right; white-space: nowrap; font-weight: 600; }
  .md-tot tr.grand td { background: ${accent}; color: #fff; font-weight: 800; font-size: 13.5px; padding: 6px 10px; }
  .md-tot tr.due td { font-weight: 800; font-size: 13px; color: ${accent}; border-top: 1px solid #e5e7eb; }
  .md-foot { width: 100%; border-collapse: collapse; margin-top: 14px; border-top: 1px solid #d1d5db; font-size: 11.5px; }
  .md-foot td { padding: 22px 6px 4px; vertical-align: bottom; }
  .md-line { display: inline-block; min-width: 150px; border-top: 1px solid #374151; padding-top: 3px; font-weight: 700; text-align: center; }
  .md-thanks { text-align: center; color: #4b5563; font-size: 11px; padding: 2px 0 2px; }
`;

const kv = (rows: Array<[string, string]>) =>
  `<table class="md-kv">${rows
    .filter(([, val]) => String(val || '').trim())
    .map(([k, val]) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(val)}</td></tr>`)
    .join('')}</table>`;

export function renderModernDesign(doc: DesignDoc): string {
  const accent = safeAccent(doc.hotel.accentColor);
  const h = doc.hotel;
  const g = doc.guest;
  const s = doc.stay;
  const isFood = doc.kind === 'food';
  const contact = [h.phone ? `Ph: ${esc(h.phone)}` : '', h.email ? esc(h.email) : '', h.website ? esc(h.website) : ''].filter(Boolean).join(' &nbsp;·&nbsp; ');
  const bar = [
    h.gstin ? `GSTIN: ${esc(h.gstin)}` : '',
    h.stateCode ? `State Code: ${esc(h.stateCode)}` : '',
    h.sac ? `SAC: ${esc(h.sac)}` : '',
    h.fssai ? `FSSAI: ${esc(h.fssai)}` : '',
    s.placeOfSupply ? `Place of Supply: ${esc(s.placeOfSupply)}` : '',
  ].filter(Boolean);

  const billedTo = kv([
    ['Name', g.name],
    ['Company', g.company],
    ['GSTIN', g.gstin],
    ['Mobile', g.mobile],
    ['Address', g.address],
    ['Nationality', g.nationality],
    ['Tour No.', g.tourNo],
  ]);
  const details = isFood
    ? kv([
        ['Room', s.roomNo],
        ['Table', doc.order?.table || ''],
        ['Order Mode', doc.order?.mode || ''],
        ['Served By', doc.order?.servedBy || ''],
        ['Status', doc.order?.status || ''],
      ])
    : doc.eventRows
    ? kv(doc.eventRows)
    : kv([
        ['Room', [s.roomNo, s.roomType && !s.roomNo.includes(s.roomType) ? `(${s.roomType})` : ''].filter(Boolean).join(' ')],
        ['Check-in', s.checkIn],
        ['Check-out', s.checkOut],
        ['Nights', s.nights],
        ['Guests', s.pax],
        ['Plan', [s.mealPlan, s.occupancy].filter(Boolean).join(' · ')],
        ['GRC No.', g.grc],
        ['Planned Out', s.plannedOut],
      ]);

  const head = `
  <div class="md-head">
    <div class="md-brand">
      ${h.logoUrl ? `<img class="md-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
      <div>
        <div class="md-name">${esc(h.name)}</div>
        ${h.tagline ? `<div class="md-tag">${esc(h.tagline)}</div>` : ''}
        <div class="md-addr">${h.addressLines.map(esc).join(', ')}${contact ? `<br/>${contact}` : ''}</div>
      </div>
    </div>
    <div class="md-doc">
      <div class="md-title" style="${doc.isCreditNote ? 'color:#991B1B' : ''}">${esc(doc.title)}</div>
      <div>No. <b>${esc(doc.invoiceNo)}</b></div>
      <div>Date <b>${esc(doc.invoiceDate)}</b></div>
      ${doc.originalInvoice ? `<div>Against <b>${esc(doc.originalInvoice)}</b></div>` : ''}
      <div class="md-copy">${esc(doc.copyLabel)}</div>
    </div>
  </div>
  ${bar.length ? `<div class="md-bar">${bar.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
  <div class="md-cards">
    <div class="md-card"><div class="md-card-h">Billed To</div>${billedTo}</div>
    <div class="md-card"><div class="md-card-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details}</div>
  </div>`;

  const ledger = isFood
    ? `<table class="mm-ledger-table"><thead><tr><th style="width:6%">#</th><th style="width:48%">Item</th><th style="width:12%;text-align:center">Qty</th><th style="width:16%;text-align:right">Rate</th><th style="width:18%;text-align:right">Amount</th></tr></thead><tbody>${doc.lines
        .map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.description)}${l.detail ? `<div class="ds-small">${esc(l.detail)}</div>` : ''}</td><td class="ds-center">${l.qty ?? 1}</td><td class="ds-right ds-nowrap">${amt(Number(l.rate ?? l.amount))}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`)
        .join('')}</tbody></table>`
    : `<table class="mm-ledger-table"><thead><tr><th style="width:6%">#</th><th style="width:16%">Date</th><th style="width:48%">Description</th><th style="width:12%">SAC</th><th style="width:18%;text-align:right">Amount</th></tr></thead><tbody>${doc.lines
        .map((l, i) => `<tr><td>${i + 1}</td><td class="ds-nowrap">${esc(l.date)}</td><td>${esc(l.description).replace(/\n/g, '<br/>')}${l.room && s.roomCount > 1 ? `<div class="ds-small">Room ${esc(l.room)}</div>` : ''}</td><td>${esc(l.sac)}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`)
        .join('')}</tbody></table>`;

  const totals: string[] = [`<tr><td>Subtotal</td><td class="v">${amt(doc.subtotal)}</td></tr>`];
  if (doc.discount > 0) totals.push(`<tr><td>Discount</td><td class="v">-${amt(doc.discount)}</td></tr>`);
  if (doc.packaging > 0) totals.push(`<tr><td>Packaging</td><td class="v">${amt(doc.packaging)}</td></tr>`);
  if (doc.isTax) {
    for (const t of doc.taxRows) {
      totals.push(`<tr><td>CGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.cgst)}</td></tr>`);
      totals.push(`<tr><td>SGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.sgst)}</td></tr>`);
    }
  }
  totals.push(`<tr class="grand"><td>${doc.isCreditNote ? 'Credit Note Total' : 'Total'}</td><td class="v">₹ ${amt(doc.grandTotal)}</td></tr>`);
  if (!doc.isCreditNote) {
    if (doc.advance > 0.005) totals.push(`<tr><td>Advance</td><td class="v">${amt(doc.advance)}</td></tr>`);
    totals.push(`<tr><td>Paid</td><td class="v">${amt(doc.receipts)}</td></tr>`);
    totals.push(`<tr class="due"><td>${esc(doc.balanceLabel === 'Refund Due' ? 'Refund Due' : 'Balance Due')}</td><td class="v">₹ ${amt(doc.balance)}</td></tr>`);
  }

  const gstMini = doc.isTax
    ? `<table class="md-mini"><tr><th>GST</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total Tax</th></tr>${doc.taxRows
        .map((t) => `<tr><td>${pct(t.rate)}%</td><td>${amt(t.taxable)}</td><td>${amt(t.cgst)}</td><td>${amt(t.sgst)}</td><td>${amt(t.tax)}</td></tr>`)
        .join('')}${Math.abs(doc.nonTaxable) > 0.005 ? `<tr><td>Exempt</td><td>${amt(doc.nonTaxable)}</td><td>0.00</td><td>0.00</td><td>0.00</td></tr>` : ''}</table>`
    : '';
  const pays = doc.payments.length
    ? `<table class="md-mini"><tr><th>Payment</th><th>Date</th><th>Amount</th></tr>${doc.payments
        .map((p) => `<tr><td>${esc(p.method)}${p.reversed ? ' (Reversed)' : ''}${p.reference ? ` · ${esc(p.reference)}` : ''}</td><td>${esc(p.date)}</td><td>${amt(p.amount)}</td></tr>`)
        .join('')}</table>`
    : '';

  const tail = `
  <table class="md-sum ds-keep"><tbody><tr>
    <td class="md-left">
      <div class="md-words"><b>Amount in words</b>${esc(doc.amountInWords)}</div>
      ${gstMini}
      ${pays}
      ${doc.notes.length ? `<div class="ds-small">${esc(doc.notes.join(' '))}</div>` : ''}
    </td>
    <td><table class="md-tot">${totals.join('')}</table></td>
  </tr></tbody></table>`;

  const foot = `
  <table class="md-foot"><tr>
    <td style="width:34%"><div class="md-line">Guest Signature</div></td>
    <td style="width:32%" class="ds-center">${h.checkOutTime && !isFood ? `<div class="ds-small">Check-out time: ${esc(h.checkOutTime)}</div>` : ''}</td>
    <td style="width:34%" class="ds-right"><div class="ds-small" style="margin-bottom:18px;">For ${esc(h.name)}</div><div class="md-line">Authorised Signatory</div></td>
  </tr></table>
  <div class="md-thanks">${esc(doc.thankYou || `Thank you for choosing ${h.name}.`)}${h.jurisdiction ? ` &nbsp;·&nbsp; Subject to ${esc(h.jurisdiction)} jurisdiction` : ''}</div>`;

  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css: css(accent),
    head,
    foot,
    ledger,
    tail,
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}
