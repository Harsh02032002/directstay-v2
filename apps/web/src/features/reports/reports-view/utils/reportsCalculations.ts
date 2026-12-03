export function computeSecondaryReportMetrics(input: any) {
  const { bookings, checkins, invoices, expenses, waterBottles, dateFilterPreset, taxMonth, selectedDates } = input;
  // --- REPORT D: OTA PAYMENT REPORT ---
  const bookingSourcesList: ('Walk-in' | 'OYO' | 'Agoda' | 'Booking.com' | 'Goibibo' | 'MakeMyTrip')[] = [
    'Walk-in', 'OYO', 'Agoda', 'Booking.com', 'Goibibo', 'MakeMyTrip'
  ];

  const otaSummary = bookingSourcesList.map(source => {
    // We match bookings where check-in date falls inside our selected dates
    const matchedBookings = bookings.filter(b => b.bookingSource === source && selectedDates.includes(b.checkInDate));
    const count = matchedBookings.length;
    const roomRevenue = matchedBookings.reduce((sum, b) => sum + b.advanceAmount, 0); // Advance/Total paid of OTA booking
    
    // Check-ins mapped to this source
    const checkinsForSource = checkins.filter(c => {
      const bk = bookings.find(b => b.id === c.id);
      return bk && bk.bookingSource === source && selectedDates.includes(c.checkInDate);
    });

    const extraRevenue = checkinsForSource.reduce((sum, c) => {
      const paymentsSum = (c.payments || [])
        .filter(p => selectedDates.includes(p.dateTime.substring(0, 10)))
        .reduce((pSum, p) => pSum + p.amount, 0);
      return sum + paymentsSum;
    }, 0);

    const totalRevenue = roomRevenue + extraRevenue;
    const commissionRate = source === 'Walk-in' ? 0 : 0.15; // 15% OTA commission
    const commissionPaid = Math.round(totalRevenue * commissionRate);
    const netRevenue = totalRevenue - commissionPaid;

    return {
      source,
      count,
      totalRevenue,
      commissionPaid,
      netRevenue
    };
  });

  // Max OTA net revenue for styling comparison
  const maxOtaNetRevenue = Math.max(...otaSummary.map(o => o.netRevenue), 1);


  // --- REPORT E: GST REPORT (TAX DECLARATIONS - FILTERED BY SELECTED DATE-TO-DATE RANGE OR FILING MONTH) ---
  // Strictly exclude Superseded, Cancelled, Void, Credit Notes (CN/), and Non-GST (Bill of Supply) invoices
  const gstInvoicesThisMonth = invoices.filter(inv => {
    if (!inv) return false;
    if (inv.isSuperseded === true || (inv as any).isCreditNote === true || inv.isWithoutGst === true) return false;
    const st = String((inv as any).invoiceStatus || '').toLowerCase().trim();
    if (st === 'superseded' || st === 'cancelled' || st === 'void') return false;
    if (String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/')) return false;
    if (String(inv.id || '').startsWith('FOLIO-')) return false;
    const invTaxAmt = Number((inv as any).gst ?? (inv as any).taxAmount ?? (inv as any).totalTax ?? 0);
    if (invTaxAmt <= 0 && Number(inv.gstRate || 0) <= 0) return false;
    const invDate = (inv.dateCreated || '').substring(0, 10);
    if (dateFilterPreset === 'custom') {
      return selectedDates.includes(invDate);
    }
    return selectedDates.includes(invDate) || invDate.startsWith(taxMonth);
  });
  
  // GST 5% / 12% Lodging Slab (never map 0% / Non-GST to 18%)
  const lodgingInvoices5 = gstInvoicesThisMonth.filter(inv => Number(inv.gstRate) === 5 || Number(inv.gstRate) === 12);
  const lodgingTaxableSum5 = lodgingInvoices5.reduce((sum, inv) => sum + (Number(inv.roomCharges) || 0), 0);
  const lodgingCGST5 = parseFloat(
    lodgingInvoices5
      .reduce((sum, inv) => sum + ((Number(inv.roomCharges) || 0) * ((Number(inv.gstRate) || 5) / 200)), 0)
      .toFixed(2)
  );
  const lodgingSGST5 = lodgingCGST5;

  // GST 18% Lodging Slab (strictly explicit 18% rate only — never default missing/0% rates to 18%)
  const lodgingInvoices18 = gstInvoicesThisMonth.filter(inv => Number(inv.gstRate) === 18);
  const lodgingTaxableSum18 = lodgingInvoices18.reduce((sum, inv) => sum + (Number(inv.roomCharges) || 0), 0);
  const lodgingCGST18 = parseFloat((lodgingTaxableSum18 * 0.09).toFixed(2));
  const lodgingSGST18 = parseFloat((lodgingTaxableSum18 * 0.09).toFixed(2));

  // Aggregated Lodging Base
  const lodgingTaxableSum = lodgingTaxableSum5 + lodgingTaxableSum18;
  const totalLodgingCGST = lodgingCGST5 + lodgingCGST18;
  const totalLodgingSGST = lodgingSGST5 + lodgingSGST18;

  // Restaurant Food standard 5% GST (only taxable GST invoices)
  const foodTaxableSum = gstInvoicesThisMonth.reduce((sum, inv) => sum + (Number(inv.foodCharges) || 0), 0);
  const foodCGST = parseFloat((foodTaxableSum * 0.025).toFixed(2));
  const foodSGST = parseFloat((foodTaxableSum * 0.025).toFixed(2));

  // Ancillary services standard 18% GST (excludes 0%-rated damage fines)
  const ancillaryTaxableSum = gstInvoicesThisMonth.reduce((sum, inv) => {
    const fineAmt = Number((inv as any).fineCharges || 0);
    const nonFineOther = Math.max(0, (Number(inv.otherCharges) || 0) - fineAmt);
    return sum + (Number(inv.waterCharges) || 0) + nonFineOther;
  }, 0);
  const ancillaryCGST = parseFloat((ancillaryTaxableSum * 0.09).toFixed(2));
  const ancillarySGST = parseFloat((ancillaryTaxableSum * 0.09).toFixed(2));

  // Overall tax compiled (prefer authoritative recorded invoice GST totals when available)
  const totalGstInvoicesCollected = parseFloat(
    gstInvoicesThisMonth
      .reduce((sum, inv) => {
        const recordedGst = Number((inv as any).gst ?? (inv as any).taxAmount ?? (inv as any).totalTax ?? 0);
        if (recordedGst > 0) return sum + recordedGst;
        return sum;
      }, 0)
      .toFixed(2)
  ) || parseFloat((totalLodgingCGST + totalLodgingSGST + foodCGST + foodSGST + ancillaryCGST + ancillarySGST).toFixed(2));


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
      .filter(p => p.dateTime.startsWith(date));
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
