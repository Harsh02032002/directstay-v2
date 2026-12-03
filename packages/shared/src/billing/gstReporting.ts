/**
 * Shared pure GST, OTA commission, and fallback stay-bill reporting calculations.
 * Extracted from web reporting screens without changing any formula or rounding behavior.
 */

export const DEFAULT_OTA_BOOKING_SOURCES = [
  'Walk-in',
  'OYO',
  'Agoda',
  'Booking.com',
  'Goibibo',
  'MakeMyTrip',
] as const;

export type OtaBookingSource = (typeof DEFAULT_OTA_BOOKING_SOURCES)[number];

export interface OtaCommissionRow {
  source: OtaBookingSource;
  count: number;
  totalRevenue: number;
  commissionPaid: number;
  netRevenue: number;
}

export function computeOtaCommissionSummary(
  bookings: Array<{ id?: string; bookingSource?: string; checkInDate?: string; advanceAmount?: number }>,
  checkins: Array<{ id?: string; checkInDate?: string; payments?: Array<{ dateTime?: string; amount?: number }> }>,
  selectedDates: string[],
  commissionRateDefault = 0.15
): {
  bookingSourcesList: OtaBookingSource[];
  otaSummary: OtaCommissionRow[];
  maxOtaNetRevenue: number;
} {
  const bookingSourcesList: OtaBookingSource[] = [...DEFAULT_OTA_BOOKING_SOURCES];
  const otaSummary: OtaCommissionRow[] = bookingSourcesList.map((source) => {
    const matchedBookings = bookings.filter(
      (b) => b.bookingSource === source && selectedDates.includes(b.checkInDate || '')
    );
    const count = matchedBookings.length;
    const roomRevenue = matchedBookings.reduce((sum, b) => sum + (Number(b.advanceAmount) || 0), 0);

    const checkinsForSource = checkins.filter((c) => {
      const bk = bookings.find((b) => b.id === c.id);
      return bk && bk.bookingSource === source && selectedDates.includes(c.checkInDate || '');
    });

    const extraRevenue = checkinsForSource.reduce((sum, c) => {
      const paymentsSum = (c.payments || [])
        .filter((p) => selectedDates.includes(String(p.dateTime || '').substring(0, 10)))
        .reduce((pSum, p) => pSum + (Number(p.amount) || 0), 0);
      return sum + paymentsSum;
    }, 0);

    const totalRevenue = roomRevenue + extraRevenue;
    const commissionRate = source === 'Walk-in' ? 0 : commissionRateDefault;
    const commissionPaid = Math.round(totalRevenue * commissionRate);
    const netRevenue = totalRevenue - commissionPaid;

    return {
      source,
      count,
      totalRevenue,
      commissionPaid,
      netRevenue,
    };
  });

  const maxOtaNetRevenue = Math.max(...otaSummary.map((o) => o.netRevenue), 1);
  return { bookingSourcesList, otaSummary, maxOtaNetRevenue };
}

export interface GstReturnSlabSummary<TInv = any> {
  gstInvoicesThisMonth: TInv[];
  lodgingInvoices5: TInv[];
  lodgingTaxableSum5: number;
  lodgingCGST5: number;
  lodgingSGST5: number;
  lodgingInvoices18: TInv[];
  lodgingTaxableSum18: number;
  lodgingCGST18: number;
  lodgingSGST18: number;
  lodgingTaxableSum: number;
  totalLodgingCGST: number;
  totalLodgingSGST: number;
  foodTaxableSum: number;
  foodCGST: number;
  foodSGST: number;
  ancillaryTaxableSum: number;
  ancillaryCGST: number;
  ancillarySGST: number;
  totalGstInvoicesCollected: number;
}

/**
 * Computes GSTR-1 slab breakdown across lodging (5%/12% and 18%), restaurant food (5%),
 * and ancillary services (18%, excluding 0%-rated damage fines).
 * Excludes superseded, cancelled, void, credit notes (CN/), folio drafts (FOLIO-), and non-GST invoices.
 */
export function computeGstReturnSlabSummary<TInv extends Record<string, any>>(
  invoices: TInv[],
  opts: { selectedDates: string[]; taxMonth: string; dateFilterPreset: string }
): GstReturnSlabSummary<TInv> {
  const { selectedDates, taxMonth, dateFilterPreset } = opts;

  const gstInvoicesThisMonth = (invoices || []).filter((inv) => {
    if (!inv) return false;
    if (inv.isSuperseded === true || inv.isCreditNote === true || inv.isWithoutGst === true) return false;
    const st = String(inv.invoiceStatus || '').toLowerCase().trim();
    if (st === 'superseded' || st === 'cancelled' || st === 'void') return false;
    if (String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/')) return false;
    if (String(inv.id || '').startsWith('FOLIO-')) return false;
    const invTaxAmt = Number(inv.gst ?? inv.taxAmount ?? inv.totalTax ?? 0);
    if (invTaxAmt <= 0 && Number(inv.gstRate || 0) <= 0) return false;
    const invDate = String(inv.dateCreated || '').substring(0, 10);
    if (dateFilterPreset === 'custom') {
      return selectedDates.includes(invDate);
    }
    return selectedDates.includes(invDate) || invDate.startsWith(taxMonth);
  });

  // GST 5% / 12% Lodging Slab (never map 0% / Non-GST to 18%)
  const lodgingInvoices5 = gstInvoicesThisMonth.filter(
    (inv) => Number(inv.gstRate) === 5 || Number(inv.gstRate) === 12
  );
  const lodgingTaxableSum5 = lodgingInvoices5.reduce((sum, inv) => sum + (Number(inv.roomCharges) || 0), 0);
  const lodgingCGST5 = parseFloat(
    lodgingInvoices5
      .reduce((sum, inv) => sum + ((Number(inv.roomCharges) || 0) * ((Number(inv.gstRate) || 5) / 200)), 0)
      .toFixed(2)
  );
  const lodgingSGST5 = lodgingCGST5;

  // GST 18% Lodging Slab (strictly explicit 18% rate only)
  const lodgingInvoices18 = gstInvoicesThisMonth.filter((inv) => Number(inv.gstRate) === 18);
  const lodgingTaxableSum18 = lodgingInvoices18.reduce((sum, inv) => sum + (Number(inv.roomCharges) || 0), 0);
  const lodgingCGST18 = parseFloat((lodgingTaxableSum18 * 0.09).toFixed(2));
  const lodgingSGST18 = parseFloat((lodgingTaxableSum18 * 0.09).toFixed(2));

  const lodgingTaxableSum = lodgingTaxableSum5 + lodgingTaxableSum18;
  const totalLodgingCGST = lodgingCGST5 + lodgingCGST18;
  const totalLodgingSGST = lodgingSGST5 + lodgingSGST18;

  // Restaurant Food standard 5% GST
  const foodTaxableSum = gstInvoicesThisMonth.reduce((sum, inv) => sum + (Number(inv.foodCharges) || 0), 0);
  const foodCGST = parseFloat((foodTaxableSum * 0.025).toFixed(2));
  const foodSGST = parseFloat((foodTaxableSum * 0.025).toFixed(2));

  // Ancillary services standard 18% GST (excludes 0%-rated damage fines)
  const ancillaryTaxableSum = gstInvoicesThisMonth.reduce((sum, inv) => {
    const fineAmt = Number(inv.fineCharges || 0);
    const nonFineOther = Math.max(0, (Number(inv.otherCharges) || 0) - fineAmt);
    return sum + (Number(inv.waterCharges) || 0) + nonFineOther;
  }, 0);
  const ancillaryCGST = parseFloat((ancillaryTaxableSum * 0.09).toFixed(2));
  const ancillarySGST = parseFloat((ancillaryTaxableSum * 0.09).toFixed(2));

  const totalGstInvoicesCollected =
    parseFloat(
      gstInvoicesThisMonth
        .reduce((sum, inv) => {
          const recordedGst = Number(inv.gst ?? inv.taxAmount ?? inv.totalTax ?? 0);
          if (recordedGst > 0) return sum + recordedGst;
          return sum;
        }, 0)
        .toFixed(2)
    ) ||
    parseFloat(
      (totalLodgingCGST + totalLodgingSGST + foodCGST + foodSGST + ancillaryCGST + ancillarySGST).toFixed(2)
    );

  return {
    gstInvoicesThisMonth,
    lodgingInvoices5,
    lodgingTaxableSum5,
    lodgingCGST5,
    lodgingSGST5,
    lodgingInvoices18,
    lodgingTaxableSum18,
    lodgingCGST18,
    lodgingSGST18,
    lodgingTaxableSum,
    totalLodgingCGST,
    totalLodgingSGST,
    foodTaxableSum,
    foodCGST,
    foodSGST,
    ancillaryTaxableSum,
    ancillaryCGST,
    ancillarySGST,
    totalGstInvoicesCollected,
  };
}

/**
 * Fallback stay-bill slab GST estimator used in DailyReportView when no finalized invoice exists yet
 * (5% for subtotal <= 3000, 12% for 3001..7500, 18% for > 7500).
 */
export function computeFallbackStayBillTotals(input: {
  bookingAmount: number;
  foodCharges: number;
  waterCharges: number;
  extraCharges: number;
  discountAmount?: number;
}): { subtotal: number; taxRate: number; gst: number; discount: number; totalBill: number } {
  const subtotal =
    (Number(input.bookingAmount) || 0) +
    (Number(input.foodCharges) || 0) +
    (Number(input.waterCharges) || 0) +
    (Number(input.extraCharges) || 0);
  const taxRate = subtotal > 7500 ? 0.18 : subtotal > 3000 ? 0.12 : 0.05;
  const gst = Math.round(subtotal * taxRate);
  const discount = Number(input.discountAmount || 0);
  const totalBill = subtotal + gst - discount;
  return { subtotal, taxRate, gst, discount, totalBill };
}
