import { Invoice, GuestCheckIn, Booking, Room, HotelSettings } from '@directstay/shared/types/pms';
import { invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { buildMergedCombinedInvoice, buildStayBill, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';

export function resolveSplitInvoicePrintTargets(params: {
  targetInv: Invoice;
  invoices: Invoice[];
  matchedCheckin: GuestCheckIn | null;
  matchedBooking: Booking | null;
  rooms: Room[];
  posOrders?: any[];
  hotelSettings?: HotelSettings;
}) {
  const { targetInv, invoices, matchedCheckin, matchedBooking, rooms, posOrders, hotelSettings } = params;
  const isFoodOnlyInv = (other: Invoice) =>
    String((other as any).invoiceScope || '').toLowerCase() === 'food_only' ||
    String(other.invoiceNumber || '').toUpperCase().endsWith('-F') ||
    (isSeparateFoodOnlyInvoiceRecord(other as any) && Number(other.roomCharges || 0) <= 0);

  const sameStayActive = invoices.filter(
    (other) =>
      !other.isSuperseded &&
      !(other as any).isCreditNote &&
      (other.bookingId === targetInv.bookingId ||
        (targetInv.checkInId && other.checkInId === targetInv.checkInId))
  );
  const companionFoodInv = sameStayActive.find(isFoodOnlyInv) || targetInv;
  const matchedRoomInv =
    sameStayActive.find(
      (other) =>
        !isFoodOnlyInv(other) &&
        (String((other as any).invoiceScope || '').toLowerCase() === 'room_only' ||
          Number(other.roomCharges || 0) > 0 ||
          Number(other.subtotal || 0) > 0)
    ) || null;
  const companionRoomInv = matchedRoomInv || targetInv;

  const printCombinedHtml = () => {
    const hasDistinctFood = sameStayActive.find(isFoodOnlyInv) || null;
    if (hasDistinctFood && (matchedRoomInv || matchedBooking || matchedCheckin) && (!matchedRoomInv || matchedRoomInv.id !== hasDistinctFood.id)) {
      const billSettings = normalizeBillSettings(undefined, hotelSettings);
      const roomNoGst = Boolean(
        (matchedCheckin as any)?.isWithoutGst === true ||
          ((matchedCheckin as any)?.gstRate !== undefined && Number((matchedCheckin as any).gstRate) <= 0) ||
          (matchedCheckin as any)?.gstInvoice === false ||
          (matchedBooking as any)?.isWithoutGst === true ||
          (matchedBooking as any)?.gstInvoice === false
      );
      const liveFolio = matchedRoomInv
        ? null
        : buildStayBill({
            booking: matchedBooking as any,
            checkin: matchedCheckin as any,
            rooms,
            posOrders,
            settings: billSettings,
            gstEnabledOverride: roomNoGst ? false : undefined,
          }).folio;
      const merged = buildMergedCombinedInvoice({
        roomInv: matchedRoomInv,
        foodInv: hasDistinctFood,
        folio: liveFolio,
        settings: { ...billSettings, roomRateIncludesGst: false },
        booking: matchedBooking as any,
        checkin: matchedCheckin as any,
        hotelId: (hotelSettings as any)?.id || targetInv.hotelId,
      });
      return invoiceRecordToPrintHtml(merged.invoice as any, hotelSettings, matchedCheckin, matchedBooking, 'all', posOrders);
    }
    return invoiceRecordToPrintHtml(targetInv, hotelSettings, matchedCheckin, matchedBooking, 'all', posOrders);
  };

  return { companionRoomInv, companionFoodInv, printCombinedHtml };
}
