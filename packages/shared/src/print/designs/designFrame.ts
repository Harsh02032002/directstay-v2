/**
 * Page skeleton every alternative invoice design uses. It keeps the structure the A4 page-splitting script expects
 * (.mm-outer > table.mm-page with the bill heading in <thead>, signatures in <tfoot>, and the item table
 * table.mm-ledger-table first in <tbody>), so long bills split into sheets with the heading and signatures on each.
 */
import { INVOICE_PAGINATE_SCRIPT } from '../invoicePaginate';
import { esc } from './designDoc';

const BASE_CSS = `
  @page { size: A4 portrait; margin: 10mm 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; line-height: 1.4; }
  table { border-collapse: collapse; width: 100%; }
  img { max-width: 100%; }
  .mm-outer { position: relative; width: 100%; max-width: 190mm; margin: 0 auto; background: #fff; }
  .mm-page { width: 100%; border-collapse: separate; border-spacing: 0; }
  .mm-page > thead > tr > td, .mm-page > tbody > tr > td, .mm-page > tfoot > tr > td { padding: 0; vertical-align: top; }
  .mm-ledger-table { width: 100%; border-collapse: collapse; }
  .mm-ledger-table tbody tr, .ds-keep { break-inside: avoid; page-break-inside: avoid; }
  .mm-sheet + .mm-sheet { break-before: page; page-break-before: always; }
  .ds-right { text-align: right; }
  .ds-center { text-align: center; }
  .ds-nowrap { white-space: nowrap; }
  .ds-small { font-size: 10.5px; color: #444; }
  .superseded-watermark {
    position: absolute; top: 38%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg);
    font-size: 52px; font-weight: 900; letter-spacing: 6px; color: rgba(220, 38, 38, 0.14);
    border: 5px solid rgba(220, 38, 38, 0.18); padding: 8px 24px; border-radius: 10px;
    pointer-events: none; white-space: nowrap; z-index: 10; text-transform: uppercase;
  }
  .ds-superseded-bar { padding: 7px 12px; background: #FEF2F2; border-bottom: 1.5px solid #DC2626; color: #991B1B; font-size: 11.5px; font-weight: 700; }
  @media screen {
    body { background: #eef1f5; padding: 14px 8px; }
    .mm-outer { box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12); }
    .mm-sheet + .mm-sheet { margin-top: 14px; }
  }
  @media print {
    body { background: #fff; padding: 0; }
    .mm-outer { max-width: 100%; box-shadow: none; }
  }
`;

/** Outer box drawn on the page cells, so every printed sheet gets a closed border. */
export const BOXED_FRAME_CSS = `
  .mm-page > thead > tr > td { border: 1.6px solid #000; border-bottom: none; }
  .mm-page > tbody > tr > td { border-left: 1.6px solid #000; border-right: 1.6px solid #000; }
  .mm-page > tfoot > tr > td { border: 1.6px solid #000; border-top: none; }
`;

export interface DesignPageParts {
  documentTitle: string;
  css: string;
  head: string;
  foot: string;
  /** The item table: must be a single <table class="mm-ledger-table"> with a <thead> and a <tbody>. */
  ledger: string;
  /** Everything after the item table (totals, words, notes). Top-level elements only. */
  tail: string;
  superseded?: { by?: string } | null;
}

export function renderDesignPage(p: DesignPageParts): string {
  const sup = p.superseded;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>${esc(p.documentTitle)}</title>
<style>
${BASE_CSS}
${p.css}
</style>
</head>
<body>
<div class="mm-outer">
  ${sup ? `<div class="superseded-watermark">SUPERSEDED</div>` : ''}
<table class="mm-page">
<thead><tr><td>
  ${sup ? `<div class="ds-superseded-bar">SUPERSEDED — REVERSED${sup.by ? ` BY ${esc(sup.by)}` : ''} | Historical audit record only.</div>` : ''}
${p.head}
</td></tr></thead>
<tfoot><tr><td>
${p.foot}
</td></tr></tfoot>
<tbody><tr><td>
${p.ledger}
${p.tail}
</td></tr></tbody>
</table>
</div>
<script>${INVOICE_PAGINATE_SCRIPT}</script>
</body>
</html>`;
}
