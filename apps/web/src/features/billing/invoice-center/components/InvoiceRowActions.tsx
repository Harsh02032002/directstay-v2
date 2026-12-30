import React from 'react';
import { Printer, Download, CreditCard, FilePlus2, Eye, UtensilsCrossed, Pencil } from 'lucide-react';
import { buildStayBill, buildInvoiceRecord, buildMergedCombinedInvoice } from '@directstay/shared/billing/stayBilling';
import { invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';
import type { InvoiceRowData } from '../utils/invoiceRowData';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function InvoiceRowActions({ data, model }: { data: InvoiceRowData; model: InvoiceCenterModel }) {
  const {
    bookingForModal, displayScope, isFolioRow, inv, isRowCreditNote, isRowSuperseded, companionFoodInv,
    isRowFoodBill, companionRoomInv, isRowRoomBill, hasGst, isSplitFoodRoomActive, linkedBooking,
    effectiveBalanceDue,
  } = data;
  const {
    onOpenInvoiceModal, onEditInvoice, appBookings, appCheckins, appInvoices, hotelSettings, settings,
    posOrders, laundryOrders, waterBottles, rooms, onCreateSeparateInvoice, setSelectedBookingId,
    setSelectedScope, setCreateWithGst, onSubTabChange, onOpenRecordPayment,
  } = model;

  return (
    <td className="py-3.5 px-4 text-right">
      <div className="flex items-center justify-end gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() =>
            onOpenInvoiceModal(
              bookingForModal,
              displayScope,
              isFolioRow ? undefined : inv
            )
          }
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition shadow-2xs"
          title="View Folio & Invoice Breakdown"
        >
          <Eye className="w-3.5 h-3.5 text-slate-600" />
          View
        </button>
        {onEditInvoice && !inv.banquetBookingId && !isFolioRow && !isRowCreditNote && !isRowSuperseded && (
          <button
            type="button"
            onClick={() => onEditInvoice(inv)}
            className="px-2.5 py-1.5 rounded-lg border border-[color:var(--ds-accent,#C49A3A)] bg-[#FDF8ED] hover:bg-amber-100 text-[color:var(--ds-primary,#17120F)] font-bold text-[11px] flex items-center gap-1 cursor-pointer transition shadow-2xs"
            title="Edit Invoice — Room Bill, Food Bill or Combined Bill (split / unsplit)"
          >
            <Pencil className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
            Edit
          </button>
        )}
        {(() => {
          const rawAppBkg =
            appBookings.find((b) => String(b?.id || '') === String(inv.bookingId || '')) || null;
          const rawAppCk =
            appCheckins.find(
              (c) =>
                String(c?.id || '') === String(inv.bookingId || '') ||
                String(c?.bookingId || '') === String(inv.bookingId || '')
            ) || null;

          const rawCurrentInv =
            appInvoices.find((ai) => String(ai?.id || '') === String(inv.id)) || null;
          const rawFoodInv = companionFoodInv
            ? appInvoices.find((ai) => String(ai?.id || '') === String(companionFoodInv.id)) || null
            : isRowFoodBill
            ? rawCurrentInv
            : null;
          const rawRoomInv = companionRoomInv
            ? appInvoices.find((ai) => String(ai?.id || '') === String(companionRoomInv.id)) || null
            : isRowRoomBill
            ? rawCurrentInv
            : null;

          const isRecGst = (rec: any): boolean =>
            !(
              rec?.isWithoutGst === true ||
              (rec?.gstRate !== undefined && Number(rec.gstRate) <= 0) ||
              (rec?.gstRate === undefined &&
                Number(rec?.gst ?? rec?.taxAmount ?? rec?.totalTax ?? 0) <= 0)
            );

          const printScopedPdf = (filterKind: 'all' | 'room_only' | 'food_only') => {
            // 1. Prefer the actual saved split invoice record (preserves exact INV/...-F number,
            //    itemized edited food dishes, GST mode & Food/Room payment breakdown).
            if (filterKind === 'food_only' && rawFoodInv) {
              const foodGstOn = isRecGst(rawFoodInv);
              openPrintWindow(
                invoiceRecordToPrintHtml(
                  { ...(rawFoodInv as any), isWithoutGst: !foodGstOn },
                  (hotelSettings || settings) as any,
                  rawAppCk as any,
                  rawAppBkg as any,
                  'food_only',
                  posOrders
                ),
                true
              );
              return;
            }

            if (filterKind === 'room_only' && rawRoomInv) {
              const roomGstOn = isRecGst(rawRoomInv);
              openPrintWindow(
                invoiceRecordToPrintHtml(
                  { ...(rawRoomInv as any), isWithoutGst: !roomGstOn },
                  (hotelSettings || settings) as any,
                  rawAppCk as any,
                  rawAppBkg as any,
                  'room_only',
                  posOrders
                ),
                true
              );
              return;
            }

            // Combined Bill for a stay split into separate Room + Food invoices:
            // merge both saved records so edits to either bill appear cleanly together.
            // Combined Bill for a stay with a Separate Food invoice (-F):
            // merge saved Room invoice (or Live Room Folio if no Room invoice exists yet)
            // with the Separate Food invoice as a clean summary line (Food Bill # + Order # + Amount).
            if (
              filterKind === 'all' &&
              rawFoodInv &&
              (rawRoomInv || rawAppBkg || rawAppCk || bookingForModal) &&
              (!rawRoomInv || String(rawRoomInv.id) !== String(rawFoodInv.id))
            ) {
              const roomLiveNoGst = Boolean(
                (rawAppCk as any)?.isWithoutGst === true ||
                  ((rawAppCk as any)?.gstRate !== undefined && Number((rawAppCk as any).gstRate) <= 0) ||
                  (rawAppCk as any)?.gstInvoice === false ||
                  (rawAppBkg as any)?.isWithoutGst === true ||
                  (rawAppBkg as any)?.gstInvoice === false ||
                  ((rawAppBkg as any)?.taxRate !== undefined && Number((rawAppBkg as any).taxRate) <= 0)
              );
              const liveRoomStay = rawRoomInv
                ? null
                : buildStayBill({
                    booking: (rawAppBkg || bookingForModal) as any,
                    checkin: rawAppCk as any,
                    posOrders: posOrders as any,
                    laundryOrders: laundryOrders as any,
                    waterBottles: waterBottles as any,
                    rooms: rooms as any,
                    settings,
                    gstEnabledOverride: roomLiveNoGst ? false : undefined,
                  });
              const merged = buildMergedCombinedInvoice({
                roomInv: rawRoomInv,
                foodInv: rawFoodInv,
                folio: liveRoomStay ? liveRoomStay.folio : null,
                settings: { ...settings, roomRateIncludesGst: false },
                booking: (rawAppBkg || bookingForModal) as any,
                checkin: rawAppCk as any,
                hotelId: (hotelSettings as any)?.id || rawRoomInv?.hotelId || 'hotel-1',
              });
              openPrintWindow(
                invoiceRecordToPrintHtml(
                  merged.invoice as any,
                  (hotelSettings || settings) as any,
                  rawAppCk as any,
                  rawAppBkg as any,
                  'all',
                  posOrders
                ),
                true
              );
              return;
            }

            // 2. Fallback for single combined checkout split-settled invoice (no separate -F record)
            if (rawCurrentInv && !isFolioRow) {
              const curGstOn = isRecGst(rawCurrentInv);
              openPrintWindow(
                invoiceRecordToPrintHtml(
                  { ...(rawCurrentInv as any), isWithoutGst: !curGstOn },
                  (hotelSettings || settings) as any,
                  rawAppCk as any,
                  rawAppBkg as any,
                  filterKind,
                  posOrders
                ),
                true
              );
              return;
            }

            const liveRoomNoGstFlag = Boolean(
              (rawAppCk as any)?.isWithoutGst === true ||
                ((rawAppCk as any)?.gstRate !== undefined && Number((rawAppCk as any).gstRate) <= 0) ||
                (rawAppCk as any)?.gstInvoice === false ||
                (rawAppBkg as any)?.isWithoutGst === true ||
                (rawAppBkg as any)?.gstInvoice === false ||
                ((rawAppBkg as any)?.taxRate !== undefined && Number((rawAppBkg as any).taxRate) <= 0)
            );
            const liveStay = buildStayBill({
              booking: (rawAppBkg || bookingForModal) as any,
              checkin: rawAppCk as any,
              posOrders: posOrders as any,
              laundryOrders: laundryOrders as any,
              waterBottles: waterBottles as any,
              rooms: rooms as any,
              settings,
              gstEnabledOverride: liveRoomNoGstFlag ? false : hasGst,
            });
            const realPaymentHistory = (bookingForModal.payments || [])
              .filter((p) => p && Number(p.amount) > 0)
              .map((p) => ({
                id: p.id,
                amount: Number(p.amount) || 0,
                paymentMethod: String(p.paymentMethod || 'Cash'),
                date: String(p.date || inv.createdAt || '').slice(0, 10),
                referenceNo: p.transactionId,
                notes: p.notes,
              }));
            const printableInv = buildInvoiceRecord({
              id: inv.id,
              invoiceNumber: inv.invoiceNumber,
              hotelId: (hotelSettings as any)?.id || 'hotel-1',
              bookingId: inv.bookingId,
              checkInId: String((rawAppCk as any)?.id || inv.bookingId),
              guestName: inv.customerName,
              guestMobile: inv.mobile || '',
              companyName: inv.companyName,
              guestGstNumber: liveStay.bill.isGstInvoice ? inv.gstNumber : '',
              roomNumbers: inv.roomNumbers || bookingForModal.roomNumbers || [],
              checkInDate: bookingForModal.checkInDate,
              checkOutDate: bookingForModal.checkOutDate,
              nights: bookingForModal.nights || 1,
              bill: liveStay.bill,
              paymentMethod: (inv.paymentMethod as any) || 'UPI',
              dateCreated: inv.createdAt || getTodayIst(),
              invoiceStatus: isFolioRow ? 'Generated' : 'Finalized',
              extra: {
                ...(realPaymentHistory.length > 0 ? { paymentHistory: realPaymentHistory } : {}),
              },
            });
            openPrintWindow(
              invoiceRecordToPrintHtml(
                { ...(printableInv as any), isWithoutGst: !hasGst },
                (hotelSettings || settings) as any,
                rawAppCk as any,
                rawAppBkg as any,
                filterKind,
                posOrders
              ),
              true
            );
          };

          if (isSplitFoodRoomActive) {
            return (
              <>
                <button
                  type="button"
                  onClick={() => printScopedPdf('room_only')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Print Room Bill Only (Zero Food details & ₹0 Food amount)"
                >
                  <Printer className="w-3 h-3" />
                  Room Bill
                </button>
                <button
                  type="button"
                  onClick={() => printScopedPdf('food_only')}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Print Separate Food Bill (All item-wise dishes & Food GST)"
                >
                  <UtensilsCrossed className="w-3 h-3" />
                  Food Bill
                </button>
                <button
                  type="button"
                  onClick={() => printScopedPdf('all')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Print Combined Room + Food Tax Invoice"
                >
                  <Download className="w-3 h-3" />
                  Combined Bill
                </button>
              </>
            );
          }

          return (
            <>
              {isFolioRow && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenInvoiceModal(bookingForModal, 'Only Booking', undefined)
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-[11px] cursor-pointer"
                >
                  Room Only
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onOpenInvoiceModal(
                    bookingForModal,
                    displayScope,
                    isFolioRow ? undefined : inv
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                {hasGst ? 'Print Tax Invoice' : 'Print Bill PDF'}
              </button>
            </>
          );
        })()}
        {onCreateSeparateInvoice && linkedBooking && (
          <button
            type="button"
            onClick={() => {
              setSelectedBookingId(linkedBooking.id);
              setSelectedScope(displayScope);
              setCreateWithGst(!hasGst);
              onSubTabChange('create');
            }}
            className="px-2 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
            title="Generate a brand-new separate invoice"
          >
            <FilePlus2 className="w-3 h-3" />
            + Separate
          </button>
        )}
        {effectiveBalanceDue > 0 && linkedBooking && (
          <button
            type="button"
            onClick={() => onOpenRecordPayment(linkedBooking)}
            className="p-1.5 rounded-lg bg-amber-500 text-slate-950 cursor-pointer"
            title="Settle Balance"
          >
            <CreditCard className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </td>
  );
}
