import React from 'react';
import { Printer } from 'lucide-react';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { escapeHtml, printThermalDocument } from '../utils/posHelpers';
import { usePosModule } from '../context';

export const PosPrintKotModal: React.FC = () => {
  const {
    menuItems,
    hotelName,
    printingKotOrder,
    setPrintingKotOrder,
  } = usePosModule();
  return (
    <>
      {printingKotOrder && (() => {
        const kotOrd = printingKotOrder.order;
        const targetLabel = kotOrd.roomNumber
          ? `Room ${kotOrd.roomNumber}`
          : kotOrd.orderType === 'Takeaway'
          ? 'Takeaway Counter'
          : `Table ${kotOrd.tableNumber || 'Counter'}`;
        const guestCountLabel = kotOrd.pax ? `${kotOrd.pax} Guest(s)` : '1 Guest';
        const stationsSet = Array.from(
          new Set(
            kotOrd.items.map(
              (it) =>
                it.kitchenStation ||
                menuItems.find((m) => m.id === it.itemId)?.kitchenStation ||
                'Main Kitchen'
            )
          )
        );

        const handlePrintIsolatedKot = () => {
          const tagsHtml = [
            printingKotOrder.isReprint
              ? `<span class="tag">REPRINT #${kotOrd.reprintCount || 1}</span>`
              : '',
            kotOrd.isSupplementaryKot
              ? `<span class="tag">SUPPLEMENTARY KOT</span>`
              : '',
          ]
            .filter(Boolean)
            .join('');

          const rowsHtml = kotOrd.items
            .map((it) => {
              const baseName = cleanOrderItemBaseName(it.name, it.variant);
              const stName =
                it.kitchenStation ||
                menuItems.find((m) => m.id === it.itemId)?.kitchenStation ||
                'Main Kitchen';
              const portionHtml = it.variant
                ? `<span class="portion-pill">${escapeHtml(it.variant)}</span>`
                : `<span class="station-lbl">(Regular)</span>`;
              const addonsHtml =
                it.addons && it.addons.length > 0
                  ? `<div style="font-size:9.5px;margin-top:1px;">+ ${escapeHtml(it.addons.join(', '))}</div>`
                  : '';
              const chefNoteHtml = it.itemNotes
                ? `<div class="note-box">* Chef Note: ${escapeHtml(it.itemNotes)}</div>`
                : '';
              return `<tr>
                <td style="padding-right:4px;">
                  <div class="bold">${escapeHtml(baseName)} ${portionHtml}</div>
                  <div class="station-lbl">Station: ${escapeHtml(stName)}</div>
                  ${addonsHtml}
                  ${chefNoteHtml}
                </td>
                <td class="right xbold mono" style="font-size:12px;white-space:nowrap;">x${it.qty}</td>
              </tr>`;
            })
            .join('');

          const orderNoteHtml = kotOrd.instructions
            ? `<div class="order-note"><span class="bold">Chef / Order Instructions:</span> ${escapeHtml(
                kotOrd.instructions
              )}</div>`
            : '';

          const bodyHtml = `
            <div class="center">
              ${tagsHtml ? `<div>${tagsHtml}</div>` : ''}
              <div class="xbold" style="font-size:13px;letter-spacing:0.4px;">${escapeHtml(hotelName)}</div>
              <div class="bold" style="font-size:11px;">KITCHEN ORDER TICKET (KOT)</div>
            </div>
            <div class="solid-divider"></div>
            <table class="meta-grid">
              <tr>
                <td><span class="bold">KOT No:</span> <span class="mono bold">${escapeHtml(
                  kotOrd.kotNumber || kotOrd.orderNumber
                )}</span></td>
                <td class="right"><span class="bold">Order:</span> <span class="mono">${escapeHtml(
                  kotOrd.orderNumber
                )}</span></td>
              </tr>
              <tr>
                <td><span class="bold">${kotOrd.roomNumber ? 'Room:' : 'Table:'}</span> <span class="xbold">${escapeHtml(
                  targetLabel
                )}</span></td>
                <td class="right"><span class="bold">Mode:</span> ${escapeHtml(kotOrd.orderType)}</td>
              </tr>
              <tr>
                <td><span class="bold">Guests:</span> ${escapeHtml(guestCountLabel)}</td>
                <td class="right"><span class="bold">Station:</span> ${escapeHtml(
                  stationsSet.join(', ')
                )}</td>
              </tr>
              ${
                kotOrd.customerName || kotOrd.waiterName
                  ? `<tr>
                      <td>${kotOrd.customerName ? `<span class="bold">Guest:</span> ${escapeHtml(kotOrd.customerName)}` : ''}</td>
                      <td class="right">${kotOrd.waiterName ? `<span class="bold">Steward:</span> ${escapeHtml(kotOrd.waiterName)}` : ''}</td>
                    </tr>`
                  : ''
              }
              <tr>
                <td colspan="2"><span class="bold">Date &amp; Time:</span> <span class="mono">${escapeHtml(
                  kotOrd.dateTime
                )}</span></td>
              </tr>
            </table>
            <div class="solid-divider"></div>
            <table class="items-tbl">
              <thead>
                <tr>
                  <th>Item / Portion / Station</th>
                  <th class="right">Qty</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
            ${orderNoteHtml}
            <div class="divider"></div>
            <div class="center" style="font-size:9.5px;">Total Items: ${kotOrd.items.reduce(
              (s, i) => s + i.qty,
              0
            )} • Prepared via DirectStay POS</div>
          `;

          printThermalDocument(
            `${kotOrd.kotNumber || kotOrd.orderNumber} - ${hotelName}`,
            bodyHtml
          );
        };

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPrintingKotOrder(null)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-3.5 font-mono text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <div>
                  {printingKotOrder.isReprint && (
                    <span className="inline-block px-2 py-0.5 mr-1 rounded bg-amber-200 text-amber-950 font-extrabold text-[10px]">
                      REPRINT #{kotOrd.reprintCount || 1}
                    </span>
                  )}
                  {kotOrd.isSupplementaryKot && (
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-200 text-blue-950 font-extrabold text-[10px]">
                      SUPPLEMENTARY KOT
                    </span>
                  )}
                </div>
                <div className="text-sm font-extrabold text-slate-900 uppercase">{hotelName}</div>
                <div className="text-[11px] font-extrabold text-amber-700">
                  KITCHEN ORDER TICKET (80mm Thermal)
                </div>
              </div>

              <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[11px] border-b border-dashed border-slate-300 pb-2.5">
                <div>
                  <span className="text-slate-500">KOT No:</span>{' '}
                  <strong className="text-slate-900">{kotOrd.kotNumber || kotOrd.orderNumber}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Order No:</span>{' '}
                  <strong className="text-slate-900">{kotOrd.orderNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{kotOrd.roomNumber ? 'Room:' : 'Table:'}</span>{' '}
                  <strong className="text-slate-900">{targetLabel}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Type:</span>{' '}
                  <strong className="text-slate-900">{kotOrd.orderType}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Guests:</span>{' '}
                  <strong className="text-slate-900">{guestCountLabel}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Station:</span>{' '}
                  <strong className="text-slate-900">{stationsSet.join(', ')}</strong>
                </div>
                {kotOrd.waiterName && (
                  <div>
                    <span className="text-slate-500">Waiter:</span>{' '}
                    <strong className="text-slate-800">{kotOrd.waiterName}</strong>
                  </div>
                )}
                <div className={kotOrd.waiterName ? 'text-right' : 'col-span-2'}>
                  <span className="text-slate-500">Date/Time:</span>{' '}
                  <strong className="text-slate-800">{kotOrd.dateTime}</strong>
                </div>
              </div>

              <div className="space-y-2 border-b border-dashed border-slate-300 pb-3 max-h-60 overflow-y-auto">
                <div className="flex justify-between font-bold text-slate-500 text-[10px] uppercase">
                  <span>Item • Portion • Station</span>
                  <span>Qty</span>
                </div>
                {kotOrd.items.map((it, idx) => {
                  const cleanName = cleanOrderItemBaseName(it.name, it.variant);
                  const stName =
                    it.kitchenStation ||
                    menuItems.find((m) => m.id === it.itemId)?.kitchenStation ||
                    'Main Kitchen';
                  return (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between items-start gap-2 font-bold text-slate-900">
                        <div>
                          <span>{cleanName}</span>
                          {it.variant ? (
                            <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-extrabold">
                              {it.variant}
                            </span>
                          ) : null}
                          <div className="text-[10px] font-normal text-slate-500">
                            Station: {stName}
                            {it.addons && it.addons.length > 0 ? ` • + ${it.addons.join(', ')}` : ''}
                          </div>
                        </div>
                        <span className="text-sm font-extrabold">x{it.qty}</span>
                      </div>
                      {it.itemNotes && (
                        <div className="text-[10.5px] font-bold text-rose-700">
                          Chef Note: {it.itemNotes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {kotOrd.instructions && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  <strong>Chef Instructions:</strong> {kotOrd.instructions}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePrintIsolatedKot}
                  className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print 80mm KOT
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingKotOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
