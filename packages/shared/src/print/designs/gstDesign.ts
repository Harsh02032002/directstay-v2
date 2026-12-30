/**
 * "GST Format" design: the boxed Indian GST invoice most accountants know from Tally / Busy. Hotel and invoice
 * details side by side, buyer and stay / order details below, an item table with HSN/SAC, a rate-wise GST summary,
 * the amount and the tax in words, and a declaration with the authorised signatory.
 */
import { amountToIndianWords } from '../../billing/billCalculator';
import { amt, DesignDoc, esc, pct } from './designDoc';
import { inkHex, normaliseHexColour, recolourMonoCss } from '../designColors';
import { BOXED_FRAME_CSS, renderDesignPage } from './designFrame';

const CSS = `
${BOXED_FRAME_CSS}
  body { font-size: 11.5px; line-height: 1.3; }
  .gs-top { display: flex; justify-content: space-between; align-items: center; padding: 4px 8px; border-bottom: 1px solid #000; }
  .gs-top b { font-size: 14px; letter-spacing: 1px; }
  .gs-grid { width: 100%; border-collapse: collapse; }
  .gs-grid > tbody > tr > td { border-bottom: 1px solid #000; vertical-align: top; padding: 5px 8px; }
  .gs-grid > tbody > tr > td + td { border-left: 1px solid #000; }
  .gs-hotel { display: flex; gap: 10px; align-items: flex-start; }
  .gs-logo { max-width: 80px; max-height: 60px; width: auto; height: auto; object-fit: contain; }
  .gs-name { font-size: 15px; font-weight: 800; }
  .gs-lbl { font-size: 10px; color: #444; }
  .gs-kv { width: 100%; border-collapse: collapse; }
  .gs-kv td { padding: 1px 0; vertical-align: top; }
  .gs-kv td.k { color: #333; width: 42%; padding-right: 6px; white-space: nowrap; }
  .gs-kv td.v { font-weight: 700; }
  .mm-ledger-table { font-size: 11.5px; }
  .mm-ledger-table th { border-bottom: 1px solid #000; padding: 4px 6px; font-weight: 700; text-align: left; background: #f2f2f2; }
  .mm-ledger-table th + th, .mm-ledger-table td + td { border-left: 1px solid #000; }
  .mm-ledger-table td { padding: 3.5px 6px; vertical-align: top; }
  .gs-tot { width: 100%; border-collapse: collapse; border-top: 1px solid #000; }
  .gs-tot td { padding: 1.5px 6px; }
  .gs-tot td.k { text-align: right; width: 78%; }
  .gs-tot td.v { text-align: right; white-space: nowrap; width: 22%; border-left: 1px solid #000; }
  .gs-tot tr.big td { font-weight: 800; font-size: 12.5px; border-top: 1px solid #000; }
  .gs-words { padding: 4px 8px; border-top: 1px solid #000; }
  .gs-hsn { width: 100%; border-collapse: collapse; border-top: 1px solid #000; font-size: 11px; }
  .gs-hsn th, .gs-hsn td { border-bottom: 1px solid #000; padding: 2px 6px; text-align: right; }
  .gs-hsn th + th, .gs-hsn td + td { border-left: 1px solid #000; }
  .gs-hsn th:first-child, .gs-hsn td:first-child { text-align: left; }
  .gs-hsn th { background: #f2f2f2; font-weight: 700; }
  .gs-foot { width: 100%; border-collapse: collapse; border-top: 1px solid #000; }
  .gs-foot td { vertical-align: top; padding: 6px 8px; }
  .gs-foot td + td { border-left: 1px solid #000; }
  .gs-gen { text-align: center; font-size: 10px; color: #444; padding: 3px 0 4px; border-top: 1px solid #000; }
`;

const kv = (rows: Array<[string, string]>) =>
  `<table class="gs-kv">${rows
    .filter(([, val]) => String(val || '').trim())
    .map(([k, val]) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(val)}</td></tr>`)
    .join('')}</table>`;

export function renderGstDesign(doc: DesignDoc): string {
  const h = doc.hotel;
  const g = doc.guest;
  const s = doc.stay;
  const isFood = doc.kind === 'food';

  const hotelBlock = `
    <div class="gs-hotel">
      ${h.logoUrl ? `<img class="gs-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
      <div>
        <div class="gs-name">${esc(h.name)}</div>
        ${h.tagline ? `<div style="font-style:italic;">${esc(h.tagline)}</div>` : ''}
        ${h.addressLines.map((l) => `<div>${esc(l)}</div>`).join('')}
        ${h.phone ? `<div>Phone: ${esc(h.phone)}</div>` : ''}
        ${h.email ? `<div>E-Mail: ${esc(h.email)}</div>` : ''}
        ${h.gstin ? `<div>GSTIN/UIN: <b>${esc(h.gstin)}</b></div>` : ''}
        ${h.stateCode ? `<div>State Name / Code: ${esc(h.stateCode)}</div>` : ''}
        ${h.fssai ? `<div>FSSAI Lic. No.: ${esc(h.fssai)}</div>` : ''}
      </div>
    </div>`;
  const invoiceBlock = kv([
    [doc.isCreditNote ? 'Credit Note No.' : 'Invoice No.', doc.invoiceNo],
    ['Dated', doc.invoiceDate],
    ['Against Invoice', doc.originalInvoice || ''],
    ['Reservation No.', isFood ? '' : g.reservationNo],
    ['GRC No.', g.grc],
    ['Place of Supply', s.placeOfSupply],
    ['Tour / Voucher No.', g.tourNo],
  ]);
  const buyer = `
    <div class="gs-lbl">Bill To (Recipient)</div>
    <div style="font-weight:800;font-size:12.5px;">${esc(g.company || g.name)}</div>
    ${g.company && g.name ? `<div>Guest: ${esc(g.name)}</div>` : ''}
    ${g.address ? `<div>${esc(g.address)}</div>` : ''}
    ${g.mobile ? `<div>Mobile: ${esc(g.mobile)}</div>` : ''}
    ${g.gstin ? `<div>GSTIN/UIN: <b>${esc(g.gstin)}</b></div>` : ''}
    ${g.nationality ? `<div>Nationality: ${esc(g.nationality)}</div>` : ''}`;
  const details = isFood
    ? kv([
        ['Room', s.roomNo],
        ['Table', doc.order?.table || ''],
        ['Order Mode', doc.order?.mode || ''],
        ['Served By', doc.order?.servedBy || ''],
      ])
    : doc.eventRows
    ? kv(doc.eventRows)
    : kv([
        ['Room No.', s.roomNo],
        ['Arrival', s.checkIn],
        ['Departure', s.checkOut],
        ['No. of Nights', s.nights],
        ['Pax', s.pax],
        ['Plan / Occupancy', [s.mealPlan, s.occupancy].filter(Boolean).join(' / ')],
      ]);

  const head = `
  <div class="gs-top"><span>${doc.isCreditNote ? '' : esc(doc.isTax ? 'Invoice under Section 31 of CGST Act' : 'Bill of Supply')}</span><b style="${doc.isCreditNote ? 'color:#991B1B' : normaliseHexColour(h.accentColor) ? `color:${inkHex(h.accentColor)}` : ''}">${esc(doc.title)}</b><span>(${esc(doc.copyLabel)})</span></div>
  <table class="gs-grid"><tbody>
    <tr><td style="width:56%">${hotelBlock}</td><td>${invoiceBlock}</td></tr>
    <tr><td>${buyer}</td><td><div class="gs-lbl">${isFood ? 'Order Details' : doc.eventRows ? 'Event Details' : 'Stay Details'}</div>${details}</td></tr>
  </tbody></table>`;

  const lineRows = doc.lines.map((l, i) => {
    const qty = l.qty ?? (l.kind === 'room' ? s.nightsCount : undefined);
    const rate = l.rate ?? (qty ? Math.abs(l.amount) / qty : undefined);
    return `<tr><td class="ds-center">${i + 1}</td><td>${esc(l.description).replace(/\n/g, '<br/>')}${l.detail ? `<div class="ds-small">${esc(l.detail)}</div>` : ''}${!isFood && l.date ? `<div class="ds-small">${esc(l.date)}${l.room && s.roomCount > 1 ? ` · Room ${esc(l.room)}` : ''}</div>` : ''}</td><td>${esc(l.sac)}</td><td class="ds-center">${qty ?? ''}</td><td class="ds-right ds-nowrap">${rate !== undefined ? amt(rate) : ''}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`;
  });
  const ledger = `<table class="mm-ledger-table"><thead><tr><th style="width:6%" class="ds-center">Sl</th><th style="width:44%">Particulars</th><th style="width:12%">HSN/SAC</th><th style="width:9%" class="ds-center">Qty</th><th style="width:13%" class="ds-right">Rate</th><th style="width:16%" class="ds-right">Amount</th></tr></thead><tbody>${lineRows.join('')}</tbody></table>`;

  const tot: string[] = [`<tr><td class="k">Sub Total</td><td class="v">${amt(doc.subtotal)}</td></tr>`];
  if (doc.discount > 0) tot.push(`<tr><td class="k">Less: Discount</td><td class="v">-${amt(doc.discount)}</td></tr>`);
  if (doc.packaging > 0) tot.push(`<tr><td class="k">Packaging</td><td class="v">${amt(doc.packaging)}</td></tr>`);
  for (const t of doc.taxRows) {
    tot.push(`<tr><td class="k">Output CGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.cgst)}</td></tr>`);
    tot.push(`<tr><td class="k">Output SGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.sgst)}</td></tr>`);
  }
  tot.push(`<tr class="big"><td class="k">Total</td><td class="v">₹ ${amt(doc.grandTotal)}</td></tr>`);
  if (!doc.isCreditNote) {
    if (doc.advance > 0.005) tot.push(`<tr><td class="k">Less: Advance</td><td class="v">${amt(doc.advance)}</td></tr>`);
    tot.push(`<tr><td class="k">Received</td><td class="v">${amt(doc.receipts)}</td></tr>`);
    tot.push(`<tr class="big"><td class="k">${esc(doc.balanceLabel === 'Refund Due' ? 'Refund Due' : 'Balance Payable')}</td><td class="v">₹ ${amt(doc.balance)}</td></tr>`);
  }

  const hsn = doc.isTax
    ? `<table class="gs-hsn ds-keep"><tr><th>GST Rate</th><th>Taxable Value</th><th>CGST Rate</th><th>CGST Amount</th><th>SGST Rate</th><th>SGST Amount</th><th>Total Tax</th></tr>${doc.taxRows
        .map((t) => `<tr><td>${pct(t.rate)}%</td><td>${amt(t.taxable)}</td><td>${pct(t.rate / 2)}%</td><td>${amt(t.cgst)}</td><td>${pct(t.rate / 2)}%</td><td>${amt(t.sgst)}</td><td>${amt(t.tax)}</td></tr>`)
        .join('')}${Math.abs(doc.nonTaxable) > 0.005 ? `<tr><td>Exempt</td><td>${amt(doc.nonTaxable)}</td><td>-</td><td>0.00</td><td>-</td><td>0.00</td><td>0.00</td></tr>` : ''}<tr><th>Total</th><th>${amt(doc.taxRows.reduce((a, t) => a + t.taxable, 0) + doc.nonTaxable)}</th><th></th><th>${amt(doc.taxRows.reduce((a, t) => a + t.cgst, 0))}</th><th></th><th>${amt(doc.taxRows.reduce((a, t) => a + t.sgst, 0))}</th><th>${amt(doc.totalTax)}</th></tr></table>
      <div class="gs-words ds-keep">Tax Amount (in words): <b>INR ${esc(amountToIndianWords(Math.abs(doc.totalTax)))}</b></div>`
    : `<div class="gs-words ds-keep">GST not charged (Bill of Supply).</div>`;
  const pays = doc.payments.length
    ? `<div class="gs-words ds-keep ds-small">Payments: ${doc.payments
        .map((p) => `${esc(p.date)} ${esc(p.method)}${p.reversed ? ' (Reversed)' : ''}${p.reference ? ` (${esc(p.reference)})` : ''} ${amt(p.amount)}`)
        .join(' &nbsp;|&nbsp; ')}</div>`
    : '';

  const tail = `
  <table class="gs-tot ds-keep">${tot.join('')}</table>
  <div class="gs-words ds-keep">Amount Chargeable (in words): <b>INR ${esc(doc.amountInWords)}</b></div>
  ${hsn}
  ${pays}
  ${doc.notes.length ? `<div class="gs-words ds-keep ds-small">${esc(doc.notes.join(' '))}</div>` : ''}`;

  const foot = `
  <table class="gs-foot"><tr>
    <td style="width:56%"><div style="font-weight:700;text-decoration:underline;">Declaration</div><div>We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.</div>
      <div style="margin-top:14px;" class="ds-small">Guest Signature: ____________________</div></td>
    <td class="ds-right"><div style="font-weight:700;">for ${esc(h.name)}</div><div style="height:34px;"></div><div>Authorised Signatory</div></td>
  </tr></table>
  <div class="gs-gen">${h.jurisdiction ? `SUBJECT TO ${esc(h.jurisdiction.toUpperCase())} JURISDICTION &nbsp;·&nbsp; ` : ''}This is a Computer Generated Invoice</div>`;

  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css: recolourMonoCss(CSS, h.accentColor),
    head,
    foot,
    ledger,
    tail,
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}
