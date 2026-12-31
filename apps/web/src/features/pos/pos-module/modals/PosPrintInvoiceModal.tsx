import React from 'react';
import { Printer, Receipt, Download, Eye } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { buildPosA4InvoiceHtml, downloadPosA4InvoicePdf, printPosA4Invoice, resolvePosHotelInfo } from '../../posA4Invoice';
import { escapeHtml, printThermalDocument } from '../utils/posHelpers';
import { usePosModule } from '../context';
import { PosOrderGstDetails } from '../components/PosOrderGstDetails';

export const PosPrintInvoiceModal: React.FC = () => {
  const {
    menuItems,
    bookings,
    hotelName,
    hotelSettings,
    posCapabilities,
    printingFoodOrder,
    setPrintingFoodOrder,
    invoiceFormatTab,
    setInvoiceFormatTab,
    configuredFnbGst,
  } = usePosModule();
  // Restaurant name from POS settings goes on food bills; empty means the hotel name.
  const billBrandName = String((hotelSettings as any)?.posRestaurantName || '').trim() || hotelName;
  return (
    <>
      {printingFoodOrder && (() => {
        const handlePrintIsolatedBill = () => {
          const itemRowsHtml = printingFoodOrder.items
            .map((it) => {
              const cleanName = cleanOrderItemBaseName(it.name, it.variant);
              const portionLbl = it.variant ? ` (${escapeHtml(it.variant)})` : '';
              const addonsLbl =
                it.addons && it.addons.length > 0
                  ? `<div style="font-size:9px;color:#333;">+ ${escapeHtml(it.addons.join(', '))}</div>`
                  : '';
              return `<tr>
                <td>
                  <div class="bold">${escapeHtml(cleanName)}${portionLbl}</div>
                  ${addonsLbl}
                </td>
                <td class="center mono">${it.qty}</td>
                <td class="right mono">₹${r2(it.price).toFixed(2)}</td>
                <td class="right bold mono">₹${r2(it.qty * it.price).toFixed(2)}</td>
              </tr>`;
            })
            .join('');

          const pkgRowHtml =
            (printingFoodOrder.packagingCharge || 0) > 0
              ? `<tr>
                  <td class="bold">Packaging Charge</td>
                  <td class="center mono">1</td>
                  <td class="right mono">₹${r2(printingFoodOrder.packagingCharge || 0).toFixed(2)}</td>
                  <td class="right bold mono">₹${r2(printingFoodOrder.packagingCharge || 0).toFixed(2)}</td>
                </tr>`
              : '';

          const halfGstPct = ((printingFoodOrder.gstRate ?? configuredFnbGst) / 2).toFixed(1);
          const paymentsHtml =
            printingFoodOrder.payments && printingFoodOrder.payments.length > 0
              ? `<div class="divider"></div>` +
                printingFoodOrder.payments
                  .map(
                    (p) =>
                      `<div style="display:flex;justify-content:space-between;font-size:10px;">
                        <span>Paid (${escapeHtml(p.method)}${p.reference ? ` • ${escapeHtml(p.reference)}` : ''})</span>
                        <span class="bold mono">₹${r2(p.amount).toFixed(2)}</span>
                      </div>`
                  )
                  .join('')
              : '';

          const isNonGstThermal = Boolean(
            printingFoodOrder.isWithoutGst || Number(printingFoodOrder.taxAmount || 0) <= 0
          );
          const hotelGstinThermal = String(hotelSettings?.gstin || (hotelSettings as any)?.gstNumber || '').trim();
          const thermalLogo = String((hotelSettings as any)?.posLogoUrl || (hotelSettings as any)?.logoUrl || '').trim();
          const thermalFssai = String((hotelSettings as any)?.posFssaiNumber || '').trim();
          const thermalInclGst = Boolean((printingFoodOrder as any).pricesIncludeGst) && !isNonGstThermal;
          const bodyHtml = `
            <div class="center">
              ${thermalLogo ? `<img src="${escapeHtml(thermalLogo)}" alt="" style="max-width:120px;max-height:60px;object-fit:contain;margin:0 auto 3px;display:block;" />` : ''}
              <div class="xbold" style="font-size:13px;">${escapeHtml(billBrandName)}</div>
              ${!isNonGstThermal && hotelGstinThermal ? `<div class="mono" style="font-size:9.5px;">GSTIN: ${escapeHtml(hotelGstinThermal)}</div>` : ''}
              ${thermalFssai ? `<div class="mono" style="font-size:9.5px;">FSSAI Lic. No.: ${escapeHtml(thermalFssai)}</div>` : ''}
              <div class="tag">${
                isNonGstThermal
                  ? 'BILL OF SUPPLY'
                  : printingFoodOrder.customerGstin
                  ? 'B2B GST TAX INVOICE'
                  : 'RESTAURANT TAX INVOICE'
              }</div>
            </div>
            <div class="solid-divider"></div>
            <table class="meta-grid">
              <tr>
                <td><span class="bold">Bill No:</span> <span class="mono">${escapeHtml(printingFoodOrder.orderNumber)}</span></td>
                <td class="right"><span class="bold">Mode:</span> ${escapeHtml(printingFoodOrder.orderType)}</td>
              </tr>
              <tr>
                <td><span class="bold">${printingFoodOrder.roomNumber ? 'Room:' : 'Table:'}</span> ${escapeHtml(
                  printingFoodOrder.roomNumber ? `Room ${printingFoodOrder.roomNumber}` : printingFoodOrder.tableNumber || 'Counter'
                )}</td>
                <td class="right"><span class="bold">Date:</span> <span class="mono">${escapeHtml(printingFoodOrder.dateTime)}</span></td>
              </tr>
              ${
                printingFoodOrder.customerName
                  ? `<tr><td colspan="2"><span class="bold">Guest:</span> ${escapeHtml(printingFoodOrder.customerName)}</td></tr>`
                  : ''
              }
              ${
                printingFoodOrder.companyName || (!isNonGstThermal && printingFoodOrder.customerGstin)
                  ? `<tr><td colspan="2"><span class="bold">${!isNonGstThermal && printingFoodOrder.customerGstin ? 'Company/GSTIN:' : 'Company:'}</span> ${escapeHtml(
                      [printingFoodOrder.companyName, !isNonGstThermal ? printingFoodOrder.customerGstin : ''].filter(Boolean).join(' • ')
                    )}</td></tr>`
                  : ''
              }
            </table>
            <div class="solid-divider"></div>
            <table class="items-tbl">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th class="center">Qty</th>
                  <th class="right">Rate</th>
                  <th class="right">Amt</th>
                </tr>
              </thead>
              <tbody>${itemRowsHtml}${pkgRowHtml}</tbody>
            </table>
            <div class="solid-divider"></div>
            <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span class="mono">₹${r2(printingFoodOrder.subtotal).toFixed(2)}</span></div>
            ${
              (printingFoodOrder.discount || 0) > 0
                ? `<div style="display:flex;justify-content:space-between;"><span>Discount</span><span class="mono">− ₹${r2(printingFoodOrder.discount || 0).toFixed(2)}</span></div>`
                : ''
            }
            ${
              printingFoodOrder.isWithoutGst
                ? `<div style="display:flex;justify-content:space-between;"><span>GST</span><span class="mono">₹0.00</span></div>`
                : (() => {
                    const cgstVal = r2((printingFoodOrder.taxAmount || 0) / 2);
                    const sgstVal = r2((printingFoodOrder.taxAmount || 0) - cgstVal);
                    return `<div style="display:flex;justify-content:space-between;"><span>CGST (${halfGstPct}%)</span><span class="mono">₹${cgstVal.toFixed(2)}</span></div>
                   <div style="display:flex;justify-content:space-between;"><span>SGST (${halfGstPct}%)</span><span class="mono">₹${sgstVal.toFixed(2)}</span></div>`;
                  })()
            }
            <div class="solid-divider"></div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px;" class="xbold">
              <span>GRAND TOTAL</span>
              <span class="mono">₹${r2(printingFoodOrder.grandTotal).toFixed(2)}</span>
            </div>
            ${
              (printingFoodOrder.advanceDepositApplied || 0) > 0
                ? `<div style="display:flex;justify-content:space-between;margin-top:2px;"><span>Less Advance Deposit</span><span class="mono">− ₹${r2(printingFoodOrder.advanceDepositApplied || 0).toFixed(2)}</span></div>`
                : ''
            }
            ${paymentsHtml}
            ${
              (printingFoodOrder.balanceDue ?? 0) > 0
                ? `<div style="display:flex;justify-content:space-between;margin-top:3px;" class="bold"><span>Balance Due</span><span class="mono">₹${r2(printingFoodOrder.balanceDue || 0).toFixed(2)}</span></div>`
                : ''
            }
            <div class="divider"></div>
            <div class="center bold" style="font-size:10px;">Status: ${escapeHtml(printingFoodOrder.paymentStatus)}</div>
            ${thermalInclGst ? '<div class="center" style="font-size:9.5px;margin-top:2px;">Item prices are inclusive of GST.</div>' : ''}
            <div class="center" style="font-size:9.5px;margin-top:2px;">Thank you for dining at ${escapeHtml(billBrandName)}!</div>
          `;

          printThermalDocument(
            `${printingFoodOrder.orderNumber} - Invoice`,
            bodyHtml
          );
        };

        const resolvedHotelForA4 = resolvePosHotelInfo(
          hotelName,
          hotelSettings,
          posCapabilities.posOutletName
        );
        const linkedBookingForPrint =
          (printingFoodOrder.bookingId
            ? bookings.find((b) => b.id === printingFoodOrder.bookingId)
            : undefined) ||
          (printingFoodOrder.roomNumber
            ? bookings.find(
                (b) =>
                  b.isCheckedIn &&
                  !b.isCheckedOut &&
                  b.roomNumbers.includes(String(printingFoodOrder.roomNumber))
              )
            : undefined) ||
          null;
        const a4Opts = {
          linkedBooking: linkedBookingForPrint,
          menuItems,
          configuredFnbGst,
        };
        const showA4Options = posCapabilities.posA4InvoiceEnabled;
        const isViewingA4 = showA4Options && invoiceFormatTab === 'a4';
        const a4PreviewHtml = isViewingA4
          ? buildPosA4InvoiceHtml(printingFoodOrder, resolvedHotelForA4, a4Opts)
          : '';

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPrintingFoodOrder(null)}
          >
            <div
              className={`bg-white rounded-2xl border border-slate-200 shadow-2xl w-full p-5 sm:p-6 space-y-4 text-xs max-h-[92vh] overflow-y-auto transition-all ${
                isViewingA4 ? 'max-w-4xl' : 'max-w-md'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {showA4Options && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                    <button
                      type="button"
                      data-testid="pos-invoice-tab-thermal"
                      onClick={() => setInvoiceFormatTab('thermal')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        !isViewingA4
                          ? 'bg-amber-500 text-slate-950 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>80mm Thermal</span>
                    </button>
                    <button
                      type="button"
                      data-testid="pos-invoice-tab-a4"
                      onClick={() => setInvoiceFormatTab('a4')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        isViewingA4
                          ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview A4 Invoice</span>
                    </button>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-500">
                    Same Invoice #: <strong className="text-slate-900">{printingFoodOrder.orderNumber}</strong>
                  </span>
                </div>
              )}

              {isViewingA4 ? (
                <div className="space-y-2">
                <PosOrderGstDetails key={printingFoodOrder.id} order={printingFoodOrder} onSaved={(o) => setPrintingFoodOrder(o)} />
                <div className="rounded-xl border border-slate-200 bg-slate-100 p-2 overflow-hidden">
                  <iframe
                    title={`A4 Food Invoice ${printingFoodOrder.orderNumber}`}
                    srcDoc={a4PreviewHtml}
                    className="w-full h-[64vh] bg-white rounded-lg border border-slate-200"
                  />
                </div>
                </div>
              ) : (
                <>
              <div className="text-center border-b border-slate-200 pb-3">
                {String((hotelSettings as any)?.posLogoUrl || (hotelSettings as any)?.logoUrl || '').trim() && (
                  <img
                    src={String((hotelSettings as any)?.posLogoUrl || (hotelSettings as any)?.logoUrl).trim()}
                    alt=""
                    className="mx-auto mb-1.5 max-h-14 max-w-[140px] object-contain"
                  />
                )}
                <div className="text-base font-extrabold text-slate-900 uppercase">{billBrandName}</div>
                {String((hotelSettings as any)?.posFssaiNumber || '').trim() && (
                  <div className="text-[10px] font-mono text-slate-600 mt-0.5">
                    FSSAI Lic. No.: {String((hotelSettings as any).posFssaiNumber).trim()}
                  </div>
                )}
                <div className="mt-2 inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px] uppercase">
                  {printingFoodOrder.isWithoutGst
                    ? 'Restaurant Food Bill (Bill of Supply)'
                    : printingFoodOrder.customerGstin
                    ? 'B2B Restaurant GST Tax Invoice'
                    : 'Restaurant Food Bill / Tax Invoice'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 border-b border-slate-100 pb-2.5">
                <div>
                  <div>
                    <strong>Bill No:</strong> {printingFoodOrder.orderNumber}
                  </div>
                  <div>
                    <strong>Mode:</strong> {printingFoodOrder.orderType}
                  </div>
                  {printingFoodOrder.companyName && (
                    <div>
                      <strong>Company:</strong> {printingFoodOrder.companyName}
                    </div>
                  )}
                  {!printingFoodOrder.isWithoutGst && Number(printingFoodOrder.taxAmount || 0) > 0 && printingFoodOrder.customerGstin && (
                    <div>
                      <strong>Customer GSTIN:</strong> {printingFoodOrder.customerGstin}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div>
                    <strong>Date:</strong> {printingFoodOrder.dateTime}
                  </div>
                  <div>
                    <strong>Target:</strong>{' '}
                    {printingFoodOrder.roomNumber
                      ? `Room ${printingFoodOrder.roomNumber}`
                      : `Table ${printingFoodOrder.tableNumber || 'Counter'}`}
                  </div>
                  {printingFoodOrder.customerName && (
                    <div>
                      <strong>Guest:</strong> {printingFoodOrder.customerName}
                    </div>
                  )}
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400">
                    <th className="py-1.5">Dish</th>
                    <th className="py-1.5 text-center">Qty</th>
                    <th className="py-1.5 text-right">Rate</th>
                    <th className="py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printingFoodOrder.items.map((it, idx) => {
                    const cleanName = cleanOrderItemBaseName(it.name, it.variant);
                    return (
                      <tr key={idx}>
                        <td className="py-1.5 font-semibold text-slate-800">
                          <div>
                            {cleanName}
                            {it.variant ? (
                              <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                {it.variant}
                              </span>
                            ) : null}
                          </div>
                          {it.addons && it.addons.length > 0 && (
                            <div className="text-[10px] text-slate-500 font-normal">
                              + {it.addons.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 text-center">{it.qty}</td>
                        <td className="py-1.5 text-right">{formatCurrency(it.price)}</td>
                        <td className="py-1.5 text-right font-bold">{formatCurrency(r2(it.qty * it.price))}</td>
                      </tr>
                    );
                  })}
                  {(printingFoodOrder.packagingCharge || 0) > 0 && (
                    <tr>
                      <td className="py-1.5 font-semibold text-slate-700">Packaging Charge</td>
                      <td className="py-1.5 text-center">1</td>
                      <td className="py-1.5 text-right">{formatCurrency(printingFoodOrder.packagingCharge || 0)}</td>
                      <td className="py-1.5 text-right font-bold">{formatCurrency(printingFoodOrder.packagingCharge || 0)}</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-2.5 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Food Subtotal
                    {printingFoodOrder.pricesIncludeGst && !printingFoodOrder.isWithoutGst ? ' (excl. GST)' : ''}
                  </span>
                  <span>{formatCurrency(printingFoodOrder.subtotal)}</span>
                </div>
                {(printingFoodOrder.discount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Discount
                      {printingFoodOrder.discountMeta?.reason ? ` (${printingFoodOrder.discountMeta.reason})` : ''}
                    </span>
                    <span>− {formatCurrency(printingFoodOrder.discount || 0)}</span>
                  </div>
                )}
                {printingFoodOrder.isWithoutGst ? (
                  <div className="flex justify-between text-slate-500">
                    <span>GST</span>
                    <span>Not Applied (₹0)</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>CGST ({((printingFoodOrder.gstRate ?? configuredFnbGst) / 2).toFixed(1)}%)</span>
                      <span>{formatCurrency(Math.round(((printingFoodOrder.taxAmount || 0) / 2) * 100) / 100)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>SGST ({((printingFoodOrder.gstRate ?? configuredFnbGst) / 2).toFixed(1)}%)</span>
                      <span>
                        {formatCurrency(
                          Math.round(((printingFoodOrder.taxAmount || 0) - Math.round(((printingFoodOrder.taxAmount || 0) / 2) * 100) / 100) * 100) / 100,
                        )}
                      </span>
                    </div>
                  </>
                )}
                {(printingFoodOrder.advanceDepositApplied || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Advance Deposit Deducted</span>
                    <span>− {formatCurrency(printingFoodOrder.advanceDepositApplied || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span>{formatCurrency(printingFoodOrder.grandTotal)}</span>
                </div>
                {printingFoodOrder.payments && printingFoodOrder.payments.length > 0 && (
                  <div className="pt-1 text-[11px] text-slate-600 space-y-0.5">
                    {printingFoodOrder.payments.map((p, i) => (
                      <div key={i} className="flex justify-between">
                        <span>
                          Paid via {p.method}
                          {p.reference ? ` (${p.reference})` : ''}
                        </span>
                        <span className="font-bold">{formatCurrency(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {(printingFoodOrder.balanceDue ?? 0) > 0 && (
                  <div className="flex justify-between text-xs font-extrabold text-rose-600 pt-1">
                    <span>Balance Due</span>
                    <span>{formatCurrency(printingFoodOrder.balanceDue || 0)}</span>
                  </div>
                )}
                <div className="text-[11px] font-bold text-emerald-700 pt-1">
                  Settlement Status: {printingFoodOrder.paymentStatus}
                </div>
                {printingFoodOrder.pricesIncludeGst && !printingFoodOrder.isWithoutGst && (
                  <div className="text-[10px] text-slate-500">Item prices are inclusive of GST.</div>
                )}
              </div>
                </>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handlePrintIsolatedBill}
                  className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print 80mm Invoice
                </button>
                {showA4Options && (
                  <>
                    <button
                      type="button"
                      data-testid="pos-print-a4-btn"
                      onClick={() => printPosA4Invoice(printingFoodOrder, resolvedHotelForA4, a4Opts)}
                      className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-[color:var(--ds-primary,#17120F)] hover:bg-black text-[#F5D88A] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print A4 Invoice
                    </button>
                    <button
                      type="button"
                      data-testid="pos-download-a4-pdf-btn"
                      onClick={() => downloadPosA4InvoicePdf(printingFoodOrder, resolvedHotelForA4, a4Opts)}
                      className="flex-1 min-w-[145px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download A4 PDF
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPrintingFoodOrder(null)}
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
