/**
 * "Hotel Register" design: laid out like the pre-printed hotel bill books many Indian hotels use (their
 * room and food bills). Room bill: logo + name left, GST details right, dotted guest fields, a Date / Plan /
 * Occupancy / Rate / Rooms / Days strip, Date / Description / Amount, payment-mode boxes, a CGST / SGST table and
 * check-out time + jurisdiction at the foot. Food bill: logo + name left and GSTIN right (same header row as the
 * room bill), Particulars / Qty / Rate / Amount with Sub Total, Discount, SGST, CGST and Net Amount.
 */
import {
  amt,
  DesignDoc,
  esc,
  PAYMENT_MODE_LABELS,
  PaymentModeKey,
  paymentModesUsed,
  pct,
  slashDate,
} from './designDoc';
import { inkHex, normaliseHexColour, recolourMonoCss } from '../designColors';
import { amountToIndianWords } from '../../billing/billCalculator';
import { BOXED_FRAME_CSS, renderDesignPage } from './designFrame';

const CSS = `
${BOXED_FRAME_CSS}
  body { font-size: 12px; line-height: 1.3; }
  .lg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; padding: 8px 12px 6px; border-bottom: 1.6px solid #000; }
  .lg-head-left { flex: 1; min-width: 0; }
  .lg-brand-row { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
  .lg-logo { display: block; max-width: 130px; max-height: 78px; width: auto; height: auto; object-fit: contain; }
  .lg-wide .lg-namebox { display: none; }
  .lg-brand-row.lg-wide .lg-logo { max-width: 330px; max-height: 92px; }
  .lg-name { font-family: Georgia, 'Times New Roman', serif; font-size: 19px; font-weight: 700; letter-spacing: 0.6px; border-bottom: 1px solid #000; padding-bottom: 1px; display: inline-block; }
  .lg-tag { font-family: Georgia, 'Times New Roman', serif; font-style: italic; font-size: 12.5px; margin-top: 2px; padding-left: 18px; }
  .lg-addr { font-size: 12px; line-height: 1.35; }
  .lg-head-right { text-align: left; font-size: 12px; line-height: 1.45; flex-shrink: 0; max-width: 46%; }
  .lg-food-head { padding: 8px 12px 8px; border-bottom: 1.6px solid #000; }
  .lg-food-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; margin-bottom: 4px; }
  .lg-food-gst { text-align: right; font-weight: 700; font-size: 12px; flex-shrink: 0; }
  .lg-food-bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 14px; font-size: 12px; line-height: 1.5; font-weight: 600; }
  .lg-title { display: flex; justify-content: space-between; align-items: center; padding: 3px 12px; border-bottom: 1px solid #000; font-size: 11px; }
  .lg-title b { font-size: 12.5px; letter-spacing: 0.4px; }
  .lg-meta { width: 100%; border-collapse: collapse; font-size: 12px; }
  .lg-meta td { padding: 2px 6px 1px; vertical-align: bottom; }
  .lg-meta td.k { white-space: nowrap; font-weight: 700; width: 1%; padding-left: 12px; }
  .lg-meta td.v { border-bottom: 1px dotted #555; }
  .lg-meta tr:last-child td { padding-bottom: 4px; }
  .lg-strip { width: 100%; border-collapse: collapse; font-size: 12px; border-top: 1.6px solid #000; }
  .lg-strip th { background: #d9d9d9; font-weight: 700; padding: 3px 8px; text-align: left; border-bottom: 1px solid #000; }
  .lg-strip td { padding: 2px 8px 3px; border-bottom: 1.6px solid #000; }
  .mm-ledger-table { font-size: 12px; }
  .mm-ledger-table th { background: #d9d9d9; font-weight: 700; padding: 4px 8px; text-align: left; border-bottom: 1px solid #000; }
  .mm-ledger-table th + th, .mm-ledger-table td + td { border-left: 1px solid #000; }
  .mm-ledger-table td { padding: 3px 8px; vertical-align: top; }
  .lg-total { width: 100%; border-collapse: collapse; border-top: 1px solid #000; font-size: 12px; }
  .lg-total td { padding: 4px 8px; font-weight: 700; }
  .lg-sum { width: 100%; border-collapse: collapse; border-top: 1.6px solid #000; font-size: 12px; }
  .lg-sum > tbody > tr > td { vertical-align: top; padding: 0; }
  .lg-sum-left { width: 56%; border-right: 1px solid #000; padding: 5px 10px 6px !important; }
  .lg-sum-right { width: 44%; }
  .lg-modes { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 12px; margin: 3px 0 5px; font-weight: 700; }
  .lg-box { display: inline-block; width: 22px; height: 13px; border: 1px solid #000; vertical-align: middle; margin-left: 4px; text-align: center; line-height: 12px; font-size: 11px; }
  .lg-tax { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .lg-tax th, .lg-tax td { border: 1px solid #000; padding: 2px 6px; text-align: center; }
  .lg-tax th { font-weight: 700; background: #f2f2f2; }
  .lg-tax td.l { text-align: left; }
  .lg-tot { width: 100%; border-collapse: collapse; font-size: 12px; }
  .lg-tot td { padding: 1.5px 10px; }
  .lg-tot td.k { font-weight: 700; }
  .lg-tot td.v { text-align: right; white-space: nowrap; }
  .lg-tot tr.big td { font-weight: 700; font-size: 13px; border-top: 1px solid #000; padding-top: 3px; padding-bottom: 3px; }
  .lg-words { padding: 4px 12px; border-top: 1px solid #000; font-size: 12px; font-style: italic; }
  .lg-words b { font-style: normal; }
  .lg-key { text-align: center; font-weight: 700; letter-spacing: 0.3px; padding: 3px 12px; border-top: 1px solid #000; }
  .lg-sign { width: 100%; border-collapse: collapse; border-top: 1.6px solid #000; font-size: 12px; }
  .lg-sign td { vertical-align: bottom; padding: 6px 12px 5px; }
  .lg-line { display: inline-block; min-width: 150px; border-top: 1px solid #000; padding-top: 3px; font-weight: 700; text-align: center; }
  .lg-foot-mid { text-align: center; line-height: 1.5; }
  .lg-foot-mid b { font-size: 12.5px; }
`;

const v = (s: unknown) => esc(String(s ?? '').trim());

function metaRow(k1: string, v1: string, k2?: string, v2?: string): string {
  if (k2 === undefined) return `<tr><td class="k">${esc(k1)}</td><td class="v" colspan="3">${v1}</td></tr>`;
  return `<tr><td class="k">${esc(k1)}</td><td class="v">${v1}</td><td class="k">${esc(k2)}</td><td class="v">${v2 ?? ''}</td></tr>`;
}

// A wide logo (more than 2.2× as wide as tall) usually already carries the hotel name and tagline, like a printed
// letterhead. Then only the logo is shown, larger, so the name is not printed twice. Decided when the image loads,
// before the page-splitting script measures the bill.
const WIDE_LOGO_ONLOAD =
  "if(this.naturalWidth>2.2*this.naturalHeight){var r=this.closest('[data-lg-brand]');if(r)r.classList.add('lg-wide');}";

function logoImg(doc: DesignDoc, cls = 'lg-logo'): string {
  return doc.hotel.logoUrl
    ? `<img class="${cls}" src="${esc(doc.hotel.logoUrl)}" alt="${esc(doc.hotel.name)}" onload="${WIDE_LOGO_ONLOAD}"/>`
    : '';
}

function nameBlock(doc: DesignDoc): string {
  return `<div class="lg-namebox"><div class="lg-name">${esc(doc.hotel.name.toUpperCase())}</div>${
    doc.hotel.tagline ? `<div class="lg-tag">${esc(doc.hotel.tagline)}</div>` : ''
  }</div>`;
}

function titleBar(doc: DesignDoc): string {
  const ref = doc.isCreditNote && doc.originalInvoice ? `Against Invoice ${esc(doc.originalInvoice)}` : '';
  return `<div class="lg-title"><span>${ref}</span><b style="color:${doc.isCreditNote ? '#991B1B' : normaliseHexColour(doc.hotel.accentColor) ? inkHex(doc.hotel.accentColor) : '#000'}">${esc(doc.title)}</b><span>${esc(doc.copyLabel)}</span></div>`;
}

function roomHead(doc: DesignDoc): string {
  const h = doc.hotel;
  const left = [...h.addressLines.map((l) => `<div>${esc(l)}</div>`), h.phone ? `<div>Phone :- ${esc(h.phone)}</div>` : ''].join('');
  const right = [
    h.gstin ? `<div>GSTIN :- ${esc(h.gstin)}</div>` : '',
    h.stateCode ? `<div>State Code :- ${esc(h.stateCode)}</div>` : '',
    h.sac ? `<div>Room SAC Code :- ${esc(h.sac)}</div>` : '',
    h.website ? `<div>Website :- ${esc(h.website)}</div>` : '',
    h.email ? `<div>Email :- ${esc(h.email)}</div>` : '',
  ].join('');
  const s = doc.stay;
  const g = doc.guest;
  const billTo = g.company || g.name;
  const event = doc.eventRows ? Object.fromEntries(doc.eventRows) : null;
  const meta = [
    metaRow('Invoice No.', v(doc.invoiceNo), 'Bill Date', v(slashDate(doc.invoiceDate))),
    metaRow('Name of Receiver / Bill To', v(billTo)),
    metaRow('Guest Name', v(g.name), 'Mobile', v(g.mobile)),
    metaRow('Address', v(g.address)),
    doc.isTax ? metaRow('Recipient GSTIN', v(g.gstin), 'Company Name', v(g.company)) : metaRow('Company Name', v(g.company)),
    metaRow('Nationality', v(g.nationality), 'GRC No.', v(g.grc)),
    metaRow('Voucher/Tour No.', v(g.tourNo)),
    ...(event
      ? [metaRow('Hall', v(event.Hall), 'Event', v(event.Event)), metaRow('Event Date', v(slashDate(event['Event Date'])), 'Timing', v(event.Timing)), metaRow('Guests', v(event.Guests))]
      : [
          metaRow('Arrival Date', v(slashDate(s.checkIn)), 'Departure Date', v(slashDate(s.checkOut))),
          metaRow('Room No', v(s.roomNo), 'Pax', v(s.pax)),
        ]),
  ];
  if (s.plannedOut) meta.push(metaRow('Planned Departure', v(slashDate(s.plannedOut))));

  const roomRates = Array.from(new Set(doc.lines.filter((l) => l.kind === 'room' && l.rate).map((l) => Number(l.rate).toFixed(2))));
  const rateCell = roomRates.length > 1 ? 'As below' : amt(Number(roomRates[0] ?? s.rate));
  return `
  <div class="lg-head">
    <div class="lg-head-left">
      <div class="lg-brand-row" data-lg-brand>${logoImg(doc)}${nameBlock(doc)}</div>
      <div class="lg-addr">${left}</div>
    </div>
    <div class="lg-head-right">${right}</div>
  </div>
  ${titleBar(doc)}
  <table class="lg-meta">${meta.join('')}</table>
  ${event ? '' : `<table class="lg-strip">
    <tr><th style="width:18%">Date</th><th style="width:12%">Plan</th><th style="width:18%">Occupancy</th><th style="width:18%" class="ds-right">Rate</th><th style="width:16%" class="ds-center">No of Rooms</th><th style="width:18%" class="ds-center">No of Days</th></tr>
    <tr><td>${v(slashDate(s.arrivalDate || doc.invoiceDate))}</td><td>${v(s.mealPlan)}</td><td>${v(s.occupancy)}</td><td class="ds-right">${esc(rateCell)}</td><td class="ds-center">${s.roomCount}</td><td class="ds-center">${v(s.nights)}</td></tr>
  </table>`}`;
}

function foodHead(doc: DesignDoc): string {
  const h = doc.hotel;
  const left = [
    ...h.addressLines.map((l) => `<div>${esc(l)}</div>`),
    h.phone ? `<div>Phone :- ${esc(h.phone)}</div>` : '',
    h.website || h.email
      ? `<div>${[h.website ? `Website :- ${esc(h.website)}` : '', h.email ? `Email :- ${esc(h.email)}` : ''].filter(Boolean).join(' , ')}</div>`
      : '',
  ].join('');
  const right = [
    h.stateCode ? `<div>State Code :- ${esc(h.stateCode)}</div>` : '',
    h.sac ? `<div>SAC Code :- ${esc(h.sac)}</div>` : '',
    h.fssai ? `<div>FSSAI Number :- ${esc(h.fssai)}</div>` : '',
  ].join('');
  const g = doc.guest;
  const meta = [
    metaRow('Bill No.', v(doc.invoiceNo), 'Date', v(slashDate(doc.invoiceDate))),
    metaRow('Name', v(g.name), 'Company', v(g.company)),
    metaRow('Address', v(g.address), 'Mobile', v(g.mobile)),
    metaRow('Tour No', v(g.tourNo), 'GSTIN', doc.isTax ? v(g.gstin) : ''),
  ];
  const room = doc.stay.roomNo || '';
  const extra = [doc.order?.table ? `Table ${doc.order.table}` : '', doc.order?.mode || ''].filter(Boolean).join(' • ');
  if (room || extra) meta.push(metaRow('Room No', v(room), 'Order', v(extra)));
  return `
  <div class="lg-food-head">
    <div class="lg-food-top">
      <div class="lg-brand-row" data-lg-brand>${logoImg(doc)}${nameBlock(doc)}</div>
      ${h.gstin ? `<div class="lg-food-gst">GSTIN :- ${esc(h.gstin)}</div>` : ''}
    </div>
    <div class="lg-food-bottom"><div>${left}</div><div>${right}</div></div>
  </div>
  ${titleBar(doc)}
  <table class="lg-meta">${meta.join('')}</table>`;
}

function taxLabel(doc: DesignDoc, rate: number): string {
  if (doc.taxRows.length > 1) return `GST ${pct(rate)}%`;
  const parts = doc.components.filter((c) => c !== 'Other');
  return parts.length ? parts.join(' & ') : `GST ${pct(rate)}%`;
}

function roomTail(doc: DesignDoc): string {
  const modes = paymentModesUsed(doc.payments);
  const modeBoxes = (Object.keys(PAYMENT_MODE_LABELS) as PaymentModeKey[])
    .map((k) => `<span>${esc(PAYMENT_MODE_LABELS[k])}<span class="lg-box">${modes.has(k) ? '&#10003;' : ''}</span></span>`)
    .join('');
  const taxTable = doc.isTax
    ? `<table class="lg-tax"><tr><th>Tax Rate</th><th>CGST</th><th>SGST</th><th>Total</th></tr>${doc.taxRows
        .map((t) => `<tr><td class="l">${esc(taxLabel(doc, t.rate))}</td><td>${pct(t.rate / 2)} %</td><td>${pct(t.rate / 2)} %</td><td>${amt(t.tax)}</td></tr>`)
        .join('')}</table>`
    : `<div class="ds-small">GST not charged on this bill.</div>`;
  const remark = doc.notes.join(' ');
  const payLine = doc.payments.length
    ? `<div class="ds-small" style="margin-top:5px;">${doc.payments
        .map((p) => `${esc(slashDate(p.date))} ${esc(p.method)}${p.reference ? ` (${esc(p.reference)})` : ''}: ${amt(p.amount)}`)
        .join(' &nbsp;|&nbsp; ')}</div>`
    : '';

  const rows: string[] = [];
  if (doc.discount > 0) {
    rows.push(`<tr><td class="k">Gross Amount</td><td class="v">${amt(doc.subtotal)}</td></tr>`);
    rows.push(`<tr><td class="k">Less Discount</td><td class="v">-${amt(doc.discount)}</td></tr>`);
  }
  if (doc.isTax) {
    const taxable = doc.taxRows.reduce((s, t) => s + t.taxable, 0);
    rows.push(`<tr><td class="k">Taxable Amt</td><td class="v">${amt(taxable)}</td></tr>`);
    if (Math.abs(doc.nonTaxable) > 0.005) rows.push(`<tr><td class="k">Non-Taxable Amt</td><td class="v">${amt(doc.nonTaxable)}</td></tr>`);
    for (const t of doc.taxRows) {
      rows.push(`<tr><td class="k">CGST @ ${pct(t.rate / 2)}</td><td class="v">${amt(t.cgst)}</td></tr>`);
      rows.push(`<tr><td class="k">SGST @ ${pct(t.rate / 2)}</td><td class="v">${amt(t.sgst)}</td></tr>`);
    }
  } else {
    rows.push(`<tr><td class="k">Amount</td><td class="v">${amt(doc.netSubtotal)}</td></tr>`);
  }
  rows.push(`<tr class="big"><td class="k">${doc.isCreditNote ? 'Credit Note Amount' : 'Total Amount'}</td><td class="v">${amt(doc.grandTotal)}</td></tr>`);
  if (!doc.isCreditNote) {
    rows.push(`<tr><td class="k">Advance / Paid</td><td class="v">${amt(doc.receipts)}</td></tr>`);
    rows.push(`<tr class="big"><td class="k">${doc.balanceLabel === 'Refund Due' ? 'Refund Due' : 'Net Payable'}</td><td class="v">${amt(doc.balance)}</td></tr>`);
  }

  return `
  <table class="lg-total ds-keep"><tr><td style="width:80%" class="ds-right">Total</td><td style="width:20%" class="ds-right">${amt(doc.netSubtotal)}</td></tr></table>
  <table class="lg-sum ds-keep"><tbody><tr>
    <td class="lg-sum-left">
      <div><b>Remark:</b> ${esc(remark)}</div>
      <div class="lg-modes"><span>Payment Mode:</span>${modeBoxes}</div>
      ${taxTable}
      ${payLine}
    </td>
    <td class="lg-sum-right"><table class="lg-tot">${rows.join('')}</table></td>
  </tr></tbody></table>
  <div class="lg-words ds-keep"><b>In Word :</b> ${esc(doc.amountInWords)}</div>
  ${doc.isCreditNote ? '' : `<div class="lg-key ds-keep">PLEASE RETURN YOUR KEY ON DEPARTURE</div>`}`;
}

function foodTail(doc: DesignDoc): string {
  const rows: string[] = [`<tr><td class="k">Sub Total</td><td class="v">${amt(doc.subtotal)}</td></tr>`];
  if (doc.discount > 0) rows.push(`<tr><td class="k">Discount Amt</td><td class="v">${amt(doc.discount)}</td></tr>`);
  if (doc.packaging > 0) rows.push(`<tr><td class="k">Packaging</td><td class="v">${amt(doc.packaging)}</td></tr>`);
  if (doc.isTax) {
    for (const t of doc.taxRows) {
      rows.push(`<tr><td class="k">SGST @ ${pct(t.rate / 2)}</td><td class="v">${amt(t.sgst)}</td></tr>`);
      rows.push(`<tr><td class="k">CGST @ ${pct(t.rate / 2)}</td><td class="v">${amt(t.cgst)}</td></tr>`);
    }
    if (Math.abs(doc.nonTaxable) > 0.005) rows.push(`<tr><td class="k">Non-Taxable Amt</td><td class="v">${amt(doc.nonTaxable)}</td></tr>`);
  }
  // Food bills print the Net Amount in whole rupees (nearest rupee: 50 paise and above goes up), with the
  // difference on a Round Off line, and the amount in words matches it. Credit notes keep exact paise.
  const exactNet = Math.round(doc.grandTotal * 100) / 100;
  const roundNet = !doc.isCreditNote;
  const netShown = roundNet ? Math.round(exactNet) : exactNet;
  const roundOff = Math.round((netShown - exactNet) * 100) / 100;
  if (roundNet && Math.abs(roundOff) >= 0.005) {
    rows.push(`<tr><td class="k">Round Off</td><td class="v">${roundOff > 0 ? '+' : '-'}${amt(Math.abs(roundOff))}</td></tr>`);
  }
  rows.push(`<tr class="big"><td class="k">Net Amount</td><td class="v">${amt(netShown)}</td></tr>`);
  if (!doc.isCreditNote && doc.advance > 0.005) rows.push(`<tr><td class="k">Less Advance</td><td class="v">${amt(doc.advance)}</td></tr>`);
  const balanceShown = roundNet ? Math.round(doc.balance) : doc.balance;
  if (!doc.isCreditNote && balanceShown > 0.005) {
    rows.push(`<tr><td class="k">Paid</td><td class="v">${amt(doc.receipts)}</td></tr>`);
    rows.push(`<tr class="big"><td class="k">${esc(doc.balanceLabel === 'Refund Due' ? 'Refund Due' : 'Balance Due')}</td><td class="v">${amt(balanceShown)}</td></tr>`);
  }
  const words = roundNet ? amountToIndianWords(netShown) : doc.amountInWords;
  const paid = doc.payments.filter((p) => Math.abs(p.amount) > 0.005);
  const payLine = paid.length
    ? `<div class="ds-small" style="margin-top:8px;">${paid.map((p) => `${esc(p.method)}${p.reference ? ` (${esc(p.reference)})` : ''}: ${amt(p.amount)}`).join(' &nbsp;|&nbsp; ')}</div>`
    : '';
  return `
  <table class="lg-total ds-keep"><tr><td style="width:80%" class="ds-right">Total</td><td style="width:20%" class="ds-right">${amt(doc.subtotal)}</td></tr></table>
  <table class="lg-sum ds-keep"><tbody><tr>
    <td class="lg-sum-left"><div style="font-weight:700;">${esc(words)}</div>${payLine}${doc.notes.length ? `<div class="ds-small">${esc(doc.notes.join(' '))}</div>` : ''}</td>
    <td class="lg-sum-right"><table class="lg-tot">${rows.join('')}</table></td>
  </tr></tbody></table>`;
}

function roomLedger(doc: DesignDoc): string {
  const rows = doc.lines.map((l) => {
    const isRoom = l.kind === 'room';
    const main = isRoom ? `TARIFF ${esc(l.room)}` : esc(l.description).replace(/\n/g, '<br/>');
    const detail = isRoom ? esc(l.description) : l.detail ? esc(l.detail) : '';
    return `<tr><td class="ds-nowrap">${esc(slashDate(l.date))}</td><td>${main}${detail ? `<div class="ds-small">${detail}</div>` : ''}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`;
  });
  if (doc.discount > 0) rows.push(`<tr><td></td><td>Less: Discount</td><td class="ds-right ds-nowrap">-${amt(doc.discount)}</td></tr>`);
  return `<table class="mm-ledger-table"><thead><tr><th style="width:16%">Date</th><th style="width:64%">Description</th><th style="width:20%" class="ds-right">Amount</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function foodLedger(doc: DesignDoc): string {
  const rows = doc.lines.map(
    (l) =>
      `<tr><td>${esc(l.description)}${l.detail ? `<div class="ds-small">${esc(l.detail)}</div>` : ''}</td><td class="ds-center">${l.qty ?? 1}</td><td class="ds-right ds-nowrap">${amt(Number(l.rate ?? l.amount))}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`
  );
  return `<table class="mm-ledger-table"><thead><tr><th style="width:50%">Particulars</th><th style="width:12%" class="ds-center">Qty</th><th style="width:18%" class="ds-right">Rate</th><th style="width:20%" class="ds-right">Amount</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function roomFoot(doc: DesignDoc): string {
  const h = doc.hotel;
  return `
  <table class="lg-sign"><tr>
    <td style="width:32%">
      <div style="margin-bottom:22px;">If Not Settled</div>
      <div class="lg-line">Guest's Signature</div>
      <div style="margin-top:3px;font-weight:700;">E. &amp; O.E.</div>
    </td>
    <td style="width:40%" class="lg-foot-mid">
      ${h.checkOutTime ? `<div><b>CHECK OUT TIME: ${esc(h.checkOutTime)}</b></div>` : ''}
      <div>${esc(doc.thankYou || 'Thank You for Honouring us by your visit')}</div>
      ${h.jurisdiction ? `<div>(Subject to ${esc(h.jurisdiction)} Jurisdiction)</div>` : ''}
    </td>
    <td style="width:28%" class="ds-right"><div class="lg-line">Cashier's Signature</div></td>
  </tr></table>`;
}

function foodFoot(doc: DesignDoc): string {
  return `
  <table class="lg-sign"><tr>
    <td style="width:50%">
      <div style="font-weight:700;margin-bottom:6px;">Guest Sign.</div>
      <div>If Not Settled</div>
    </td>
    <td style="width:50%" class="ds-right">
      <div style="font-weight:700;margin-bottom:22px;">For ${esc(doc.hotel.name)}</div>
      <div style="font-weight:700;">Authorised Signatory</div>
      <div style="font-weight:700;">(E.&amp; O.E.)</div>
    </td>
  </tr></table>
  ${doc.hotel.jurisdiction ? `<div class="ds-center ds-small" style="padding:0 0 4px;">(Subject to ${esc(doc.hotel.jurisdiction)} Jurisdiction)</div>` : ''}`;
}

export function renderLedgerDesign(doc: DesignDoc): string {
  const isFood = doc.kind === 'food';
  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css: recolourMonoCss(CSS, doc.hotel.accentColor),
    head: isFood ? foodHead(doc) : roomHead(doc),
    foot: isFood ? foodFoot(doc) : roomFoot(doc),
    ledger: isFood ? foodLedger(doc) : roomLedger(doc),
    tail: isFood ? foodTail(doc) : roomTail(doc),
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}
