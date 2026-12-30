/**
 * Three more bill designs for the Tax Setup → Invoice Templates gallery:
 *  - 'royal'     Royal Gold: centred serif name between gold rules, navy title band, gold totals. Luxury hotels.
 *  - 'minimal'   Minimal: black and grey only, thin lines, no fills. Low ink, laser and inkjet friendly.
 *  - 'executive' Executive: dark full-width header with the name in white, colour stripe, detail cards.
 * Like every alternative design they only lay out the stored amounts of the DesignDoc; nothing is recalculated.
 */
import { amt, DesignDoc, esc, pct } from './designDoc';
import { renderDesignPage } from './designFrame';
import { safeAccent } from './modernDesign';
import { inkHex, isLightHex, normaliseHexColour, tintHex } from '../designColors';

export type PremiumDesignId = 'royal' | 'minimal' | 'executive';

export const kvRows = (rows: Array<[string, string]>) =>
  rows
    .filter(([, val]) => String(val || '').trim())
    .map(([k, val]) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(val)}</td></tr>`)
    .join('');

export function partyRows(doc: DesignDoc): Array<[string, string]> {
  const g = doc.guest;
  return [
    ['Name', g.name],
    ['Company', g.company],
    ['GSTIN', g.gstin],
    ['Mobile', g.mobile],
    ['Address', g.address],
    ['Nationality', g.nationality],
    ['Tour No.', g.tourNo],
  ];
}

export function detailRows(doc: DesignDoc): Array<[string, string]> {
  const s = doc.stay;
  if (doc.kind === 'food') {
    return [
      ['Room', s.roomNo],
      ['Table', doc.order?.table || ''],
      ['Order Mode', doc.order?.mode || ''],
      ['Served By', doc.order?.servedBy || ''],
      ['Status', doc.order?.status || ''],
    ];
  }
  if (doc.eventRows) return doc.eventRows;
  return [
    ['Room', [s.roomNo, s.roomType && !s.roomNo.includes(s.roomType) ? `(${s.roomType})` : ''].filter(Boolean).join(' ')],
    ['Check-in', s.checkIn],
    ['Check-out', s.checkOut],
    ['Nights', s.nights],
    ['Guests', s.pax],
    ['Plan', [s.mealPlan, s.occupancy].filter(Boolean).join(' · ')],
    ['GRC No.', doc.guest.grc],
    ['Planned Out', s.plannedOut],
  ];
}

export function taxIds(doc: DesignDoc): string[] {
  const h = doc.hotel;
  return [
    h.gstin ? `GSTIN: ${esc(h.gstin)}` : '',
    h.stateCode ? `State Code: ${esc(h.stateCode)}` : '',
    h.sac ? `SAC: ${esc(h.sac)}` : '',
    h.fssai ? `FSSAI: ${esc(h.fssai)}` : '',
    doc.stay.placeOfSupply ? `Place of Supply: ${esc(doc.stay.placeOfSupply)}` : '',
  ].filter(Boolean);
}

export function contactLine(doc: DesignDoc): string {
  const h = doc.hotel;
  return [h.phone ? `Ph: ${esc(h.phone)}` : '', h.email ? esc(h.email) : '', h.website ? esc(h.website) : '']
    .filter(Boolean)
    .join(' &nbsp;·&nbsp; ');
}

export function itemTable(doc: DesignDoc): string {
  const s = doc.stay;
  if (doc.kind === 'food') {
    return `<table class="mm-ledger-table"><thead><tr><th style="width:6%">#</th><th style="width:48%">Item</th><th style="width:12%;text-align:center">Qty</th><th style="width:16%;text-align:right">Rate</th><th style="width:18%;text-align:right">Amount</th></tr></thead><tbody>${doc.lines
      .map(
        (l, i) =>
          `<tr><td>${i + 1}</td><td>${esc(l.description)}${l.detail ? `<div class="ds-small">${esc(l.detail)}</div>` : ''}</td><td class="ds-center">${l.qty ?? 1}</td><td class="ds-right ds-nowrap">${amt(Number(l.rate ?? l.amount))}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`
      )
      .join('')}</tbody></table>`;
  }
  return `<table class="mm-ledger-table"><thead><tr><th style="width:6%">#</th><th style="width:16%">Date</th><th style="width:48%">Description</th><th style="width:12%">SAC</th><th style="width:18%;text-align:right">Amount</th></tr></thead><tbody>${doc.lines
    .map(
      (l, i) =>
        `<tr><td>${i + 1}</td><td class="ds-nowrap">${esc(l.date)}</td><td>${esc(l.description).replace(/\n/g, '<br/>')}${l.room && s.roomCount > 1 ? `<div class="ds-small">Room ${esc(l.room)}</div>` : ''}</td><td>${esc(l.sac)}</td><td class="ds-right ds-nowrap">${amt(l.amount)}</td></tr>`
    )
    .join('')}</tbody></table>`;
}

export function totalRows(doc: DesignDoc): string {
  const rows: string[] = [`<tr><td>Subtotal</td><td class="v">${amt(doc.subtotal)}</td></tr>`];
  if (doc.discount > 0) rows.push(`<tr><td>Discount</td><td class="v">-${amt(doc.discount)}</td></tr>`);
  if (doc.packaging > 0) rows.push(`<tr><td>Packaging</td><td class="v">${amt(doc.packaging)}</td></tr>`);
  if (doc.isTax) {
    for (const t of doc.taxRows) {
      rows.push(`<tr><td>CGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.cgst)}</td></tr>`);
      rows.push(`<tr><td>SGST @ ${pct(t.rate / 2)}%</td><td class="v">${amt(t.sgst)}</td></tr>`);
    }
  }
  rows.push(`<tr class="grand"><td>${doc.isCreditNote ? 'Credit Note Total' : 'Total'}</td><td class="v">₹ ${amt(doc.grandTotal)}</td></tr>`);
  if (!doc.isCreditNote) {
    if (doc.advance > 0.005) rows.push(`<tr><td>Advance</td><td class="v">${amt(doc.advance)}</td></tr>`);
    rows.push(`<tr><td>Paid</td><td class="v">${amt(doc.receipts)}</td></tr>`);
    rows.push(`<tr class="due"><td>${esc(doc.balanceLabel === 'Refund Due' ? 'Refund Due' : 'Balance Due')}</td><td class="v">₹ ${amt(doc.balance)}</td></tr>`);
  }
  return rows.join('');
}

export function gstSummary(doc: DesignDoc): string {
  if (!doc.isTax) return '';
  return `<table class="pd-mini"><tr><th>GST</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Total Tax</th></tr>${doc.taxRows
    .map((t) => `<tr><td>${pct(t.rate)}%</td><td>${amt(t.taxable)}</td><td>${amt(t.cgst)}</td><td>${amt(t.sgst)}</td><td>${amt(t.tax)}</td></tr>`)
    .join('')}${Math.abs(doc.nonTaxable) > 0.005 ? `<tr><td>Exempt</td><td>${amt(doc.nonTaxable)}</td><td>0.00</td><td>0.00</td><td>0.00</td></tr>` : ''}</table>`;
}

export function paymentList(doc: DesignDoc): string {
  if (!doc.payments.length) return '';
  return `<table class="pd-mini"><tr><th>Payment</th><th>Date</th><th>Amount</th></tr>${doc.payments
    .map(
      (p) =>
        `<tr><td>${esc(p.method)}${p.reversed ? ' (Reversed)' : ''}${p.reference ? ` · ${esc(p.reference)}` : ''}</td><td>${esc(p.date)}</td><td>${amt(p.amount)}</td></tr>`
    )
    .join('')}</table>`;
}

export function tailBlock(doc: DesignDoc): string {
  return `
  <table class="pd-sum ds-keep"><tbody><tr>
    <td class="pd-left">
      <div class="pd-words"><b>Amount in words</b>${esc(doc.amountInWords)}</div>
      ${gstSummary(doc)}
      ${paymentList(doc)}
      ${doc.notes.length ? `<div class="ds-small">${esc(doc.notes.join(' '))}</div>` : ''}
    </td>
    <td><table class="pd-tot">${totalRows(doc)}</table></td>
  </tr></tbody></table>`;
}

export function footBlock(doc: DesignDoc): string {
  const h = doc.hotel;
  return `
  <table class="pd-foot"><tr>
    <td style="width:34%"><div class="pd-line">Guest Signature</div></td>
    <td style="width:32%" class="ds-center">${h.checkOutTime && doc.kind !== 'food' ? `<div class="ds-small">Check-out time: ${esc(h.checkOutTime)}</div>` : ''}</td>
    <td style="width:34%" class="ds-right"><div class="ds-small" style="margin-bottom:18px;">For ${esc(h.name)}</div><div class="pd-line">Authorised Signatory</div></td>
  </tr></table>
  <div class="pd-thanks">${esc(doc.thankYou || `Thank you for choosing ${h.name}.`)}${h.jurisdiction ? ` &nbsp;·&nbsp; Subject to ${esc(h.jurisdiction)} jurisdiction` : ''}</div>`;
}

/** Shared CSS of the summary area; each design passes its own colours. Also used by luxuryDesigns. */
export function commonCss(c: { ink: string; soft: string; line: string; grandBg: string; grandInk: string; head: string; headInk: string; stripe: string; serif?: boolean }): string {
  return `
  body { font-size: 12px; color: ${c.ink}; ${c.serif ? "font-family: Georgia, 'Times New Roman', serif;" : ''} }
  .pd-kv { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .pd-kv td { padding: 1.5px 0; vertical-align: top; }
  .pd-kv td.k { color: ${c.soft}; width: 38%; padding-right: 8px; white-space: nowrap; }
  .pd-kv td.v { font-weight: 600; }
  .mm-ledger-table { font-size: 12px; margin-top: 10px; }
  .mm-ledger-table th { background: ${c.head}; color: ${c.headInk}; font-weight: 700; padding: 6px 8px; text-align: left; font-size: 11.5px; }
  .mm-ledger-table td { padding: 5px 8px; border-bottom: 1px solid ${c.line}; vertical-align: top; }
  .mm-ledger-table tbody tr:nth-child(even) td { background: ${c.stripe}; }
  .pd-sum { width: 100%; border-collapse: collapse; margin-top: 10px; }
  .pd-sum > tbody > tr > td { vertical-align: top; padding: 0; }
  .pd-left { width: 56%; padding-right: 14px !important; }
  .pd-words { border: 1px solid ${c.line}; border-radius: 4px; padding: 7px 10px; font-size: 11.5px; margin-bottom: 8px; }
  .pd-words b { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: ${c.soft}; }
  .pd-mini { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px; }
  .pd-mini th { text-align: right; color: ${c.soft}; font-weight: 700; border-bottom: 1px solid ${c.line}; padding: 3px 6px; }
  .pd-mini th:first-child, .pd-mini td:first-child { text-align: left; }
  .pd-mini td { text-align: right; padding: 3px 6px; border-bottom: 1px solid ${c.line}; }
  .pd-tot { width: 100%; border-collapse: collapse; border: 1px solid ${c.line}; font-size: 12px; }
  .pd-tot td { padding: 4px 10px; }
  .pd-tot td.v { text-align: right; white-space: nowrap; font-weight: 600; }
  .pd-tot tr.grand td { background: ${c.grandBg}; color: ${c.grandInk}; font-weight: 800; font-size: 13.5px; padding: 6px 10px; }
  .pd-tot tr.due td { font-weight: 800; font-size: 13px; border-top: 1px solid ${c.line}; }
  .pd-foot { width: 100%; border-collapse: collapse; margin-top: 14px; border-top: 1px solid ${c.line}; font-size: 11.5px; }
  .pd-foot td { padding: 22px 6px 4px; vertical-align: bottom; }
  .pd-line { display: inline-block; min-width: 150px; border-top: 1px solid ${c.ink}; padding-top: 3px; font-weight: 700; text-align: center; }
  .pd-thanks { text-align: center; color: ${c.soft}; font-size: 11px; padding: 2px 0 2px; }
`;
}

export function docMeta(doc: DesignDoc): string {
  return `
      <div>No. <b>${esc(doc.invoiceNo)}</b></div>
      <div>Date <b>${esc(doc.invoiceDate)}</b></div>
      ${doc.originalInvoice ? `<div>Against <b>${esc(doc.originalInvoice)}</b></div>` : ''}`;
}

// ---------- Royal Gold ----------
const GOLD = '#a0782c';
const NAVY = '#14213d';

function renderRoyal(doc: DesignDoc): string {
  const h = doc.hotel;
  const isFood = doc.kind === 'food';
  // Colour picked by the hotel replaces the navy; none picked = the original navy and gold.
  const pick = normaliseHexColour(h.accentColor);
  const band = pick || NAVY;
  const onBand = pick && isLightHex(pick) ? '#1f2937' : '#f5e6c4';
  const strong = pick && isLightHex(pick) ? '#111827' : '#fff';
  const ink = pick ? inkHex(pick) : NAVY;
  const css =
    commonCss({ ink: '#1f2937', soft: '#6b5a3a', line: '#e7dcc4', grandBg: band, grandInk: onBand, head: band, headInk: onBand, stripe: '#fbf7ee', serif: true }) +
    `
  .ry-top { text-align: center; padding: 2px 0 8px; border-top: 3px double ${GOLD}; border-bottom: 3px double ${GOLD}; }
  .ry-logo { max-width: 120px; max-height: 64px; object-fit: contain; display: block; margin: 6px auto 2px; }
  .ry-name { font-size: 24px; font-weight: 700; letter-spacing: 2.5px; color: ${ink}; text-transform: uppercase; margin-top: 6px; }
  .ry-tag { font-size: 12px; font-style: italic; color: ${GOLD}; letter-spacing: 1px; }
  .ry-addr { font-size: 11.5px; color: #374151; line-height: 1.45; margin-top: 2px; }
  .ry-ids { font-size: 11px; color: ${ink}; font-weight: 700; margin-top: 3px; }
  .ry-ids span + span::before { content: ' \\2022  '; color: ${GOLD}; }
  .ry-band { display: flex; justify-content: space-between; align-items: center; background: ${band}; color: ${onBand}; padding: 6px 12px; margin-top: 8px; }
  .ry-title { font-size: 15px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; }
  .ry-band div { font-size: 11.5px; line-height: 1.5; text-align: right; }
  .ry-band b { color: ${strong}; }
  .ry-copy { font-size: 10px; color: ${GOLD}; text-align: right; letter-spacing: 1px; margin-top: 2px; }
  .ry-cards { display: flex; gap: 10px; margin: 10px 0 0; }
  .ry-card { flex: 1; border: 1px solid #e7dcc4; padding: 7px 10px; }
  .ry-card-h { font-size: 10.5px; font-weight: 700; color: ${GOLD}; text-transform: uppercase; letter-spacing: 1.2px; border-bottom: 1px solid #e7dcc4; padding-bottom: 3px; margin-bottom: 4px; }
`;
  const ids = taxIds(doc);
  const contact = contactLine(doc);
  const head = `
  <div class="ry-top">
    ${h.logoUrl ? `<img class="ry-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
    <div class="ry-name">${esc(h.name)}</div>
    ${h.tagline ? `<div class="ry-tag">${esc(h.tagline)}</div>` : ''}
    <div class="ry-addr">${h.addressLines.map(esc).join(', ')}${contact ? `<br/>${contact}` : ''}</div>
    ${ids.length ? `<div class="ry-ids">${ids.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
  </div>
  <div class="ry-band">
    <span class="ry-title" style="${doc.isCreditNote ? 'color:#fecaca' : ''}">${esc(doc.title)}</span>
    <div>${docMeta(doc)}</div>
  </div>
  <div class="ry-copy">${esc(doc.copyLabel)}</div>
  <div class="ry-cards">
    <div class="ry-card"><div class="ry-card-h">Billed To</div><table class="pd-kv">${kvRows(partyRows(doc))}</table></div>
    <div class="ry-card"><div class="ry-card-h">${isFood ? 'Order Details' : doc.eventRows ? 'Event Details' : 'Stay Details'}</div><table class="pd-kv">${kvRows(detailRows(doc))}</table></div>
  </div>`;
  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css,
    head,
    foot: footBlock(doc),
    ledger: itemTable(doc),
    tail: tailBlock(doc),
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}

// ---------- Minimal ----------
function renderMinimal(doc: DesignDoc): string {
  const h = doc.hotel;
  const isFood = doc.kind === 'food';
  // Colour picked by the hotel replaces the black lines and headings; body text stays black.
  const pick = normaliseHexColour(h.accentColor);
  const lineC = pick ? inkHex(pick) : '#111';
  const thin = pick ? tintHex(pick, 0.7) : '#d4d4d4';
  const css =
    commonCss({ ink: '#111111', soft: '#666666', line: thin, grandBg: '#ffffff', grandInk: pick ? lineC : '#111111', head: '#ffffff', headInk: pick ? lineC : '#111111', stripe: '#ffffff' }) +
    `
  .mn-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-end; padding-bottom: 10px; border-bottom: 2px solid ${lineC}; }
  .mn-brand { display: flex; gap: 12px; align-items: center; min-width: 0; flex: 1; }
  .mn-logo { max-width: 90px; max-height: 60px; object-fit: contain; display: block; filter: grayscale(100%); }
  .mn-name { font-size: 22px; font-weight: 300; letter-spacing: 1px;${pick ? ` color: ${lineC};` : ''} }
  .mn-tag { font-size: 11.5px; color: #666; }
  .mn-addr { font-size: 11px; color: #444; line-height: 1.45; }
  .mn-doc { text-align: right; flex-shrink: 0; font-size: 11.5px; line-height: 1.55; }
  .mn-title { font-size: 13px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase;${pick ? ` color: ${lineC};` : ''} }
  .mn-copy { font-size: 10px; color: #888; letter-spacing: 1px; }
  .mn-ids { font-size: 10.5px; color: #444; padding: 5px 0; border-bottom: 1px solid ${thin}; display: flex; flex-wrap: wrap; gap: 2px 16px; }
  .mn-cols { display: flex; gap: 24px; margin-top: 10px; }
  .mn-col { flex: 1; }
  .mn-col-h { font-size: 9.5px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #888; margin-bottom: 3px; }
  .mm-ledger-table th { border-top: 1px solid ${lineC}; border-bottom: 1px solid ${lineC}; font-size: 10.5px; letter-spacing: 1px; text-transform: uppercase; }
  .pd-tot { border: none; }
  .pd-tot tr.grand td { border-top: 2px solid ${lineC}; border-bottom: 2px solid ${lineC}; }
  .pd-words { border: none; border-left: 2px solid ${lineC}; border-radius: 0; }
`;
  const ids = taxIds(doc);
  const contact = contactLine(doc);
  const head = `
  <div class="mn-head">
    <div class="mn-brand">
      ${h.logoUrl ? `<img class="mn-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
      <div>
        <div class="mn-name">${esc(h.name)}</div>
        ${h.tagline ? `<div class="mn-tag">${esc(h.tagline)}</div>` : ''}
        <div class="mn-addr">${h.addressLines.map(esc).join(', ')}${contact ? `<br/>${contact}` : ''}</div>
      </div>
    </div>
    <div class="mn-doc">
      <div class="mn-title" style="${doc.isCreditNote ? 'color:#991B1B' : ''}">${esc(doc.title)}</div>
      ${docMeta(doc)}
      <div class="mn-copy">${esc(doc.copyLabel)}</div>
    </div>
  </div>
  ${ids.length ? `<div class="mn-ids">${ids.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
  <div class="mn-cols">
    <div class="mn-col"><div class="mn-col-h">Billed To</div><table class="pd-kv">${kvRows(partyRows(doc))}</table></div>
    <div class="mn-col"><div class="mn-col-h">${isFood ? 'Order Details' : doc.eventRows ? 'Event Details' : 'Stay Details'}</div><table class="pd-kv">${kvRows(detailRows(doc))}</table></div>
  </div>`;
  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css,
    head,
    foot: footBlock(doc),
    ledger: itemTable(doc),
    tail: tailBlock(doc),
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}

// ---------- Executive ----------
const DARK = '#0f172a';

function renderExecutive(doc: DesignDoc): string {
  const h = doc.hotel;
  const isFood = doc.kind === 'food';
  const accent = safeAccent(h.accentColor);
  const css =
    commonCss({ ink: '#1e293b', soft: '#64748b', line: '#e2e8f0', grandBg: DARK, grandInk: '#ffffff', head: '#f1f5f9', headInk: DARK, stripe: '#f8fafc' }) +
    `
  .ex-band { background: ${DARK}; color: #fff; padding: 12px 14px; display: flex; justify-content: space-between; gap: 14px; align-items: center; }
  .ex-brand { display: flex; gap: 12px; align-items: center; min-width: 0; flex: 1; }
  .ex-logo { max-width: 100px; max-height: 60px; object-fit: contain; display: block; background: #fff; border-radius: 6px; padding: 3px; }
  .ex-name { font-size: 21px; font-weight: 800; letter-spacing: 0.5px; }
  .ex-tag { font-size: 11.5px; color: #cbd5e1; font-style: italic; }
  .ex-addr { font-size: 11px; color: #cbd5e1; line-height: 1.45; }
  .ex-doc { text-align: right; flex-shrink: 0; font-size: 11.5px; line-height: 1.55; }
  .ex-title { font-size: 16px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: #fff; }
  .ex-doc b { color: #fff; }
  .ex-copy { font-size: 10px; color: #94a3b8; letter-spacing: 0.5px; }
  .ex-stripe { height: 4px; background: ${accent}; }
  .ex-ids { font-size: 11px; font-weight: 700; color: ${DARK}; padding: 6px 2px; display: flex; flex-wrap: wrap; gap: 2px 18px; border-bottom: 1px solid #e2e8f0; }
  .ex-cards { display: flex; gap: 10px; margin-top: 10px; }
  .ex-card { flex: 1; background: #f8fafc; border-left: 4px solid ${accent}; padding: 7px 10px; }
  .ex-card-h { font-size: 10.5px; font-weight: 800; color: ${DARK}; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 3px; }
  .pd-tot tr.due td { color: ${accent}; }
`;
  const ids = taxIds(doc);
  const contact = contactLine(doc);
  const head = `
  <div class="ex-band">
    <div class="ex-brand">
      ${h.logoUrl ? `<img class="ex-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
      <div>
        <div class="ex-name">${esc(h.name)}</div>
        ${h.tagline ? `<div class="ex-tag">${esc(h.tagline)}</div>` : ''}
        <div class="ex-addr">${h.addressLines.map(esc).join(', ')}${contact ? `<br/>${contact}` : ''}</div>
      </div>
    </div>
    <div class="ex-doc">
      <div class="ex-title" style="${doc.isCreditNote ? 'color:#fecaca' : ''}">${esc(doc.title)}</div>
      ${docMeta(doc)}
      <div class="ex-copy">${esc(doc.copyLabel)}</div>
    </div>
  </div>
  <div class="ex-stripe"></div>
  ${ids.length ? `<div class="ex-ids">${ids.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
  <div class="ex-cards">
    <div class="ex-card"><div class="ex-card-h">Billed To</div><table class="pd-kv">${kvRows(partyRows(doc))}</table></div>
    <div class="ex-card"><div class="ex-card-h">${isFood ? 'Order Details' : doc.eventRows ? 'Event Details' : 'Stay Details'}</div><table class="pd-kv">${kvRows(detailRows(doc))}</table></div>
  </div>`;
  return renderDesignPage({
    documentTitle: `${doc.title} ${doc.invoiceNo}`,
    css,
    head,
    foot: footBlock(doc),
    ledger: itemTable(doc),
    tail: tailBlock(doc),
    superseded: doc.isSuperseded ? { by: doc.supersededBy } : null,
  });
}

export function renderPremiumDesign(doc: DesignDoc, id: PremiumDesignId): string {
  if (id === 'royal') return renderRoyal(doc);
  if (id === 'minimal') return renderMinimal(doc);
  return renderExecutive(doc);
}
