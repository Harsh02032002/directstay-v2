import { r2 } from '@directstay/shared/billing/billCalculator';
import { isActiveInvoice, isProvisionalFolioInvoice, resolveInvoiceScope } from '@directstay/shared/billing/stayBilling';
import type { InvoiceRecord } from '@directstay/shared/types/hub';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';
import { syntheticBookingFromInvoice } from './invoiceRows';

export function getInvoiceRowData(inv: InvoiceRecord, model: InvoiceCenterModel) {
  const {
    findStrictBooking, configuredRoomGst, invoices,
  } = model;

  const isFolioRow = isProvisionalFolioInvoice(inv);
  // Strict match ONLY by bookingId / bookingNo — NEVER fallback to bookings[0]!
  const linkedBooking = findStrictBooking(inv.bookingId, inv.bookingNo);
  const bookingForModal = linkedBooking || syntheticBookingFromInvoice(inv);

  // For already-issued invoices (!isFolioRow), ALWAYS display saved totals consistently!
  const effectiveRoomCharges = r2(inv.roomCharges || 0);
  const effectiveServicesCharges = r2(inv.otherServicesCharges || 0);
  const hasGst = !(
    inv.isWithoutGst === true ||
    (inv.gstRate !== undefined && Number(inv.gstRate) <= 0) ||
    (inv.gstRate === undefined && Number(inv.totalTax || 0) <= 0)
  );
  const rowGstRate = hasGst
    ? Number(inv.gstRate) > 0
      ? Number(inv.gstRate)
      : configuredRoomGst
    : 0;
  const effectiveCgst = hasGst ? r2(inv.cgst || 0) : 0;
  const effectiveSgst = hasGst ? r2(inv.sgst || 0) : 0;
  const effectiveGrandTotal = r2(inv.grandTotal || 0);
  const effectiveBalanceDue = r2(inv.balanceDue || 0);
  const displayScope = resolveInvoiceScope(inv);
  const isRowCreditNote = Boolean(
    !isFolioRow &&
      (inv.isCreditNote ||
        String(inv.invoiceType || '').toLowerCase() === 'credit note' ||
        String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/'))
  );
  const isRowSuperseded = !isFolioRow && !isRowCreditNote && !isActiveInvoice(inv);
  const rawScopeLower = String(inv.rawInvoiceScope || (inv as any).invoiceScope || '').toLowerCase();
  const isRowFoodBill = Boolean(
    !isFolioRow &&
      !isRowCreditNote &&
      (rawScopeLower === 'food_only' ||
        String(inv.invoiceNumber || '').toUpperCase().endsWith('-F') ||
        (displayScope === 'Only Other Services' && Number(inv.foodCharges || 0) > 0))
  );
  const isRowRoomBill = Boolean(
    !isFolioRow &&
      !isRowCreditNote &&
      (rawScopeLower === 'room_only' ||
        (displayScope === 'Only Booking' && inv.isFoodRoomSplitSettled === true))
  );
  const sameStayActive =
    !isFolioRow && !isRowCreditNote && !isRowSuperseded
      ? invoices.filter(
          (other) =>
            !isProvisionalFolioInvoice(other) &&
            isActiveInvoice(other) &&
            ((inv.bookingId && other.bookingId === inv.bookingId) ||
              (inv.bookingNo && other.bookingNo === inv.bookingNo))
        )
      : [];
  const isFoodOnlyCandidate = (other: any) => {
    const rs = String(other.rawInvoiceScope || other.invoiceScope || '').toLowerCase();
    const ds = resolveInvoiceScope(other);
    return (
      rs === 'food_only' ||
      String(other.invoiceNumber || '').toUpperCase().endsWith('-F') ||
      (ds === 'Only Other Services' && Number(other.foodCharges || 0) > 0 && Number(other.roomCharges || 0) <= 0)
    );
  };
  const companionFoodInv = sameStayActive.find(isFoodOnlyCandidate) || null;
  const companionRoomInv =
    sameStayActive.find((other) => {
      if (isFoodOnlyCandidate(other)) return false;
      const rs = String(other.rawInvoiceScope || (other as any).invoiceScope || '').toLowerCase();
      const ds = resolveInvoiceScope(other);
      return (
        rs === 'room_only' ||
        ds === 'Only Booking' ||
        ds === 'Booking + Other Services' ||
        Number(other.roomCharges || 0) > 0
      );
    }) || null;
  const isSplitFoodRoomActive = Boolean(
    !isRowCreditNote &&
      !isRowSuperseded &&
      !isFolioRow &&
      (inv.isFoodRoomSplitSettled === true ||
        isRowFoodBill ||
        isRowRoomBill ||
        Boolean(companionFoodInv))
  );
  const savedFoodChargeLines = Array.isArray(inv.ledgerLines)
    ? inv.ledgerLines.filter(
        (l: any) =>
          l &&
          l.type === 'charge' &&
          (l.kind === 'food' ||
            /food|restaurant|room service|kot|pos/i.test(String(l.description || '')))
      )
    : [];
  const serviceList = isFolioRow ? linkedBooking?.otherServices || [] : [];

  return {
    inv, isRowCreditNote, isRowSuperseded, isFolioRow, linkedBooking, isRowFoodBill, isRowRoomBill,
    displayScope, effectiveRoomCharges, effectiveServicesCharges, savedFoodChargeLines, serviceList,
    hasGst, rowGstRate, effectiveCgst, effectiveSgst, effectiveGrandTotal, effectiveBalanceDue,
    bookingForModal, companionFoodInv, companionRoomInv, isSplitFoodRoomActive,
  };
}

export type InvoiceRowData = ReturnType<typeof getInvoiceRowData>;
