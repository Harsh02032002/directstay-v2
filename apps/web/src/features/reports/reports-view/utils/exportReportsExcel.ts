import { paymentYmd } from './paymentYmd';
export function exportReportsExcel(ctx: any) {
  const { checkins, hotelSettings, reportType, taxMonth, computedRangeStart, computedRangeEnd, selectedDates, netCashOpeningBalance, cashPaymentsSelected, totalCashCollectedSelected, totalUpiCollectedSelected, totalOtherOnlineCollectedSelected, totalCashExpensesSelected, netCashInDrawer, dayByDayCashLogs, checkedInSelected, checkedOutSelected, totalPaymentsSelected, totalOnlineCollectedSelected, activePendingGuests, checkedOutPendingGuests, totalOutstandingActiveDues, totalOutstandingHistoricalDues, otaSummary, lodgingTaxableSum5, lodgingCGST5, lodgingSGST5, lodgingTaxableSum18, lodgingCGST18, lodgingSGST18, lodgingTaxableSum, totalLodgingCGST, totalLodgingSGST, foodTaxableSum, foodCGST, foodSGST, ancillaryTaxableSum, ancillaryCGST, ancillarySGST, totalGstInvoicesCollected, dailyRevenueLogs, waterBottlesSelected } = ctx;
    let csvContent = "";
    const filename = `directstay_${reportType}_report_${computedRangeStart}_to_${computedRangeEnd}.csv`;
    
    if (reportType === 'cashReport') {
      csvContent += "DIRECTSTAY GRAND RESORT,DAILY CASH REPORT\n";
      csvContent += `Selected Dates,${selectedDates.join('; ')}\n\n`;
      csvContent += "CASH RECONCILIATION SUMMARY\n";
      csvContent += `Opening Cash Balance,₹${netCashOpeningBalance}\n`;
      csvContent += `Cash Collected Today,₹${totalCashCollectedSelected}\n`;
      csvContent += `UPI Collected Today,₹${totalUpiCollectedSelected}\n`;
      csvContent += `Other Online Collected Today,₹${totalOtherOnlineCollectedSelected}\n`;
      csvContent += `Cash Expenses Paid Today,₹${totalCashExpensesSelected}\n`;
      csvContent += `Expected Cash in Drawer,₹${netCashInDrawer}\n\n`;
      
      csvContent += "DAY BY DAY RECONCILIATION HISTORY\n";
      csvContent += "Date,Opening Balance,Cash Collected,Cash Expenses,Closing Drawer Cash,Transaction Count\n";
      dayByDayCashLogs.forEach(row => {
        csvContent += `${row.date},₹${row.opening},₹${row.inflow},₹${row.outflow},₹${row.closing},${row.entriesCount}\n`;
      });
      csvContent += "\n";

      csvContent += "ITEMIZED CASH TRANSACTIONS LEDGER\n";
      csvContent += "Time,Date,Guest Name,Room Number,Payment Category,Notes,Amount\n";
      cashPaymentsSelected.forEach(item => {
        const time = new Date(item.payment.dateTime).toLocaleTimeString();
        const date = paymentYmd(item.payment);
        csvContent += `"${time}","${date}","${item.checkin.guestName}","Room ${item.checkin.roomNumber}","${item.payment.paymentType}","${item.payment.notes || ''}",₹${item.payment.amount}\n`;
      });
    } else if (reportType === 'nightAudit') {
      csvContent += "DIRECTSTAY GRAND RESORT,NIGHT AUDIT RECONCILIATION REPORT\n";
      csvContent += `Selected Audit Dates,${selectedDates.join('; ')}\n\n`;
      csvContent += `Operational Metrics,Count / Value\n`;
      csvContent += `Total Stay Arrivals,${checkedInSelected.length} Guests\n`;
      csvContent += `Total Departures Settled,${checkedOutSelected.length} Guests\n`;
      csvContent += `Total Receipts Collected,₹${totalPaymentsSelected}\n`;
      csvContent += `Total Online Receipts,₹${totalOnlineCollectedSelected}\n`;
      csvContent += `Total Cash Receipts,₹${totalCashCollectedSelected}\n\n`;
      
      csvContent += "CHRONOLOGICAL ARRIVALS REGISTER\n";
      csvContent += "Check-In Date,Guest Name,Room Number,Mobile Contact,Identity Credentials\n";
      checkedInSelected.forEach(c => {
        csvContent += `"${c.checkInDate}","${c.guestName}","Room ${c.roomNumber}","${c.mobile}","${c.idType || 'Aadhaar'}: ${c.idNumber || c.aadhaarNumber || 'N/A'}"\n`;
      });
      
      csvContent += "\nCHRONOLOGICAL DEPARTURES REGISTER\n";
      csvContent += "Departure Date,Guest Name,Room Number,Mobile Contact,Pending Balance\n";
      checkedOutSelected.forEach(c => {
        csvContent += `"${c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate}","${c.guestName}","Room ${c.roomNumber}","${c.mobile}",₹${c.pendingAmount ?? 0}\n`;
      });
    } else if (reportType === 'pendingReport') {
      csvContent += "DIRECTSTAY GRAND RESORT,PENDING RECEIVABLES AUDIT REPORT\n\n";
      csvContent += `Active Stay Dues,₹${totalOutstandingActiveDues}\n`;
      csvContent += `Historical Checked-Out Dues,₹${totalOutstandingHistoricalDues}\n`;
      csvContent += `Total Overall Outstanding,₹${totalOutstandingActiveDues + totalOutstandingHistoricalDues}\n\n`;

      csvContent += "ACTIVE GUEST OUTSTANDING RECEIVABLES\n";
      csvContent += "Guest Name,Room Number,Stay Dates,Mobile,Total Bill,Paid Amount,Pending Dues\n";
      activePendingGuests.forEach(c => {
        const due = c.pendingAmount ?? (c.totalAmount - c.advanceAmount);
        csvContent += `"${c.guestName}","Room ${c.roomNumber}","${c.checkInDate} to ${c.checkOutDate}","${c.mobile}",₹${c.totalAmount},₹${c.totalAmount - due},₹${due}\n`;
      });

      csvContent += "\nHISTORICAL CHECKED OUT OUTSTANDING RECEIVABLES\n";
      csvContent += "Guest Name,Room Number,Check-Out Date,Mobile,Unresolved Balance\n";
      checkedOutPendingGuests.forEach(c => {
        csvContent += `"${c.guestName}","Room ${c.roomNumber}","${c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate}","${c.mobile}",₹${c.pendingAmount ?? 0}\n`;
      });
    } else if (reportType === 'otaReport') {
      csvContent += "DIRECTSTAY GRAND RESORT,OTA CHANNELS COMMISSION & REVENUE STATEMENT\n";
      csvContent += `Audit Period,${computedRangeStart} to ${computedRangeEnd}\n\n`;
      csvContent += "OTA Platform Platform Name,Reservations Volume,Gross Tariffs Collected,Agency Commission Deducted (15%),Net Realized Revenue\n";
      otaSummary.forEach(row => {
        csvContent += `"${row.source}",${row.count} Bookings,₹${row.totalRevenue},₹${row.commissionPaid},₹${row.netRevenue}\n`;
      });
    } else if (reportType === 'gstReport') {
      csvContent += "DIRECTSTAY GRAND RESORT,INDIA GST-1 RETURN LEDGER FILE\n";
      csvContent += `Filing Month,${taxMonth}\n\n`;
      csvContent += "Taxable category & Slab,Turnover Base (INR),Central CGST Pool,State SGST Pool,Grand Tax Collected\n";
      csvContent += `"Room Lodging (5% Budget)","${lodgingTaxableSum5}","${lodgingCGST5}","${lodgingSGST5}","${lodgingCGST5 + lodgingSGST5}"\n`;
      csvContent += `"Room Lodging (18% Luxury)","${lodgingTaxableSum18}","${lodgingCGST18}","${lodgingSGST18}","${lodgingCGST18 + lodgingSGST18}"\n`;
      csvContent += `"Kitchen Food Meals (5%)","${foodTaxableSum}","${foodCGST}","${foodSGST}","${foodCGST + foodSGST}"\n`;
      csvContent += `"Ancillary Services (18%)","${ancillaryTaxableSum}","${ancillaryCGST}","${ancillarySGST}","${ancillaryCGST + ancillarySGST}"\n`;
      csvContent += `"MONTHLY FILING TOTALS","${lodgingTaxableSum + foodTaxableSum + ancillaryTaxableSum}","${totalLodgingCGST + foodCGST + ancillaryCGST}","${totalLodgingSGST + foodSGST + ancillarySGST}","${totalGstInvoicesCollected}"\n`;
    } else if (reportType === 'revenueReport') {
      csvContent += "DIRECTSTAY GRAND RESORT,REVENUE JOURNAL AND OPERATIONS AUDIT\n\n";
      csvContent += "Reference Date,Estimated Lodging,Payments Collected,Billed Turnover,GST Collected,Discounts Allowed,Expenses Paid\n";
      dailyRevenueLogs.forEach(row => {
        csvContent += `"${row.date}",₹${row.baseLodgingVal},₹${row.totalPaymentsReceived},₹${row.totalBilledValue},₹${row.gstCollected},₹${row.discountAllowed},₹${row.totalExpenses}\n`;
      });
    } else if (reportType === 'sarai') {
      csvContent += `${(hotelSettings as any)?.hotelName || hotelSettings?.name || 'DIRECTSTAY GRAND RESORT'},REGULATORY POLICE SARAI ACT REGISTRY\n`;
      csvContent += `Audit Date Range,${computedRangeStart} to ${computedRangeEnd}\n\n`;
      csvContent += "S.No,Guest Full Name,Origin Address,Nationality,ID Credentials,Arrival Date,Departure Date,Room,Companions\n";
      
      const saraiGuests = checkins.filter(c => {
        const inDateStr = (c.checkInDate || '').substring(0, 10);
        const outDateStr = (c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate || inDateStr).substring(0, 10);
        return selectedDates.some(d => inDateStr <= d && outDateStr >= d) || (inDateStr >= computedRangeStart && inDateStr <= computedRangeEnd);
      });
      saraiGuests.forEach((c, idx) => {
        const outDateStr = c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate;
        csvContent += `${idx + 1},"${c.guestName}","${c.address || ''} ${c.city || ''} ${c.state || ''}","${c.nationality || 'Indian'}","${c.idType || 'Aadhaar'}: ${c.idNumber || c.aadhaarNumber || 'N/A'}","${c.checkInDate}","${outDateStr || ''}","Room ${c.roomNumber}",${c.secondaryGuests?.length || 0}\n`;
      });
    } else if (reportType === 'waterLogs') {
      csvContent += "DIRECTSTAY GRAND RESORT,DAILY WATER CONSUMPTION LOG AUDIT\n";
      csvContent += `Audit Period,${computedRangeStart} to ${computedRangeEnd}\n\n`;
      csvContent += "Filing Date,Room Number,Bottles Issued,Duty Officer Sign\n";
      waterBottlesSelected.forEach(record => {
        csvContent += `"${record.date}","Room ${record.roomNumber}",${record.quantity},"Duty Officer Signature"\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
