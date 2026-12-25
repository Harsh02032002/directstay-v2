import { PosOrder } from '@directstay/shared/types/pms';
import { openPrintWindow } from '@directstay/shared/print/printDocument';

export function createPrintKotTicket(ctx: any) {
  const { items, hotelName, hotelSettings, foodGstRate } = ctx;
  const printKotTicket = (kot: PosOrder) => {
    const escHtml = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const isWithGst = !kot.isWithoutGst;
    const rowsHtml = kot.items
      .map(it => {
        const catPrice = it.menuPrice ?? items.find(m => m.id === it.itemId)?.price;
        const diffNote =
          catPrice !== undefined && Math.abs(Number(it.price) - Number(catPrice)) >= 0.5
            ? `<div style="font-size:10px;color:#555">Menu: Rs ${Number(catPrice).toFixed(2)}</div>`
            : '';
        return `<tr>
          <td style="padding:5px 4px;border-bottom:1px dashed #ccc">
            <div style="font-weight:700">${escHtml(it.itemName)}${it.selectedVariant ? ` (${escHtml(it.selectedVariant)})` : ''}</div>
            ${it.itemNotes ? `<div style="font-size:10px;color:#444">Note: ${escHtml(it.itemNotes)}</div>` : ''}
            ${diffNote}
          </td>
          <td style="padding:5px 4px;text-align:center;border-bottom:1px dashed #ccc;font-weight:700">${it.quantity}</td>
          <td style="padding:5px 4px;text-align:right;border-bottom:1px dashed #ccc">${Number(it.price).toFixed(2)}</td>
          <td style="padding:5px 4px;text-align:right;border-bottom:1px dashed #ccc;font-weight:700">${Number(it.total).toFixed(2)}</td>
        </tr>`;
      })
      .join('');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>KOT ${escHtml(kot.orderNumber)}</title>
      <style>
        @page { size: 80mm 297mm; margin: 4mm; }
        body { font-family: 'Courier New', monospace; color: #111; margin: 0; padding: 8px; max-width: 72mm; box-sizing: border-box; margin-inline: auto; font-size: 12px; }
        .center { text-align: center; }
        .hr { border-top: 1px dashed #111; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      </style></head><body>
      <div class="center">
        <div style="font-size:15px;font-weight:800">${escHtml(hotelName || hotelSettings?.name || 'HOTEL RESTAURANT')}</div>
        <div style="font-size:13px;font-weight:800;margin-top:2px">KITCHEN ORDER TICKET (KOT)</div>
        <div>Ticket #: <strong>${escHtml(kot.orderNumber)}</strong></div>
        <div>Date: ${escHtml(kot.date)} &nbsp; Time: ${escHtml(kot.kotSentAt || kot.time)}</div>
      </div>
      <div class="hr"></div>
      <div><strong>Guest:</strong> ${escHtml(kot.guestName || 'Walk-in Guest')}</div>
      <div><strong>Type:</strong> ${escHtml(kot.orderType)}${kot.roomNumber ? ` | <strong>Room: ${escHtml(kot.roomNumber)}</strong>` : ''}${kot.tableNo ? ` | <strong>Table: ${escHtml(kot.tableNo)}</strong>` : ''}</div>
      ${kot.waiterName ? `<div><strong>Steward/Waiter:</strong> ${escHtml(kot.waiterName)}</div>` : ''}
      <div class="hr"></div>
      <table>
        <thead>
          <tr style="border-bottom:1px solid #111">
            <th style="text-align:left;padding:4px">Item</th>
            <th style="text-align:center;padding:4px">Qty</th>
            <th style="text-align:right;padding:4px">Rate</th>
            <th style="text-align:right;padding:4px">Amt</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="hr"></div>
      <div style="display:flex;justify-content:space-between"><span>Subtotal:</span><strong>Rs ${Number(kot.subtotal || 0).toFixed(2)}</strong></div>
      ${Number(kot.discount || 0) > 0 ? `<div style="display:flex;justify-content:space-between"><span>Discount:</span><strong>-Rs ${Number(kot.discount || 0).toFixed(2)}</strong></div>` : ''}
      <div style="display:flex;justify-content:space-between">
        <span>GST (${isWithGst ? `${foodGstRate}% Included` : 'Excluded / 0%'}):</span>
        <strong>Rs ${isWithGst ? Number(kot.taxAmount || 0).toFixed(2) : '0.00'}</strong>
      </div>
      <div class="hr"></div>
      <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800">
        <span>KOT TOTAL:</span>
        <span>Rs ${Number(kot.grandTotal || 0).toFixed(2)}</span>
      </div>
      <div class="hr"></div>
      <div class="center" style="font-size:10.5px;margin-top:6px">Prepared via DirectStay POS • ${isWithGst ? 'Taxable KOT' : 'Non-GST KOT'}</div>
      </body></html>`;
    openPrintWindow(html, true, { widthMm: 80, marginMm: 4 });
  };
  return printKotTicket;
}
