import { paymentYmd } from './paymentYmd';
import {
  computeOtaCommissionSummary,
  computeGstReturnSlabSummary,
} from '@directstay/shared/billing/gstReporting';

export function computeSecondaryReportMetrics(input: any) {
  const { bookings, checkins, invoices, expenses, waterBottles, dateFilterPreset, taxMonth, selectedDates } = input;
  // --- REPORT D: OTA PAYMENT REPORT ---
  const { bookingSourcesList, otaSummary, maxOtaNetRevenue } = computeOtaCommissionSummary(
    bookings,
    checkins,
    selectedDates
  );

  // --- REPORT E: GST REPORT (TAX DECLARATIONS - FILTERED BY SELECTED DATE-TO-DATE RANGE OR FILING MONTH) ---
  const {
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
  } = computeGstReturnSlabSummary(invoices, { selectedDates, taxMonth, dateFilterPreset });


  // --- REPORT F: DAILY REVENUE JOURNAL (DAY-BY-DAY STRICTLY WITHIN SELECTED DATE RANGE) ---
  const uniqueDatesInLedger = Array.from(new Set([
    ...checkins.map(c => (c.checkInDate || '').substring(0, 10)),
    ...invoices.map(i => (i.dateCreated || '').substring(0, 10)),
    ...expenses.map(e => (e.date || '').substring(0, 10)),
    ...selectedDates
  ])).filter(d => d && selectedDates.includes(d)).sort((a,b) => b.localeCompare(a));

  const dailyRevenueLogs = uniqueDatesInLedger.map(date => {
    // Lodging revenue
    const activeCheckedInDate = checkins.filter(c => c.checkInDate === date);
    const baseLodgingVal = activeCheckedInDate.reduce((sum, c) => sum + c.roomRate, 0);

    // Dynamic payments received on this date
    const paymentsReceivedOnDay = checkins.flatMap(c => c.payments || [])
      .filter(p => paymentYmd(p) === date);
    const totalPaymentsReceived = paymentsReceivedOnDay.reduce((sum, p) => sum + p.amount, 0);

    // Invoices generated on this date
    const invoicesGeneratedOnDay = invoices.filter(inv => inv.dateCreated === date);
    const totalBilledValue = invoicesGeneratedOnDay.reduce((sum, inv) => sum + inv.finalAmount, 0);
    const gstCollected = invoicesGeneratedOnDay.reduce((sum, inv) => sum + inv.gst, 0);
    const discountAllowed = invoicesGeneratedOnDay.reduce((sum, inv) => sum + inv.discount, 0);

    // Expenses paid on this date
    const expensesOnDay = expenses.filter(exp => exp.date === date);
    const totalExpenses = expensesOnDay.reduce((sum, exp) => sum + exp.amount, 0);

    return {
      date,
      baseLodgingVal,
      totalPaymentsReceived,
      totalBilledValue,
      gstCollected,
      discountAllowed,
      totalExpenses
    };
  });


  // --- REPORT H: WATER BOTTLES AUDIT LOG ---
  const waterBottlesSelected = waterBottles.filter(wb => selectedDates.includes(wb.date));
  const totalWaterBottlesIssuedSelected = waterBottlesSelected.reduce((sum, wb) => sum + wb.quantity, 0);



  return {
    bookingSourcesList,
    otaSummary,
    maxOtaNetRevenue,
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
    uniqueDatesInLedger,
    dailyRevenueLogs,
    waterBottlesSelected,
    totalWaterBottlesIssuedSelected,
  };
}
