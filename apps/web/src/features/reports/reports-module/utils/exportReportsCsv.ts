import { exportToCsv } from '../../../../shared/lib/formatters';
import { normalizeDateStr } from '../constants';

export function exportReportsCsv(ctx: any) {
  const { otaChannels, fromDate, toDate, taxSettings, configuredRoomGst, currentTab, dailySalesRecords, filteredPayments, rangeBookings, advanceBookings, expectedArrivals, scheduledDepartures, inhouseBookings, checkedOutBookings, cancelledOrNoShow, advanceCollections, pendingDuesBookings, filteredWaterLogs, pendingHousekeeping } = ctx;
    const periodSuffix = `${fromDate}_to_${toDate}`;

    if (currentTab === 'daily_sales') {
      exportToCsv(
        `Dasrath_Palace_Daily_Sales_Report_${periodSuffix}.csv`,
        dailySalesRecords.map((r, i) => ({
          '#': i + 1,
          'Date': r.date,
          'Guest Name': r.customerName,
          'Room Number': r.roomNumbers,
          'Mobile': r.mobile,
          'Email': r.email,
          'Services / Water Bottle': r.itemsList,
          'Cash (INR)': r.cashPaid,
          'Online / UPI (INR)': r.onlinePaid,
          'Other (INR)': r.otherPaid,
          'GST Amount (INR)': r.gstAmount,
          'Total Amount (INR)': r.totalAmount,
          'Bill Category': r.hasGst ? 'With GST Bill' : 'Without GST Bill',
          'Invoice Ref': r.invoiceId,
        }))
      );
      return;
    }

    if (currentTab === 'daily_cash') {
      exportToCsv(
        `DirectStay_Daily_Cash_Book_${periodSuffix}.csv`,
        filteredPayments.map((p) => ({
          'Receipt Date': normalizeDateStr(p.date),
          'Receipt Time': p.time || '12:00 PM',
          'Booking #': p.bookingNo,
          'Room(s)': p.roomNumbers,
          'Guest Name': p.customerName,
          'Payment Mode': p.paymentMethod,
          'Transaction / UTR Ref': p.transactionId,
          'Remarks': p.notes || 'Folio Receipt',
          'Amount Received (INR)': p.amount,
        }))
      );
      return;
    }

    if (currentTab === 'advance_reservations') {
      exportToCsv(
        `DirectStay_Advance_Reservations_${periodSuffix}.csv`,
        advanceBookings.map((b) => ({
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Mobile': b.mobile,
          'Allocated Rooms': b.roomNumbers.join(', '),
          'Check-In': b.checkInDate,
          'Check-Out': b.checkOutDate,
          'Nights': b.nights,
          'Source': b.source,
          'Total Tariff (5% GST)': b.totalPayable,
          'Advance Paid': b.amountPaid,
          'Balance Due': b.dueAmount,
        }))
      );
      return;
    }

    if (currentTab === 'arrivals_departures') {
      const arrList = expectedArrivals.map((b) => ({
        'Type': 'Expected Arrival',
        'Booking #': b.bookingNo,
        'Guest Name': b.customerName,
        'Room': b.roomNumbers.join(', '),
        'Arrival Date': b.checkInDate,
        'Advance Paid': b.amountPaid,
        'Balance Due': b.dueAmount,
      }));
      const depList = scheduledDepartures.map((b) => ({
        'Type': 'Scheduled Departure',
        'Booking #': b.bookingNo,
        'Guest Name': b.customerName,
        'Room': b.roomNumbers.join(', '),
        'Departure Date': b.checkOutDate,
        'Advance Paid': b.amountPaid,
        'Balance Due': b.dueAmount,
      }));
      exportToCsv(`DirectStay_Arrivals_Departures_${periodSuffix}.csv`, [...arrList, ...depList]);
      return;
    }

    if (currentTab === 'inhouse_guests') {
      exportToCsv(
        `DirectStay_In_House_Guests_${periodSuffix}.csv`,
        inhouseBookings.map((b) => ({
          'Room #': b.roomNumbers.join(', '),
          'Guest Name': b.customerName,
          'Num Guests': b.numGuests,
          'Stay Type': b.isOpenStay ? 'Open Stay' : 'Fixed Stay',
          'Check-In Time': b.checkInTime,
          'Departure Date': b.checkOutDate,
          'Room Subtotal': b.roomSubtotal,
          'POS / Extra Charges': b.otherServicesTotal,
          'Total Payable': b.totalPayable,
          'Paid So Far': b.amountPaid,
          'Running Balance Due': b.dueAmount,
        }))
      );
      return;
    }

    if (currentTab === 'noshows_cancellations') {
      exportToCsv(
        `DirectStay_Cancellations_NoShows_${periodSuffix}.csv`,
        cancelledOrNoShow.map((b) => ({
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Check-In': b.checkInDate,
          'Check-Out': b.checkOutDate,
          'Source': b.source,
          'Status': b.status,
          'Advance Collected': b.amountPaid,
          'Refund Issued': b.refundAmount || 0,
          'Reason': b.cancellationReason || 'Guest schedule change',
        }))
      );
      return;
    }

    if (currentTab === 'advance_collections') {
      exportToCsv(
        `DirectStay_Advance_Collections_${periodSuffix}.csv`,
        advanceCollections.map((b) => ({
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Booking Date': b.bookedOn || b.checkInDate,
          'Total Booking Value': b.totalPayable,
          'Advance Deposit Paid': b.amountPaid,
          'Folio Bill ID': b.billId,
        }))
      );
      return;
    }

    if (currentTab === 'pending_dues') {
      exportToCsv(
        `DirectStay_Outstanding_Dues_${periodSuffix}.csv`,
        pendingDuesBookings.map((b) => ({
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Room #': b.roomNumbers.join(', '),
          'Total Payable': b.totalPayable,
          'Paid So Far': b.amountPaid,
          'Balance Due': b.dueAmount,
        }))
      );
      return;
    }

    if (currentTab === 'daily_checkouts') {
      exportToCsv(
        `DirectStay_Daily_Checkouts_${periodSuffix}.csv`,
        checkedOutBookings.map((b) => ({
          'Invoice / Bill ID': `INV-${b.billId}`,
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Rooms Vacated': b.roomNumbers.join(', '),
          'Check-Out Timestamp': b.checkOutTime,
          'Final Bill': b.totalPayable,
          'Total Paid': b.amountPaid,
        }))
      );
      return;
    }

    if (currentTab === 'revenue_journal') {
      exportToCsv(
        `DirectStay_Revenue_Journal_${periodSuffix}.csv`,
        rangeBookings.map((b) => ({
          'Booking #': b.bookingNo,
          'Guest Name': b.customerName,
          'Source': b.source,
          'Rooms': b.roomNumbers.join(', '),
          'Room Tariff': b.roomSubtotal,
          'POS & Add-Ons': b.otherServicesTotal,
          'GST (5%)': b.taxAmount,
          'Grand Total': b.totalPayable,
          'Collected Paid': b.amountPaid,
          'Balance Due': b.dueAmount,
        }))
      );
      return;
    }

    if (currentTab === 'gst_tax') {
      exportToCsv(
        `DirectStay_GSTR1_Tax_${periodSuffix}.csv`,
        rangeBookings.map((b) => {
          const taxable = Math.max(0, b.roomSubtotal + b.otherServicesTotal - b.discountAmount);
          const cgstVal =
            configuredRoomGst > 0
              ? Math.round(b.taxAmount * (taxSettings.roomCgst / configuredRoomGst) * 100) / 100
              : Math.round((b.taxAmount / 2) * 100) / 100;
          const sgstVal =
            configuredRoomGst > 0
              ? Math.round(b.taxAmount * (taxSettings.roomSgst / configuredRoomGst) * 100) / 100
              : Math.round((b.taxAmount / 2) * 100) / 100;
          return {
            'Invoice #': `${taxSettings.invoicePrefix}${b.billId}`,
            'Customer / Company': b.companyName || b.customerName,
            'GSTIN': b.companyGst || 'B2C Unregistered',
            'Taxable Value': taxable,
            'GST Slab': `${b.taxRate ?? configuredRoomGst}%`,
            'CGST': cgstVal,
            'SGST': sgstVal,
            'Invoice Total': b.totalPayable,
          };
        })
      );
      return;
    }

    if (currentTab === 'police_sarai') {
      exportToCsv(
        `DirectStay_Police_Sarai_Register_${periodSuffix}.csv`,
        rangeBookings.flatMap((b) =>
          b.guests.map((g) => ({
            'Booking #': b.bookingNo,
            'Room #': b.roomNumbers.join(', '),
            'Guest Name': g.name,
            'Gender': g.gender,
            'Age': g.age,
            'Mobile': g.phone,
            'Govt ID Type': g.documentType,
            'Govt ID Number': g.documentNumber,
            'Check-In': b.checkInDate,
            'Check-Out': b.checkOutDate,
            'Address': b.address,
          }))
        )
      );
      return;
    }

    if (currentTab === 'water_logs') {
      exportToCsv(
        `DirectStay_Water_Bottle_Logs_${periodSuffix}.csv`,
        filteredWaterLogs.map((w) => ({
          'Date': w.date,
          'Room #': w.roomNumber,
          'Guest Name': w.guestName,
          'Bottle Qty': w.qty,
          'Billing Type': w.isChargeable ? 'Chargeable' : 'Complimentary',
          'Delivered By': w.deliveredBy,
          'Charge (INR)': w.amount,
        }))
      );
      return;
    }

    if (currentTab === 'ota_payments') {
      exportToCsv(
        `DirectStay_OTA_Reconciliation_${periodSuffix}.csv`,
        otaChannels.map((ch) => {
          const matchingRangeBookings = rangeBookings.filter(
            (b) => b.source && b.source.toLowerCase().includes(ch.name.toLowerCase().slice(0, 4))
          );
          const periodGmv =
            matchingRangeBookings.length > 0
              ? matchingRangeBookings.reduce((s, b) => s + b.totalPayable, 0)
              : ch.revenueGenerated;
          const comm = Math.round((periodGmv * ch.commissionPercent) / 100);
          const tds = Math.round(periodGmv * 0.01);
          const netPayout = periodGmv - comm - tds;
          return {
            'OTA Channel': ch.name,
            'Hotel Code': ch.hotelCode,
            'Bookings Count': matchingRangeBookings.length || ch.bookingsCount,
            'Gross GMV': periodGmv,
            'Commission': comm,
            'TDS / TCS': tds,
            'Net Receivable Payout': netPayout,
          };
        })
      );
      return;
    }

    if (currentTab === 'housekeeping_pending') {
      exportToCsv(
        `DirectStay_Housekeeping_Pending_${periodSuffix}.csv`,
        pendingHousekeeping.map((t) => ({
          'Task ID': t.id,
          'Room': t.roomName,
          'Category': t.category,
          'Task Type': t.taskType,
          'Description': t.description,
          'Assigned To': t.assignedTo,
          'Status': t.status,
          'Timing': t.timing,
        }))
      );
      return;
    }

    // Default export
    exportToCsv(
      `DirectStay_${currentTab}_Report_${periodSuffix}.csv`,
      rangeBookings.map((b) => ({
        'Booking #': b.bookingNo,
        'Guest': b.customerName,
        'Rooms': b.roomNumbers.join(', '),
        'Check-In': b.checkInDate,
        'Check-Out': b.checkOutDate,
        'Status': b.status,
        'Source': b.source,
        'Total Payable': b.totalPayable,
        'Paid': b.amountPaid,
        'Balance Due': b.dueAmount,
      }))
    );
}
