/**
 * Five more premium bill designs for the Tax Setup → Invoice Templates gallery:
 *  - 'heritage'  Heritage Palace: cream page, maroon and gold double frame, crest logo, small-caps serif name.
 *  - 'noir'      Noir Gold: black header with gold name and gold rules, black-and-gold totals.
 *  - 'emerald'   Emerald Resort: deep green header with rounded bottom, gold accents, soft mint cards.
 *  - 'monogram'  Boutique Monogram: round monogram (logo or initials), rose-gold lines, airy letter-spaced name.
 *  - 'signature' Signature: split header with a block in the hotel's colour for the bill title and number.
 * Like every alternative design they only lay out the stored amounts of the DesignDoc; nothing is recalculated.
 * A colour picked by the hotel (doc.hotel.accentColor) replaces each design's main colour; none = original colours.
 */
import { DesignDoc, esc } from './designDoc';
import { renderDesignPage } from './designFrame';
import { inkHex, mixHex, normaliseHexColour, tintHex } from '../designColors';
import { safeAccent } from './modernDesign';
import { commonCss, contactLine, detailRows, docMeta, footBlock, itemTable, kvRows, partyRows, tailBlock, taxIds } from './premiumDesigns';

export type LuxuryDesignId = 'heritage' | 'noir' | 'emerald' | 'monogram' | 'signature';

const SERIF = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, 'Times New Roman', serif";

/** Up to two initials of the hotel name for the monogram ("Hotel Raj Residency" -> "RR"). */
export function hotelInitials(name: string): string {
  const skip = new Set(['hotel', 'the', 'and', '&', 'resort', 'inn', 'by', 'of']);
  const words = String(name || '')
    .split(/[\s.,&'"()/_|:-]+/)
    .filter(Boolean);
  const main = words.filter((w) => !skip.has(w.toLowerCase()));
  const pick = (main.length ? main : words).slice(0, 2).map((w) => Array.from(w)[0] || '');
  return pick.join('').toUpperCase() || 'H';
}

/** Logo inside a round badge, or the hotel initials when there is no logo. */
function badge(doc: DesignDoc, cls: string): string {
  const h = doc.hotel;
  return `<div class="${cls}">${h.logoUrl ? `<img src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : `<span>${esc(hotelInitials(h.name))}</span>`}</div>`;
}

const billedTo = (doc: DesignDoc) => `<table class="pd-kv">${kvRows(partyRows(doc))}</table>`;
const details = (doc: DesignDoc) => `<table class="pd-kv">${kvRows(detailRows(doc))}</table>`;
const idSpans = (doc: DesignDoc) => taxIds(doc).map((x) => `<span>${x}</span>`).join('');
const addressBlock = (doc: DesignDoc) => {
  const contact = contactLine(doc);
  return `${doc.hotel.addressLines.map(esc).join(', ')}${contact ? `<br/>${contact}` : ''}`;
};
/** The colour the hotel picked for this design, or '' for the design's own colours. */
const picked = (doc: DesignDoc) => normaliseHexColour(doc.hotel.accentColor);
const titleStyle = (doc: DesignDoc, colour = '#b91c1c') => (doc.isCreditNote ? ` style="color:${colour}"` : '');

function page(doc: DesignDoc, css: string, head: string): string {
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

// ---------- Heritage Palace ----------
function renderHeritage(doc: DesignDoc): string {
  const pick = picked(doc);
  const MAROON = pick ? inkHex(pick) : '#6b1d1d';
  const GOLD = '#b08d57';
  const CREAM = '#fdf8ee';
  const isFood = doc.kind === 'food';
  const ids = idSpans(doc);
  const css =
    commonCss({ ink: '#2b1d14', soft: '#7a5c3e', line: '#eadcc2', grandBg: MAROON, grandInk: '#f6e7c1', head: MAROON, headInk: '#f6e7c1', stripe: CREAM }) +
    `
  body { font-family: ${SERIF}; }
  .hp-frame { border: 2px solid ${GOLD}; outline: 1px solid ${GOLD}; outline-offset: -6px; background: ${CREAM}; padding: 12px 16px 10px; text-align: center; }
  .hp-crest { width: 74px; height: 74px; border-radius: 50%; border: 2px solid ${GOLD}; background: #fff; margin: 2px auto 6px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .hp-crest img { max-width: 60px; max-height: 60px; object-fit: contain; display: block; }
  .hp-crest span { font-size: 26px; font-weight: 700; color: ${MAROON}; letter-spacing: 1px; }
  .hp-name { font-size: 25px; font-weight: 700; font-variant: small-caps; letter-spacing: 3px; color: ${MAROON}; line-height: 1.15; }
  .hp-orn { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 4px auto 3px; width: 60%; }
  .hp-orn::before, .hp-orn::after { content: ''; flex: 1; border-top: 1px solid ${GOLD}; }
  .hp-orn i { width: 7px; height: 7px; background: ${GOLD}; transform: rotate(45deg); display: block; }
  .hp-tag { font-size: 12.5px; font-style: italic; color: ${GOLD}; }
  .hp-addr { font-size: 11.5px; color: #4a3a2a; line-height: 1.45; margin-top: 2px; }
  .hp-ids { font-size: 11px; font-weight: 700; color: ${MAROON}; margin-top: 4px; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; }
  .hp-titlerow { display: flex; align-items: center; gap: 12px; margin: 10px 0 0; }
  .hp-titlerow::before, .hp-titlerow::after { content: ''; flex: 1; border-top: 1px solid ${GOLD}; }
  .hp-title { font-size: 15px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: ${MAROON}; }
  .hp-meta { display: flex; justify-content: space-between; font-size: 11.5px; color: #4a3a2a; padding: 4px 2px 0; }
  .hp-meta b { color: ${MAROON}; }
  .hp-meta .copy { color: ${GOLD}; letter-spacing: 1px; font-size: 10.5px; }
  .hp-cards { display: flex; gap: 12px; margin-top: 8px; }
  .hp-card { flex: 1; border-top: 2px solid ${GOLD}; background: #fffdf8; padding: 6px 10px; }
  .hp-card-h { font-size: 12px; font-weight: 700; font-variant: small-caps; letter-spacing: 1.5px; color: ${MAROON}; margin-bottom: 3px; }
  .pd-tot { border-color: ${GOLD}; }
  .pd-tot tr.due td { color: ${MAROON}; }
`;
  const head = `
  <div class="hp-frame">
    ${badge(doc, 'hp-crest')}
    <div class="hp-name">${esc(doc.hotel.name)}</div>
    <div class="hp-orn"><i></i></div>
    ${doc.hotel.tagline ? `<div class="hp-tag">${esc(doc.hotel.tagline)}</div>` : ''}
    <div class="hp-addr">${addressBlock(doc)}</div>
    ${ids ? `<div class="hp-ids">${ids}</div>` : ''}
  </div>
  <div class="hp-titlerow"><span class="hp-title"${titleStyle(doc)}>${esc(doc.title)}</span></div>
  <div class="hp-meta">
    <span>No. <b>${esc(doc.invoiceNo)}</b>${doc.originalInvoice ? ` &nbsp;·&nbsp; Against <b>${esc(doc.originalInvoice)}</b>` : ''}</span>
    <span class="copy">${esc(doc.copyLabel)}</span>
    <span>Date <b>${esc(doc.invoiceDate)}</b></span>
  </div>
  <div class="hp-cards">
    <div class="hp-card"><div class="hp-card-h">Billed To</div>${billedTo(doc)}</div>
    <div class="hp-card"><div class="hp-card-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details(doc)}</div>
  </div>`;
  return page(doc, css, head);
}

// ---------- Noir Gold ----------
function renderNoir(doc: DesignDoc): string {
  const pick = picked(doc);
  const BLACK = pick ? inkHex(pick) : '#0b0b0b';
  const GOLD = '#c9a227';
  const isFood = doc.kind === 'food';
  const ids = idSpans(doc);
  const css =
    commonCss({ ink: '#1c1917', soft: '#78716c', line: '#e7e5e4', grandBg: BLACK, grandInk: GOLD, head: BLACK, headInk: GOLD, stripe: '#faf7ef' }) +
    `
  .nr-band { background: ${BLACK}; color: #e9dfc0; padding: 14px 16px; display: flex; justify-content: space-between; gap: 14px; align-items: center; border-bottom: 3px solid ${GOLD}; }
  .nr-brand { display: flex; gap: 12px; align-items: center; min-width: 0; flex: 1; }
  .nr-ring { width: 64px; height: 64px; flex-shrink: 0; border-radius: 50%; border: 2px solid ${GOLD}; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .nr-ring img { max-width: 52px; max-height: 52px; object-fit: contain; display: block; }
  .nr-ring span { font-family: ${SERIF}; font-size: 22px; font-weight: 700; color: ${BLACK}; }
  .nr-name { font-family: ${SERIF}; font-size: 23px; font-weight: 700; letter-spacing: 3.5px; text-transform: uppercase; color: ${GOLD}; line-height: 1.15; }
  .nr-tag { font-size: 11.5px; font-style: italic; color: #bfae7a; }
  .nr-addr { font-size: 11px; color: #d6cfb8; line-height: 1.45; margin-top: 1px; }
  .nr-doc { text-align: right; flex-shrink: 0; font-size: 11.5px; line-height: 1.6; color: #d6cfb8; }
  .nr-title { font-family: ${SERIF}; font-size: 17px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; color: ${GOLD}; }
  .nr-doc b { color: #fff; }
  .nr-copy { font-size: 10px; color: #a8a29e; letter-spacing: 1px; }
  .nr-ids { font-size: 11px; font-weight: 700; color: ${BLACK}; padding: 6px 2px; display: flex; flex-wrap: wrap; gap: 2px 18px; border-bottom: 1px solid ${GOLD}; }
  .nr-cards { display: flex; gap: 10px; margin-top: 10px; }
  .nr-card { flex: 1; border: 1px solid #e7e5e4; border-top: 2px solid ${BLACK}; padding: 7px 10px; }
  .nr-card-h { display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; background: ${BLACK}; color: ${GOLD}; padding: 2px 8px; margin-bottom: 5px; }
  .pd-tot { border-color: ${BLACK}; }
  .pd-tot tr.due td { color: #8a6d12; }
`;
  const head = `
  <div class="nr-band">
    <div class="nr-brand">
      ${badge(doc, 'nr-ring')}
      <div>
        <div class="nr-name">${esc(doc.hotel.name)}</div>
        ${doc.hotel.tagline ? `<div class="nr-tag">${esc(doc.hotel.tagline)}</div>` : ''}
        <div class="nr-addr">${addressBlock(doc)}</div>
      </div>
    </div>
    <div class="nr-doc">
      <div class="nr-title"${titleStyle(doc, '#fca5a5')}>${esc(doc.title)}</div>
      ${docMeta(doc)}
      <div class="nr-copy">${esc(doc.copyLabel)}</div>
    </div>
  </div>
  ${ids ? `<div class="nr-ids">${ids}</div>` : ''}
  <div class="nr-cards">
    <div class="nr-card"><div class="nr-card-h">Billed To</div>${billedTo(doc)}</div>
    <div class="nr-card"><div class="nr-card-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details(doc)}</div>
  </div>`;
  return page(doc, css, head);
}

// ---------- Emerald Resort ----------
function renderEmerald(doc: DesignDoc): string {
  const pick = picked(doc);
  const GREEN = pick ? inkHex(pick) : '#064e3b';
  const TEAL = pick ? mixHex(GREEN, '#ffffff', 0.22) : '#0f766e';
  const GOLD = '#c8a24a';
  // Light shades of the main colour (the original mint greens when no colour is picked)
  const MINT = pick ? tintHex(GREEN, 0.95) : '#f0fdf4';
  const MINT2 = pick ? tintHex(GREEN, 0.93) : '#ecfdf5';
  const LINE = pick ? tintHex(GREEN, 0.82) : '#d1e7dd';
  const EDGE = pick ? tintHex(GREEN, 0.7) : '#a7f3d0';
  const PALE = pick ? tintHex(GREEN, 0.86) : '#d1fae5';
  const isFood = doc.kind === 'food';
  const ids = idSpans(doc);
  const css =
    commonCss({ ink: '#1f2937', soft: '#4b6358', line: LINE, grandBg: GREEN, grandInk: '#f3d98b', head: GREEN, headInk: '#ffffff', stripe: MINT }) +
    `
  .em-band { background: linear-gradient(135deg, ${GREEN} 0%, ${TEAL} 100%); color: #fff; padding: 14px 16px 18px; border-radius: 0 0 22px 22px; display: flex; justify-content: space-between; gap: 14px; align-items: center; }
  .em-brand { display: flex; gap: 12px; align-items: center; min-width: 0; flex: 1; }
  .em-logo { width: 66px; height: 66px; flex-shrink: 0; border-radius: 14px; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: 0 0 0 2px ${GOLD}; }
  .em-logo img { max-width: 56px; max-height: 56px; object-fit: contain; display: block; }
  .em-logo span { font-size: 22px; font-weight: 800; color: ${GREEN}; }
  .em-name { font-size: 22px; font-weight: 800; letter-spacing: 0.5px; line-height: 1.15; }
  .em-tag { font-size: 12px; font-style: italic; color: #f3d98b; }
  .em-addr { font-size: 11px; color: ${PALE}; line-height: 1.45; margin-top: 1px; }
  .em-doc { text-align: right; flex-shrink: 0; font-size: 11.5px; line-height: 1.6; color: ${PALE}; }
  .em-title { display: inline-block; font-size: 14px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #fff; border: 1px solid ${GOLD}; background: rgba(255, 255, 255, 0.12); border-radius: 999px; padding: 3px 12px; margin-bottom: 3px; }
  .em-doc b { color: #fff; }
  .em-copy { font-size: 10px; color: ${EDGE}; letter-spacing: 0.5px; }
  .em-ids { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px 8px; margin-top: 8px; }
  .em-ids span { font-size: 10.5px; font-weight: 700; color: ${GREEN}; background: ${MINT2}; border: 1px solid ${EDGE}; border-radius: 999px; padding: 2px 9px; }
  .em-cards { display: flex; gap: 10px; margin-top: 10px; }
  .em-card { flex: 1; background: ${MINT}; border: 1px solid ${LINE}; border-radius: 10px; padding: 7px 11px; }
  .em-card-h { font-size: 10.5px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: ${TEAL}; margin-bottom: 3px; }
  .mm-ledger-table th:first-child { border-top-left-radius: 8px; }
  .mm-ledger-table th:last-child { border-top-right-radius: 8px; }
  .pd-tot { border-color: ${EDGE}; }
  .pd-tot tr.due td { color: ${TEAL}; }
`;
  const head = `
  <div class="em-band">
    <div class="em-brand">
      ${badge(doc, 'em-logo')}
      <div>
        <div class="em-name">${esc(doc.hotel.name)}</div>
        ${doc.hotel.tagline ? `<div class="em-tag">${esc(doc.hotel.tagline)}</div>` : ''}
        <div class="em-addr">${addressBlock(doc)}</div>
      </div>
    </div>
    <div class="em-doc">
      <div class="em-title"${titleStyle(doc, '#fecaca')}>${esc(doc.title)}</div>
      ${docMeta(doc)}
      <div class="em-copy">${esc(doc.copyLabel)}</div>
    </div>
  </div>
  ${ids ? `<div class="em-ids">${ids}</div>` : ''}
  <div class="em-cards">
    <div class="em-card"><div class="em-card-h">Billed To</div>${billedTo(doc)}</div>
    <div class="em-card"><div class="em-card-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details(doc)}</div>
  </div>`;
  return page(doc, css, head);
}

// ---------- Boutique Monogram ----------
function renderMonogram(doc: DesignDoc): string {
  const pick = picked(doc);
  const ROSE = pick ? inkHex(pick) : '#b76e79';
  const CHAMPAGNE = pick ? tintHex(ROSE, 0.9) : '#f7efe5';
  const INK = '#3b2f2f';
  const isFood = doc.kind === 'food';
  const ids = idSpans(doc);
  const css =
    commonCss({ ink: INK, soft: '#8c7b75', line: pick ? tintHex(ROSE, 0.82) : '#eaded5', grandBg: CHAMPAGNE, grandInk: ROSE, head: '#ffffff', headInk: ROSE, stripe: pick ? tintHex(ROSE, 0.96) : '#fcf8f3' }) +
    `
  body { font-family: ${SERIF}; }
  .bm-top { text-align: center; padding: 2px 0 8px; }
  .bm-mono { width: 80px; height: 80px; border-radius: 50%; border: 1.5px solid ${ROSE}; outline: 1px solid ${ROSE}; outline-offset: 3px; background: ${CHAMPAGNE}; margin: 6px auto 10px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .bm-mono img { max-width: 62px; max-height: 62px; object-fit: contain; display: block; }
  .bm-mono span { font-size: 29px; font-style: italic; letter-spacing: 1px; color: ${ROSE}; }
  .bm-name { font-size: 22px; font-weight: 400; letter-spacing: 6px; text-transform: uppercase; color: ${INK}; line-height: 1.2; }
  .bm-tag { font-size: 12.5px; font-style: italic; color: ${ROSE}; margin-top: 1px; }
  .bm-addr { font-size: 11px; color: #6b5d58; line-height: 1.45; margin-top: 3px; }
  .bm-ids { font-size: 10.5px; color: ${INK}; margin-top: 3px; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; }
  .bm-titlebar { display: flex; align-items: center; gap: 12px; margin-top: 6px; }
  .bm-titlebar::before, .bm-titlebar::after { content: ''; flex: 1; border-top: 1px solid ${ROSE}; }
  .bm-title { font-size: 13px; letter-spacing: 5px; text-transform: uppercase; color: ${ROSE}; }
  .bm-meta { text-align: center; font-size: 11.5px; color: #6b5d58; margin-top: 3px; }
  .bm-meta b { color: ${INK}; }
  .bm-meta .copy { color: ${ROSE}; letter-spacing: 1px; font-size: 10.5px; }
  .bm-cols { display: flex; margin-top: 10px; }
  .bm-col { flex: 1; padding: 0 12px; }
  .bm-col + .bm-col { border-left: 1px solid ${ROSE}; }
  .bm-col-h { font-size: 11.5px; font-variant: small-caps; letter-spacing: 2px; color: ${ROSE}; margin-bottom: 3px; }
  .mm-ledger-table th { border-bottom: 1.5px solid ${ROSE}; text-transform: uppercase; letter-spacing: 1.5px; font-size: 10.5px; }
  .pd-tot { border: none; }
  .pd-tot tr.grand td { border-top: 1.5px solid ${ROSE}; border-bottom: 1.5px solid ${ROSE}; }
  .pd-words { border-color: ${ROSE}; }
`;
  const head = `
  <div class="bm-top">
    ${badge(doc, 'bm-mono')}
    <div class="bm-name">${esc(doc.hotel.name)}</div>
    ${doc.hotel.tagline ? `<div class="bm-tag">${esc(doc.hotel.tagline)}</div>` : ''}
    <div class="bm-addr">${addressBlock(doc)}</div>
    ${ids ? `<div class="bm-ids">${ids}</div>` : ''}
  </div>
  <div class="bm-titlebar"><span class="bm-title"${titleStyle(doc)}>${esc(doc.title)}</span></div>
  <div class="bm-meta">No. <b>${esc(doc.invoiceNo)}</b> &nbsp;·&nbsp; Date <b>${esc(doc.invoiceDate)}</b>${doc.originalInvoice ? ` &nbsp;·&nbsp; Against <b>${esc(doc.originalInvoice)}</b>` : ''} &nbsp;·&nbsp; <span class="copy">${esc(doc.copyLabel)}</span></div>
  <div class="bm-cols">
    <div class="bm-col"><div class="bm-col-h">Billed To</div>${billedTo(doc)}</div>
    <div class="bm-col"><div class="bm-col-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details(doc)}</div>
  </div>`;
  return page(doc, css, head);
}

// ---------- Signature (hotel colour) ----------
function renderSignature(doc: DesignDoc): string {
  const accent = safeAccent(doc.hotel.accentColor);
  const isFood = doc.kind === 'food';
  const ids = idSpans(doc);
  const css =
    commonCss({ ink: '#1f2937', soft: '#6b7280', line: '#e5e7eb', grandBg: accent, grandInk: '#ffffff', head: accent, headInk: '#ffffff', stripe: '#f9fafb' }) +
    `
  .sg-head { display: flex; align-items: stretch; }
  .sg-left { width: 34%; background: ${accent}; color: #fff; padding: 14px 14px 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
  .sg-title { font-size: 21px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; line-height: 1.1; }
  .sg-left div { font-size: 11.5px; line-height: 1.6; }
  .sg-left b { color: #fff; }
  .sg-copy { font-size: 10px !important; opacity: 0.8; letter-spacing: 1px; }
  .sg-right { flex: 1; display: flex; gap: 12px; align-items: center; padding: 12px 14px; background: #f9fafb; border-bottom: 3px solid ${accent}; min-width: 0; }
  .sg-logo { max-width: 96px; max-height: 66px; object-fit: contain; display: block; flex-shrink: 0; }
  .sg-name { font-size: 21px; font-weight: 800; color: #111827; line-height: 1.15; }
  .sg-tag { font-size: 11.5px; font-style: italic; color: ${accent}; font-weight: 600; }
  .sg-addr { font-size: 11px; color: #4b5563; line-height: 1.45; margin-top: 1px; }
  .sg-ids { display: flex; flex-wrap: wrap; gap: 5px 8px; margin-top: 8px; }
  .sg-ids span { font-size: 10.5px; font-weight: 700; color: #111827; border-left: 3px solid ${accent}; background: #f3f4f6; padding: 2px 8px; }
  .sg-cards { display: flex; gap: 10px; margin-top: 10px; }
  .sg-card { flex: 1; border: 1px solid #e5e7eb; }
  .sg-card-h { font-size: 10.5px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: ${accent}; background: ${accent}14; padding: 4px 10px; border-bottom: 1px solid #e5e7eb; }
  .sg-card .pd-kv { margin: 5px 10px; width: calc(100% - 20px); }
  .pd-tot tr.due td { color: ${accent}; }
`;
  const h = doc.hotel;
  const head = `
  <div class="sg-head">
    <div class="sg-left">
      <span class="sg-title"${titleStyle(doc, '#fecaca')}>${esc(doc.title)}</span>
      <div>${docMeta(doc)}<div class="sg-copy">${esc(doc.copyLabel)}</div></div>
    </div>
    <div class="sg-right">
      ${h.logoUrl ? `<img class="sg-logo" src="${esc(h.logoUrl)}" alt="${esc(h.name)}"/>` : ''}
      <div style="min-width:0">
        <div class="sg-name">${esc(h.name)}</div>
        ${h.tagline ? `<div class="sg-tag">${esc(h.tagline)}</div>` : ''}
        <div class="sg-addr">${addressBlock(doc)}</div>
      </div>
    </div>
  </div>
  ${ids ? `<div class="sg-ids">${ids}</div>` : ''}
  <div class="sg-cards">
    <div class="sg-card"><div class="sg-card-h">Billed To</div>${billedTo(doc)}</div>
    <div class="sg-card"><div class="sg-card-h">${isFood ? 'Order Details' : 'Stay Details'}</div>${details(doc)}</div>
  </div>`;
  return page(doc, css, head);
}

export function renderLuxuryDesign(doc: DesignDoc, id: LuxuryDesignId): string {
  if (id === 'heritage') return renderHeritage(doc);
  if (id === 'noir') return renderNoir(doc);
  if (id === 'emerald') return renderEmerald(doc);
  if (id === 'monogram') return renderMonogram(doc);
  return renderSignature(doc);
}
