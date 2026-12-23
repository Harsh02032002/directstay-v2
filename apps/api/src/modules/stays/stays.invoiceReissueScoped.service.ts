import {
  BillCharge,
  BillPayment,
  r2,
} from '@directstay/shared/billing/billCalculator';
import {
  buildStayBill,
  buildInvoiceRecord,
  isActiveInvoice,
  reconcileScopedStayInvoice,
  InvoiceScopeType,
  ROOM_ONLY_CHARGE_KINDS,
  complementInvoiceScope,
  invoicePartBilledWithGst,
  resolveInvoiceScope,
  scopesOverlap,
} from '@directstay/shared/billing/stayBilling';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import {
  InvoiceNumberingSettings,
  resolveLegalInvoiceSeries,
} from '@directstay/shared/billing/invoiceNumbering';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import { stayRefundRoom } from '@directstay/shared/billing/stayRefundGuard';
import { mergeRetainedPaymentsOnUndoCheckout } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { stampEntityVersion } from '../../db/statePersistence';
import { resolveAuthoritativeBillSettings } from '../billing/billing.service';
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from '../payments/payments.service';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  diffChangedHotelItems,
} from './stays.repository';

export async function runScopedInvoiceReissue(args: {
  deps: StayOperationDeps;
  hotelId: string;
  targetStayId: string;
  caller: ServerCallerCtx;
  payload: AnyRec;
  stateData: AnyRec;
  ctx: { revision: number; nowIso: string };
  hotel: AnyRec | null;
  bookingsList: AnyRec[];
  checkinsList: AnyRec[];
  invoicesList: AnyRec[];
  vouchersList: AnyRec[];
  hotelInvoices: AnyRec[];
  hotelRooms: AnyRec[];
  hotelPos: AnyRec[];
  hotelWater: AnyRec[];
  hotelLaundry: AnyRec[];
  baseSettings: ReturnType<typeof resolveAuthoritativeBillSettings>;
  numberingSettings: InvoiceNumberingSettings;
  todayIst: string;
  markSupersededInRegistry: (oldInvs: AnyRec[], replacedBy: AnyRec) => Promise<void>;
}): Promise<{ nextState?: AnyRec; result: OpHttpResult; abortPersist?: boolean }> {
  const {
    deps,
    hotelId,
    targetStayId,
    caller,
    payload,
    stateData,
    ctx,
    hotel,
    bookingsList,
    checkinsList,
    invoicesList,
    vouchersList,
    hotelInvoices,
    hotelRooms,
    hotelPos,
    hotelWater,
    hotelLaundry,
    baseSettings,
    numberingSettings,
    todayIst,
    markSupersededInRegistry,
  } = args;

            const scope = String(payload.scope || 'Booking + Other Services') as InvoiceScopeType;
            const withGst = Boolean(payload.targetWithGst);
            const confirmedRefundAmount = Math.max(0, r2(payload.confirmedRefundAmount || 0));

            const dbBooking =
              bookingsList.find(
                (b) =>
                  b &&
                  (b.hotelId || 'hotel-1') === hotelId &&
                  (b.id === targetStayId || b.bookingNo === targetStayId)
              ) || null;
            const dbCheckin =
              checkinsList.find(
                (c) =>
                  c &&
                  (c.hotelId || 'hotel-1') === hotelId &&
                  (c.id === targetStayId || c.bookingId === (dbBooking?.id || targetStayId))
              ) || null;

            if (!dbBooking && !dbCheckin) {
              return {
                abortPersist: true,
                result: { status: 404, body: { success: false, error: 'Target stay booking not found.' } },
              };
            }

            const stayBill = buildStayBill({
              booking: dbBooking as any,
              checkin: dbCheckin as any,
              posOrders: hotelPos as any,
              laundryOrders: hotelLaundry as any,
              waterBottles: hotelWater as any,
              rooms: hotelRooms as any,
              settings: baseSettings,
              gstEnabledOverride: withGst,
            });

            // Separate food bills list the food item-wise (scaled to the folio food total).
            const expandFoodLinesForSeparateBill = (baseFolio: typeof stayBill.folio): typeof stayBill.folio => {
              const folioFoodCharges = baseFolio.charges.filter((c) => c.kind === 'food');
              if (folioFoodCharges.length === 0) return baseFolio;
              const detailedFood = extractDetailedFoodLinesForStay({
                checkinRecord: dbCheckin as any,
                bookingRecord: dbBooking as any,
                posOrders: hotelPos as any,
              });
              if (detailedFood.length === 0) return baseFolio;
              const folioFoodTotal = r2(folioFoodCharges.reduce((s, c) => s + r2(c.amount), 0));
              const detTotal = r2(detailedFood.reduce((s, d) => s + r2(d.amount), 0));
              const shouldScale = folioFoodTotal > 0 && detTotal > 0 && Math.abs(detTotal - folioFoodTotal) > 0.05;
              let running = 0;
              const fallbackRoom =
                baseFolio.roomNumbers[0] || String(dbBooking?.roomNumber || dbCheckin?.roomNumber || '');
              const expandedFoodCharges: BillCharge[] = detailedFood.map((it, idx) => {
                let amt = r2(it.amount);
                if (shouldScale) {
                  amt =
                    idx === detailedFood.length - 1
                      ? Math.max(0, r2(folioFoodTotal - running))
                      : r2((amt / detTotal) * folioFoodTotal);
                }
                running = r2(running + amt);
                return {
                  id: `sep-food-${idx}-${it.orderNo}`,
                  kind: 'food' as const,
                  description: it.description,
                  amount: amt,
                  date: it.dateLabel || it.dateIso || todayIst,
                  roomNumber: fallbackRoom,
                  itemName: it.itemName,
                  quantity: it.qty,
                  rate: it.rate,
                  orderNo: it.orderNo,
                  ...(it.itemGstRate !== undefined && it.itemGstRate <= 0 ? { zeroRatedItem: true } : {}),
                };
              });
              return {
                ...baseFolio,
                charges: [...baseFolio.charges.filter((c) => c.kind !== 'food'), ...expandedFoodCharges],
              };
            };

            let folioForReconcile = stayBill.folio;
            if (scope === 'Only Other Services') {
              folioForReconcile = expandFoodLinesForSeparateBill(stayBill.folio);
            }

            if (Array.isArray(payload.payments) && payload.payments.length > 0) {
              const explicitScopedPays: BillPayment[] = payload.payments
                .filter((p: AnyRec) => p && Number.isFinite(Number(p.amount)) && r2(p.amount) !== 0)
                .map((p: AnyRec, idx: number) => ({
                  id: String(p.id || `PAY-SCP-${Date.now()}-${idx}`),
                  amount: r2(p.amount),
                  method: String(p.method || p.paymentMethod || 'UPI'),
                  date: String(p.date || todayIst).slice(0, 10),
                  reference: p.reference || p.referenceNo || p.transactionId,
                  note:
                    p.note ||
                    p.notes ||
                    (scope === 'Only Other Services' ? 'Separate Food Bill Settlement' : 'Scoped Invoice Settlement'),
                }));
              if (explicitScopedPays.length > 0) {
                folioForReconcile = {
                  ...folioForReconcile,
                  payments: explicitScopedPays,
                };
              }
            }

            const stayKeySet = new Set(
              [dbBooking?.id, dbBooking?.bookingNo, dbCheckin?.id, dbCheckin?.bookingId, targetStayId]
                .filter(Boolean)
                .map(String)
            );
            const existingForStay = hotelInvoices.filter(
              (inv) =>
                inv &&
                !String(inv.id || '').startsWith('FOLIO-') &&
                (stayKeySet.has(String(inv.bookingId || '')) ||
                  stayKeySet.has(String(inv.checkInId || '')) ||
                  stayKeySet.has(String(inv.bookingNo || '')))
            );

            // stayBill.settings carries the stay's own "room rate includes GST" choice;
            // the hotel default would add room GST on top of an inclusive tariff.
            const reconcileWithRefund = (refund: number) =>
              reconcileScopedStayInvoice({
                folio: folioForReconcile,
                scope,
                withGst,
                settings: stayBill.settings,
                existingInvoicesForStay: existingForStay,
                confirmedRefundAmount: refund,
                forceNoGstOverride: true,
              });
            let reconciled = reconcileWithRefund(confirmedRefundAmount);

            if (
              reconciled.scopedCharges.length === 0 ||
              (!(dbBooking?.isNc || dbCheckin?.isNc) && reconciled.bill.subtotal <= 0)
            ) {
              return {
                abortPersist: true,
                result: {
                  status: 400,
                  body: {
                    success: false,
                    error: `Cannot generate "${scope}" invoice: no chargeable items exist in that scope.`,
                  },
                },
              };
            }

            // Hard stay-level cap: never refund more than the guest paid for this stay, minus refunds already
            // made, minus what the whole stay still costs. A full bill knows that total; a part bill uses the
            // least the stay can cost (its No-GST total). Uses only server-stored payments, so a scoped bill that
            // sees just part of the stay cannot invent an excess.
            if (confirmedRefundAmount > 0 && reconciled.bill.refundDue > 0) {
              const stayNoGst = buildStayBill({
                booking: dbBooking as any,
                checkin: dbCheckin as any,
                posOrders: hotelPos as any,
                laundryOrders: hotelLaundry as any,
                waterBottles: hotelWater as any,
                rooms: hotelRooms as any,
                settings: baseSettings,
                gstEnabledOverride: false,
              });
              const room = stayRefundRoom({
                stayKeys: Array.from(stayKeySet),
                stayInvoiceNumbers: existingForStay.map((i) => i.invoiceNumber),
                payments: mergeRetainedPaymentsOnUndoCheckout({
                  guestPayments: dbCheckin?.payments,
                  bookingPayments: dbBooking?.payments,
                }),
                vouchers: vouchersList,
                stayGrandTotal:
                  scope === 'Booking + Other Services' && reconciled.retainedActiveInvoices.length === 0
                    ? reconciled.bill.grandTotal
                    : Math.min(stayNoGst.bill.grandTotal, stayBill.bill.grandTotal),
              });
              // Re-run with the capped refund so the bill, the booking and the voucher agree.
              if (room.maxRefund < reconciled.bill.refundDue - 0.005) {
                reconciled = reconcileWithRefund(room.maxRefund);
              }
            }
            const finalBill = reconciled.bill;
            const refundCapForStay = confirmedRefundAmount > 0 ? r2(finalBill.refundDue) : 0;
            const issueRefund = refundCapForStay > 0;
            const hasFoodInScoped = r2(finalBill.legacy.foodCharges) > 0;
            const nonFoodScopedCharges = reconciled.scopedCharges.filter(
              (c) => !ROOM_ONLY_CHARGE_KINDS.includes(c.kind) && c.kind !== 'food'
            );
            const isPureFoodSeparate =
              scope === 'Only Other Services' && hasFoodInScoped && nonFoodScopedCharges.length === 0;
            const isFoodSplitInvoice = scope === 'Only Other Services' && hasFoodInScoped;
            const hasRetainedSplit = reconciled.retainedActiveInvoices.length > 0;
            const isSeparate = hasRetainedSplit || scope === 'Only Other Services';

            const legalCheck = resolveLegalInvoiceSeries({
              gstEnabled: finalBill.isGstInvoice,
              isWithoutGst: !finalBill.isGstInvoice,
              taxableAmount: finalBill.taxableAmount,
              totalTax: finalBill.totalTax,
              hotelGstNumber: hotel?.gstNumber,
              hotelIsGstEnabled: hotel?.isGstEnabled !== false && baseSettings.roomGstRate > 0,
              exemptionReason: payload.exemptionReason,
              isExemptTransaction: finalBill.subtotal <= 0 || Boolean(dbBooking?.isNc || dbCheckin?.isNc),
            });
            if (legalCheck.complianceError && finalBill.subtotal > 0) {
              return {
                abortPersist: true,
                result: { status: 400, body: { success: false, error: legalCheck.complianceError } },
              };
            }

            const newInvId = `INV-SCP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
            const alloc = await deps.allocateInvoiceNumber(deps.db, {
              hotelId,
              series: legalCheck.series,
              settings: numberingSettings,
              existingInvoices: hotelInvoices as any,
              invoiceId: newInvId,
              bookingId: dbBooking?.id || dbCheckin?.id || null,
              suffix: isPureFoodSeparate ? '-F' : undefined,
              exemptionReason: payload.exemptionReason,
              allocatedBy: caller.username || caller.role || 'Admin',
              date: new Date(),
            });

            const existingPrimary =
              existingForStay.find((i) => !i.isSeparateInvoice && isActiveInvoice(i)) || null;
            const safeRooms =
              stayBill.folio.roomNumbers.length > 0
                ? stayBill.folio.roomNumbers
                : Array.isArray(dbBooking?.roomNumbers) && dbBooking!.roomNumbers.length > 0
                ? dbBooking!.roomNumbers
                : [String(dbCheckin?.roomNumber || dbBooking?.roomNumber || '101')];
            const firstPayMethod = String(
              finalBill.paymentItems?.[0]?.method ||
                dbBooking?.payments?.[0]?.paymentMethod ||
                dbCheckin?.paymentMethod ||
                'UPI'
            );

            const builtScopedInv = buildInvoiceRecord({
              id: newInvId,
              invoiceNumber: alloc.invoiceNumber,
              hotelId,
              bookingId: dbBooking?.id || dbCheckin?.id || targetStayId,
              checkInId: dbCheckin?.id,
              guestName: String(dbBooking?.customerName || dbBooking?.guestName || dbCheckin?.guestName || 'Guest'),
              guestMobile: String(dbBooking?.mobile || dbCheckin?.mobile || ''),
              guestAddress: String(dbBooking?.address || dbCheckin?.address || ''),
              companyName: String(dbBooking?.companyName || dbCheckin?.companyName || ''),
              guestGstNumber: String(dbBooking?.companyGst || dbBooking?.gstNumber || dbCheckin?.gstNumber || ''),
              roomNumbers: safeRooms,
              checkInDate: String(dbBooking?.checkInDate || dbCheckin?.checkInDate || todayIst).slice(0, 10),
              checkOutDate: String(dbBooking?.checkOutDate || dbCheckin?.checkOutDate || todayIst).slice(0, 10),
              nights: stayBill.folio.nights,
              bill: finalBill,
              paymentMethod: firstPayMethod,
              isSeparateInvoice: isSeparate,
              parentInvoiceId: existingPrimary?.id,
              invoiceScope: isPureFoodSeparate ? 'Only Other Services' : scope,
              dateCreated: todayIst,
              invoiceStatus: 'Finalized',
              extra: {
                bookingNo: dbBooking?.bookingNo,
                isFinalInvoice: true,
                financialYear: alloc.financialYear,
                invoiceSeries: alloc.series,
                ...(isFoodSplitInvoice ? { isFoodRoomSplitSettled: true } : {}),
                ...(isPureFoodSeparate ? { invoiceScope: 'food_only', rawInvoiceScope: 'food_only' } : { rawInvoiceScope: scope }),
              },
            });
            let newInvoice: AnyRec = stampEntityVersion(builtScopedInv, null, ctx.nowIso, caller.username || 'Admin');

            // A room-only or services-only re-issue that replaces a combined bill
            // must not leave the other part of the stay without a bill (e.g. a
            // separate food bill made from the checkout bill used to drop the room
            // charges). Issue that part as well, in the same tax mode the replaced
            // bill used for it, with the receipts the new bill did not take.
            const complementScope = complementInvoiceScope(scope);
            const replacedCombined = complementScope
              ? hotelInvoices.find(
                  (i) =>
                    reconciled.supersededInvoiceIds.includes(String(i.id)) &&
                    scopesOverlap(complementScope, resolveInvoiceScope(i))
                ) || null
              : null;
            const complementStillBilled = complementScope
              ? reconciled.retainedActiveInvoices.some((i) => scopesOverlap(complementScope, resolveInvoiceScope(i)))
              : true;
            let companionInvoice: AnyRec | null = null;
            if (complementScope && replacedCombined && !complementStillBilled) {
              const compWithGst = invoicePartBilledWithGst(replacedCombined, complementScope);
              const compFolio =
                complementScope === 'Only Other Services'
                  ? expandFoodLinesForSeparateBill(stayBill.folio)
                  : stayBill.folio;
              const compRec = reconcileScopedStayInvoice({
                folio: compFolio,
                scope: complementScope,
                withGst: compWithGst,
                settings: stayBill.settings,
                existingInvoicesForStay: [...reconciled.retainedActiveInvoices, newInvoice],
                confirmedRefundAmount: 0,
                forceNoGstOverride: true,
              });
              const compBill = compRec.bill;
              if (compRec.scopedCharges.length > 0 && compBill.subtotal > 0) {
                const compHasFood = r2(compBill.legacy.foodCharges) > 0;
                const compIsPureFood =
                  complementScope === 'Only Other Services' &&
                  compHasFood &&
                  compRec.scopedCharges.every((c) => c.kind === 'food');
                const compLegal = resolveLegalInvoiceSeries({
                  gstEnabled: compBill.isGstInvoice,
                  isWithoutGst: !compBill.isGstInvoice,
                  taxableAmount: compBill.taxableAmount,
                  totalTax: compBill.totalTax,
                  hotelGstNumber: hotel?.gstNumber,
                  hotelIsGstEnabled: hotel?.isGstEnabled !== false && baseSettings.roomGstRate > 0,
                  exemptionReason: payload.exemptionReason,
                  isExemptTransaction: Boolean(dbBooking?.isNc || dbCheckin?.isNc),
                });
                if (compLegal.complianceError) {
                  return {
                    abortPersist: true,
                    result: {
                      status: 400,
                      body: {
                        success: false,
                        error: `Cannot issue the ${complementScope === 'Only Booking' ? 'room' : 'services'} bill that must replace ${replacedCombined.invoiceNumber}: ${compLegal.complianceError}`,
                      },
                    },
                  };
                }
                const compInvId = `INV-SCP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}-C`;
                const compAlloc = await deps.allocateInvoiceNumber(deps.db, {
                  hotelId,
                  series: compLegal.series,
                  settings: numberingSettings,
                  existingInvoices: [newInvoice, ...hotelInvoices] as any,
                  invoiceId: compInvId,
                  bookingId: dbBooking?.id || dbCheckin?.id || null,
                  suffix: compIsPureFood ? '-F' : undefined,
                  exemptionReason: payload.exemptionReason,
                  allocatedBy: caller.username || caller.role || 'Admin',
                  date: new Date(),
                });
                const compIsSeparate = complementScope === 'Only Other Services';
                const builtCompanion = buildInvoiceRecord({
                  id: compInvId,
                  invoiceNumber: compAlloc.invoiceNumber,
                  hotelId,
                  bookingId: dbBooking?.id || dbCheckin?.id || targetStayId,
                  checkInId: dbCheckin?.id,
                  guestName: String(dbBooking?.customerName || dbBooking?.guestName || dbCheckin?.guestName || 'Guest'),
                  guestMobile: String(dbBooking?.mobile || dbCheckin?.mobile || ''),
                  guestAddress: String(dbBooking?.address || dbCheckin?.address || ''),
                  companyName: String(dbBooking?.companyName || dbCheckin?.companyName || ''),
                  guestGstNumber: String(dbBooking?.companyGst || dbBooking?.gstNumber || dbCheckin?.gstNumber || ''),
                  roomNumbers: safeRooms,
                  checkInDate: String(dbBooking?.checkInDate || dbCheckin?.checkInDate || todayIst).slice(0, 10),
                  checkOutDate: String(dbBooking?.checkOutDate || dbCheckin?.checkOutDate || todayIst).slice(0, 10),
                  nights: stayBill.folio.nights,
                  bill: compBill,
                  paymentMethod: String(compBill.paymentItems?.[0]?.method || firstPayMethod),
                  isSeparateInvoice: compIsSeparate,
                  parentInvoiceId: compIsSeparate ? newInvoice.id : undefined,
                  invoiceScope: compIsPureFood ? 'Only Other Services' : complementScope,
                  dateCreated: todayIst,
                  invoiceStatus: 'Finalized',
                  extra: {
                    bookingNo: dbBooking?.bookingNo,
                    isFinalInvoice: true,
                    financialYear: compAlloc.financialYear,
                    invoiceSeries: compAlloc.series,
                    replacesPartOfInvoiceNumber: replacedCombined.invoiceNumber,
                    ...(compIsPureFood ? { invoiceScope: 'food_only', rawInvoiceScope: 'food_only' } : { rawInvoiceScope: complementScope }),
                  },
                });
                companionInvoice = stampEntityVersion(builtCompanion, null, ctx.nowIso, caller.username || 'Admin');
                // The room bill is the primary bill; a separate food bill points to it.
                if (!compIsSeparate && newInvoice.isSeparateInvoice) {
                  newInvoice = { ...newInvoice, parentInvoiceId: companionInvoice.id };
                }
              }
            }

            const supersededSet = new Set(reconciled.supersededInvoiceIds);
            const retainedSet = new Set(reconciled.retainedActiveInvoices.map((i) => String(i.id)));
            const oldSuperseded = hotelInvoices.filter((i) => supersededSet.has(String(i.id)));
            await markSupersededInRegistry(oldSuperseded, newInvoice);

            const updatedInvoices = [
              newInvoice as any,
              ...(companionInvoice ? [companionInvoice as any] : []),
              ...invoicesList.map((inv) =>
                supersededSet.has(String(inv?.id))
                  ? {
                      ...inv,
                      invoiceStatus: 'Superseded',
                      isSuperseded: true,
                      supersededByInvoiceId: newInvId,
                      supersededByInvoiceNumber: alloc.invoiceNumber,
                      supersededAt: ctx.nowIso,
                    }
                  : isFoodSplitInvoice && retainedSet.has(String(inv?.id))
                  ? { ...inv, isFoodRoomSplitSettled: true }
                  : inv
              ),
            ];
            stateData.invoices = deduplicateInvoicesByBooking(updatedInvoices);

            if (Array.isArray(payload.payments) && payload.payments.length > 0 && finalBill.paymentItems.length > 0) {
              await upsertPaymentLedgerEntries(
                deps.db,
                buildLedgerDocsFromStayPayments({
                  hotelId,
                  stayKey: String(dbBooking?.id || dbCheckin?.id || targetStayId),
                  bookingId: dbBooking?.id,
                  checkinId: dbCheckin?.id,
                  invoiceId: newInvoice.id,
                  invoiceNumber: newInvoice.invoiceNumber,
                  defaultEntryType: isPureFoodSeparate ? 'settlement' : 'invoice_payment',
                  recordedBy: caller.username || caller.role || 'Admin',
                  nowIso: ctx.nowIso,
                  payments: finalBill.paymentItems.map((ap, idx) => ({
                    id: ap.id || `PAY-SCP-${newInvoice.id}-${idx}`,
                    amount: ap.amount,
                    paymentMethod: ap.method,
                    date: ap.date || todayIst,
                    referenceId: ap.reference,
                    notes: ap.note,
                  })),
                })
              );
            }

            const refundPaymentId = `REF-REC-${Date.now()}`;
            const refundPaymentIdUsed = Boolean(dbBooking && scope === 'Booking + Other Services' && supersededSet.size > 0);
            // Synchronize Booking & Checkin when replacing full-bill invoice or updating totals
            if (dbBooking && scope === 'Booking + Other Services' && supersededSet.size > 0) {
              const reconciledPays = finalBill.paymentItems.map((ap, idx) => ({
                id: ap.id || `PAY-REC-${idx}`,
                bookingId: dbBooking.id,
                amount: r2(ap.amount),
                paymentMethod: ap.method || 'UPI',
                transactionId: ap.reference || `TXN-${idx + 1}`,
                date: ap.date || todayIst,
                time: '',
                recordedBy: caller.username || 'Admin',
                notes: ap.note || 'Stay Receipt',
              }));
              if (issueRefund) {
                reconciledPays.push({
                  id: refundPaymentId,
                  bookingId: dbBooking.id,
                  amount: -r2(refundCapForStay),
                  paymentMethod: reconciledPays[0]?.paymentMethod || 'UPI',
                  transactionId: `REF-${Date.now().toString().slice(-6)}`,
                  date: todayIst,
                  time: '',
                  recordedBy: caller.username || 'Admin',
                  notes: 'Confirmed refund on tax-mode re-issue',
                });
              }
              const updBkg = stampEntityVersion(
                {
                  ...dbBooking,
                  gstInvoice: finalBill.isGstInvoice,
                  isWithoutGst: !finalBill.isGstInvoice,
                  gstRate: finalBill.headlineGstRate,
                  taxRate: finalBill.headlineGstRate,
                  taxAmount: finalBill.totalTax,
                  gstAmount: finalBill.totalTax,
                  totalPayable: finalBill.grandTotal,
                  totalAmount: finalBill.grandTotal,
                  amountPaid: finalBill.receipts,
                  dueAmount: finalBill.balance,
                  refundAmount: issueRefund ? refundCapForStay : finalBill.refundDue,
                  paymentStatus:
                    finalBill.refundDue > 0 && finalBill.balance <= 0
                      ? 'Refunded'
                      : finalBill.paymentStatus === 'Paid'
                      ? 'Fully Paid'
                      : finalBill.paymentStatus,
                  payments: reconciledPays,
                },
                dbBooking,
                ctx.nowIso,
                caller.username || 'Admin'
              );
              stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updBkg : b));
              if (dbCheckin) {
                const updCi = stampEntityVersion(
                  {
                    ...dbCheckin,
                    isWithoutGst: !finalBill.isGstInvoice,
                    gstRate: finalBill.headlineGstRate,
                    gstAmount: finalBill.totalTax,
                    totalAmount: finalBill.grandTotal,
                    pendingAmount: finalBill.balance,
                    payments: reconciledPays,
                  },
                  dbCheckin,
                  ctx.nowIso,
                  caller.username || 'Admin'
                );
                stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updCi : c));
              }
            }

            if (issueRefund) {
              const refVoucher = {
                id: `VCH-REF-${Date.now()}`,
                hotelId,
                bookingId: dbBooking?.id || dbCheckin?.id || targetStayId,
                ...(dbCheckin?.id ? { checkinId: dbCheckin.id } : {}),
                sourceId: dbBooking?.id || dbCheckin?.id || targetStayId,
                invoiceId: newInvId,
                ...(refundPaymentIdUsed ? { refundPaymentId } : {}),
                date: todayIst,
                voucherNumber: `REF-${Date.now().toString().slice(-6)}`,
                voucherType: 'Payment Voucher',
                type: 'Payment Voucher',
                status: 'Issued',
                sourceType: 'refund',
                category: 'Guest Refund',
                partyName: newInvoice.guestName,
                amount: r2(refundCapForStay),
                paymentMethod: firstPayMethod,
                paymentMode: firstPayMethod,
                narration: `Refund on invoice reissue ${alloc.invoiceNumber}`,
                preparedBy: caller.username || 'Admin',
                createdBy: caller.username || 'Admin',
                createdAt: ctx.nowIso,
              };
              stateData.vouchers = [refVoucher, ...vouchersList];
            }

            const oldNums = oldSuperseded.map((i) => i.invoiceNumber).join(', ');
            const auditEntry = {
              id: deps.generateAuditId('AUD-ISS'),
              hotelId,
              timestamp: ctx.nowIso,
              dateTime: ctx.nowIso,
              action:
                supersededSet.size > 0
                  ? 'Invoice Superseded & Re-Issued'
                  : isSeparate
                  ? 'Split-Scope Separate Invoice Generated'
                  : 'Official Invoice Generated',
              performedBy: `${caller.username || caller.role || 'Admin'} (${caller.role || 'Admin'})`,
              details: `Generated Invoice ${alloc.invoiceNumber} [${isPureFoodSeparate ? 'Separate Food Bill' : scope}, ${
                finalBill.isGstInvoice ? `With GST ${finalBill.headlineGstRate}%` : 'No GST 0%'
              }]${
                companionInvoice
                  ? ` and ${companionInvoice.invoiceNumber} [${companionInvoice.invoiceScope}, ${
                      Number(companionInvoice.taxAmount || 0) > 0 ? 'With GST' : 'No GST 0%'
                    }] for the rest of the stay`
                  : ''
              }${oldNums ? ` — Superseded ${oldNums}` : ''}.`,
            };
            stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

            return {
              result: {
                status: 200,
                body: {
                  success: true,
                  mergeMode: 'upsert',
                  stateRevision: ctx.revision,
                  invoice: newInvoice,
                  created: companionInvoice ? [newInvoice, companionInvoice] : [newInvoice],
                  ...(companionInvoice ? { companionInvoice } : {}),
                  supersededIds: Array.from(supersededSet),
                  supersededNumbers: oldNums,
                  refundIssued: issueRefund ? refundCapForStay : 0,
                  ...(confirmedRefundAmount > 0 && refundCapForStay < r2(confirmedRefundAmount) - 0.01
                    ? {
                        refundNote:
                          refundCapForStay > 0
                            ? `Refund limited to ₹${refundCapForStay}: the guest has not paid more than that over the stay's bill.`
                            : 'No refund recorded: the guest has not paid more than the stay\'s bill.',
                      }
                    : {}),
                  summary: `Generated Invoice ${alloc.invoiceNumber}${
                    companionInvoice ? ` and ${companionInvoice.invoiceNumber}` : ''
                  }${oldNums ? ` (Superseded ${oldNums})` : ''}`,
                  invoices: diffChangedHotelItems(invoicesList, stateData.invoices as AnyRec[], hotelId),
                  bookings: diffChangedHotelItems(bookingsList, stateData.bookings as AnyRec[], hotelId),
                  checkins: diffChangedHotelItems(checkinsList, stateData.checkins as AnyRec[], hotelId),
                  vouchers: diffChangedHotelItems(vouchersList, (stateData.vouchers as AnyRec[]) || [], hotelId),
                  auditLogs: [auditEntry],
                },
              },
            };
}
