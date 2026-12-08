import {
  BillPayment,
  calculateBill,
  r2,
} from '@directstay/shared/billing/billCalculator';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { resolveLegalInvoiceSeries } from '@directstay/shared/billing/invoiceNumbering';
import { resolveAuthoritativeBillSettings } from '../billing/billing.service';
import { AnyRec, OpHttpResult, n, normalizePayMode } from './stays.repository';

export function prepareCheckoutRevisionCalculation(args: {
  hotel: AnyRec | null;
  stateData: AnyRec;
  hotelId: string;
  stayId: string;
  payload: AnyRec;
  dbCheckin: AnyRec | null;
  dbBooking: AnyRec | null;
  prevPrimaryInv: AnyRec | null;
  settledFood: AnyRec;
  hotelRooms: AnyRec[];
  hotelPos: AnyRec[];
  hotelWater: AnyRec[];
  hotelLaundry: AnyRec[];
  finalCheckInDate: string;
  finalCheckOutDate: string;
}): {
  abortResult?: OpHttpResult;
  data?: {
    editGstMode: 'non_gst' | 'gst_extra' | 'including_gst';
    isNc: boolean;
    resolvedGstRate: number;
    roomRateIncludesGst: boolean;
    roomNumPrimary: string;
    finalRoomRate: number;
    hasExtraBedVal: boolean;
    extraBedCountVal: number;
    extraBedRateVal: number;
    sanitizedExtraCharges: AnyRec[];
    guestName: string;
    guestMobile: string;
    guestEmail: string;
    companyName: string;
    guestGstNumber: string;
    guestAddress: string;
    idType: string;
    idNumber: string;
    numGuests: number;
    extraBedPatch: AnyRec;
    extraPersonPatch: AnyRec;
    stayBill: ReturnType<typeof buildStayBill>;
    normalizedPayments: AnyRec[];
    finalBill: ReturnType<typeof calculateBill>;
    totalPaidNow: number;
    legalCheck: ReturnType<typeof resolveLegalInvoiceSeries>;
  };
} {
  const {
    hotel,
    stateData,
    hotelId,
    stayId,
    payload,
    dbCheckin,
    dbBooking,
    prevPrimaryInv,
    settledFood,
    hotelRooms,
    hotelPos,
    hotelWater,
    hotelLaundry,
    finalCheckInDate,
    finalCheckOutDate,
  } = args;

          const baseSettings = resolveAuthoritativeBillSettings(hotel, stateData, hotelId);
          const prevGstRate = n(prevPrimaryInv?.gstRate ?? dbCheckin?.gstRate ?? dbBooking?.gstRate);
          const gstModeRaw = String(payload.gstMode || '').trim();
          const editGstMode: 'non_gst' | 'gst_extra' | 'including_gst' =
            gstModeRaw === 'non_gst' || gstModeRaw === 'gst_extra' || gstModeRaw === 'including_gst'
              ? (gstModeRaw as any)
              : dbCheckin?.isWithoutGst === true || prevPrimaryInv?.isWithoutGst === true
              ? 'non_gst'
              : dbCheckin?.roomRateIncludesGst || prevPrimaryInv?.roomRateIncludesGst
              ? 'including_gst'
              : 'gst_extra';

          const isNc = Boolean(payload.isNc ?? dbCheckin?.isNc ?? dbBooking?.isNc);
          const resolvedGstRate =
            isNc || editGstMode === 'non_gst'
              ? 0
              : payload.gstRate !== undefined && Number.isFinite(Number(payload.gstRate))
              ? Math.max(0, r2(payload.gstRate))
              : prevGstRate > 0
              ? prevGstRate
              : baseSettings.roomGstRate;
          const gstEnabled = !isNc && editGstMode !== 'non_gst' && resolvedGstRate > 0;
          const roomRateIncludesGst = gstEnabled && editGstMode === 'including_gst';
          const effectiveFoodRate =
            isNc || editGstMode === 'non_gst'
              ? 0
              : payload.foodGstRate !== undefined && Number.isFinite(Number(payload.foodGstRate))
              ? Math.max(0, r2(payload.foodGstRate))
              : baseSettings.foodGstRate > 0
              ? baseSettings.foodGstRate
              : resolvedGstRate;

          const effectiveSettings = {
            ...baseSettings,
            roomGstRate: gstEnabled ? resolvedGstRate : 0,
            foodGstRate: effectiveFoodRate,
            roomRateIncludesGst,
          };

          const roomNumPrimary = String(dbCheckin?.roomNumber || dbBooking?.roomNumber || '101');
          const roomFallbackRate = n(
            hotelRooms.find((r) => String(r.number) === roomNumPrimary)?.rate || dbCheckin?.roomRate || 2000
          );
          const finalRoomRate = isNc
            ? 0
            : payload.roomRate !== undefined && Number.isFinite(Number(payload.roomRate))
            ? Math.max(0, r2(payload.roomRate))
            : n(dbCheckin?.roomRate) > 0
            ? n(dbCheckin?.roomRate)
            : roomFallbackRate;

          const rawExtraCharges: AnyRec[] = Array.isArray(payload.extraCharges)
            ? payload.extraCharges
            : Array.isArray(dbCheckin?.extraCharges)
            ? dbCheckin!.extraCharges
            : [];
          const sanitizedExtraCharges = rawExtraCharges
            .filter((ec) => ec && n(ec.amount) > 0)
            .map((ec, idx) => ({
              ...ec,
              id: String(ec.id || `EC-REV-${Date.now()}-${idx}`),
              amount: Math.max(0, r2(ec.amount)),
              description: String(ec.description || ec.category || 'Extra Charge').trim(),
            }));

          const guestName = String(payload.guestName ?? dbCheckin?.guestName ?? dbBooking?.guestName ?? 'Guest').trim() || 'Guest';
          const guestMobile = String(payload.mobile ?? dbCheckin?.mobile ?? dbBooking?.mobile ?? '').trim();
          const guestEmail = String(payload.emailAddress ?? dbCheckin?.emailAddress ?? dbBooking?.email ?? '').trim();
          const companyName = String(payload.companyName ?? dbCheckin?.companyName ?? prevPrimaryInv?.companyName ?? '').trim();
          const guestGstNumber = String(payload.gstNumber ?? dbCheckin?.gstNumber ?? prevPrimaryInv?.guestGstNumber ?? '').trim();
          const guestAddress = String(payload.address ?? dbCheckin?.address ?? dbBooking?.address ?? prevPrimaryInv?.billingAddress ?? '').trim();
          const idType = String(payload.idType ?? dbCheckin?.idType ?? 'Aadhaar').trim();
          const idNumber = String(payload.idNumber ?? dbCheckin?.idNumber ?? dbBooking?.aadhaarNumber ?? '').trim();
          const numGuests = Math.max(1, Math.floor(n(payload.numberOfGuests ?? dbCheckin?.numberOfGuests ?? dbCheckin?.adults ?? dbBooking?.adults ?? 1) || 1));

          const hasExtraBedVal =
            payload.hasExtraBed !== undefined
              ? Boolean(payload.hasExtraBed)
              : Boolean(dbCheckin?.hasExtraBed ?? dbBooking?.hasExtraBed);
          const extraBedCountVal = hasExtraBedVal
            ? Math.max(1, Math.floor(n(payload.extraBedCount ?? dbCheckin?.extraBedCount ?? dbBooking?.extraBedCount ?? 1) || 1))
            : 0;
          const extraBedRateVal =
            payload.extraBedRate !== undefined
              ? Math.max(0, r2(payload.extraBedRate))
              : Math.max(0, r2(dbCheckin?.extraBedRate ?? dbBooking?.extraBedRate ?? 0));
          const extraBedNightsVal =
            payload.extraBedNights !== undefined
              ? Math.max(0, Math.floor(n(payload.extraBedNights)))
              : dbCheckin?.extraBedNights ?? dbBooking?.extraBedNights;

          const hasExtraPersonVal =
            payload.hasExtraPerson !== undefined
              ? Boolean(payload.hasExtraPerson)
              : Boolean(dbCheckin?.hasExtraPerson ?? dbBooking?.hasExtraPerson);
          const extraPersonCountVal = hasExtraPersonVal
            ? Math.max(1, Math.floor(n(payload.extraPersonCount ?? dbCheckin?.extraPersonCount ?? dbBooking?.extraPersonCount ?? 1) || 1))
            : 0;
          const extraPersonRateVal =
            payload.extraPersonRate !== undefined
              ? Math.max(0, r2(payload.extraPersonRate))
              : Math.max(0, r2(dbCheckin?.extraPersonRate ?? dbBooking?.extraPersonRate ?? 0));
          const extraPersonNightsVal =
            payload.extraPersonNights !== undefined
              ? Math.max(0, Math.floor(n(payload.extraPersonNights)))
              : dbCheckin?.extraPersonNights ?? dbBooking?.extraPersonNights;

          const extraBedPatch =
            payload.hasExtraBed !== undefined || payload.extraBedCount !== undefined || payload.extraBedRate !== undefined
              ? {
                  hasExtraBed: hasExtraBedVal,
                  extraBedCount: extraBedCountVal,
                  extraBedRate: extraBedRateVal,
                  ...(extraBedNightsVal !== undefined ? { extraBedNights: extraBedNightsVal } : {}),
                }
              : {};
          const extraPersonPatch =
            payload.hasExtraPerson !== undefined || payload.extraPersonCount !== undefined || payload.extraPersonRate !== undefined
              ? {
                  hasExtraPerson: hasExtraPersonVal,
                  extraPersonCount: extraPersonCountVal,
                  extraPersonRate: extraPersonRateVal,
                  ...(extraPersonNightsVal !== undefined ? { extraPersonNights: extraPersonNightsVal } : {}),
                }
              : {};

          const updatedBookedRooms = (rawList: any) =>
            Array.isArray(rawList) && rawList.length > 0 && payload.roomRate !== undefined && Number.isFinite(Number(payload.roomRate))
              ? rawList.map((br: AnyRec, idx: number) =>
                  rawList.length === 1 || String(br?.roomNumber || '') === roomNumPrimary || idx === 0
                    ? { ...br, rate: finalRoomRate, roomRate: finalRoomRate }
                    : br
                )
              : rawList;

          const tempCheckin = dbCheckin
            ? {
                ...dbCheckin,
                guestName,
                mobile: guestMobile,
                companyName,
                gstNumber: guestGstNumber,
                checkInDate: finalCheckInDate,
                checkOutDate: finalCheckOutDate,
                roomRate: finalRoomRate,
                ...(Array.isArray(dbCheckin.bookedRooms) ? { bookedRooms: updatedBookedRooms(dbCheckin.bookedRooms) } : {}),
                roomRateIncludesGst,
                isWithoutGst: editGstMode === 'non_gst',
                gstRate: resolvedGstRate,
                extraCharges: sanitizedExtraCharges,
                ...extraBedPatch,
                ...extraPersonPatch,
                payments: [],
                advanceAmount: 0,
                cashAmountPaid: 0,
                onlineAmountPaid: 0,
              }
            : null;
          const tempBooking = dbBooking
            ? {
                ...dbBooking,
                guestName,
                mobile: guestMobile,
                companyName,
                gstNumber: guestGstNumber,
                checkInDate: finalCheckInDate,
                checkOutDate: finalCheckOutDate,
                roomRate: finalRoomRate,
                ...(Array.isArray(dbBooking.bookedRooms) ? { bookedRooms: updatedBookedRooms(dbBooking.bookedRooms) } : {}),
                roomRateIncludesGst,
                isWithoutGst: editGstMode === 'non_gst',
                gstRate: resolvedGstRate,
                ...extraBedPatch,
                ...extraPersonPatch,
                payments: [],
                advanceAmount: 0,
              }
            : null;

          const discountVal =
            payload.discount !== undefined
              ? Math.max(0, r2(payload.discount))
              : Math.max(0, r2(prevPrimaryInv?.discount ?? dbCheckin?.discount ?? dbBooking?.discount ?? 0));

          const stayBill = buildStayBill({
            booking: tempBooking as any,
            checkin: tempCheckin as any,
            posOrders: hotelPos as any,
            waterBottles: hotelWater as any,
            laundryOrders: hotelLaundry as any,
            rooms: hotelRooms as any,
            settings: effectiveSettings,
            gstEnabledOverride: gstEnabled,
            discountOverride: discountVal,
            excludeFoodOrderNumbers: settledFood.hasSettledFoodInvoice ? settledFood.billedPosOrderNumbers : undefined,
            excludePaymentIds: settledFood.settledFoodPaymentIds,
            excludeFoodSettlementPayments: settledFood.hasSettledFoodInvoice,
          });

          if (!isNc && stayBill.folio.charges.length === 0) {
            return {
              abortResult: {
                status: 400,
                body: { success: false, error: 'Cannot issue a revised invoice with zero charges.' },
              },
            };
          }

          const rawPaymentRows: AnyRec[] = Array.isArray(payload.payments)
            ? payload.payments
            : Array.isArray(dbCheckin?.payments)
            ? dbCheckin!.payments
            : [];
          const normalizedPayments = rawPaymentRows
            .filter((p) => p && Math.abs(n(p.amount)) > 0.005)
            .map((p, idx) => {
              const amt = r2(p.amount);
              return {
                id: String(p.id || `PAY-REV-${stayId}-${Date.now()}-${idx + 1}`),
                amount: amt,
                paymentMethod: normalizePayMode(p.method || p.paymentMethod),
                paymentType:
                  amt < 0
                    ? 'Refund'
                    : p.paymentType === 'Advance Deposit'
                    ? 'Advance Deposit'
                    : p.paymentType === 'Room Service'
                    ? 'Room Service'
                    : 'Settle Balance',
                dateTime: String(p.date || p.dateTime || finalCheckOutDate).slice(0, 10),
                date: String(p.date || p.dateTime || finalCheckOutDate).slice(0, 10),
                referenceId: p.referenceId || p.referenceNo || p.reference || (p.notes ? String(p.notes) : undefined),
                referenceNo: p.referenceNo || p.reference || undefined,
                notes:
                  String(p.notes || p.note || '').trim() ||
                  (amt < 0
                    ? `Guest Refund (${normalizePayMode(p.method || p.paymentMethod)})`
                    : p.paymentType === 'Advance Deposit'
                    ? `Advance Payment (${normalizePayMode(p.method || p.paymentMethod)})`
                    : `Checkout Settlement (${normalizePayMode(p.method || p.paymentMethod)})`),
              };
            });

          const billPayments: BillPayment[] = normalizedPayments.map((p) => ({
            id: p.id,
            amount: p.amount,
            method: p.paymentMethod,
            date: p.date,
            reference: p.referenceNo,
            note: p.notes,
          }));

          const finalBill = calculateBill({
            charges: stayBill.folio.charges,
            payments: billPayments,
            discount: discountVal,
            gstEnabled,
            settings: effectiveSettings,
          });

          const totalPaidNow = finalBill.receipts;
          if (payload.rejectOverpayment !== false && totalPaidNow > finalBill.grandTotal + 0.5) {
            return {
              abortResult: {
                status: 400,
                body: {
                  success: false,
                  error: `Total paid amount (₹${totalPaidNow.toLocaleString('en-IN')}) cannot exceed Final Payable Bill (₹${finalBill.grandTotal.toLocaleString('en-IN')}).`,
                },
              },
            };
          }

          const legalCheck = resolveLegalInvoiceSeries({
            gstEnabled: finalBill.isGstInvoice,
            isWithoutGst: !finalBill.isGstInvoice,
            taxableAmount: finalBill.taxableAmount,
            totalTax: finalBill.totalTax,
            hotelGstNumber: hotel?.gstNumber,
            hotelIsGstEnabled: hotel?.isGstEnabled !== false && effectiveSettings.roomGstRate > 0,
            exemptionReason: payload.exemptionReason,
            isExemptTransaction: finalBill.subtotal <= 0 || isNc,
          });
          if (legalCheck.complianceError && finalBill.subtotal > 0 && !isNc) {
            return {
              abortResult: { status: 400, body: { success: false, error: legalCheck.complianceError } },
            };
          }

  return {
    data: {
      editGstMode,
      isNc,
      resolvedGstRate,
      roomRateIncludesGst,
      roomNumPrimary,
      finalRoomRate,
      hasExtraBedVal,
      extraBedCountVal,
      extraBedRateVal,
      sanitizedExtraCharges,
      guestName,
      guestMobile,
      guestEmail,
      companyName,
      guestGstNumber,
      guestAddress,
      idType,
      idNumber,
      numGuests,
      extraBedPatch,
      extraPersonPatch,
      stayBill,
      normalizedPayments,
      finalBill,
      totalPaidNow,
      legalCheck,
    },
  };
}
