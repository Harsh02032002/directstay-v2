import { Booking, Room, Invoice } from '@directstay/shared/types/pms';
import { BillCharge, calculateBill, r2 } from '@directstay/shared/billing/billCalculator';
import { allocateInvoiceNumber, buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import type { useReservations } from '../hooks/useReservations';

export function createReservationInvoiceActions(model: ReturnType<typeof useReservations>) {
  const {
    invoices, setViewingInvoice, buildBookingStayBill, billSettings, hotelSettings, onUpdateInvoices,
    onAddAuditLog, viewingInvoice, configuredDefaultGst, bookings, calNightsForDates, calNights, rooms,
    selectedRoomNumber, roomType, adults, children, hasExtraBed, extraBedCount, extraBedRate,
    multiRoomSelections, isMultiRoomMode, roomPrice, bookingPrice, travelAgents, selectedAgentId,
    bookingStatus, commissionType, commissionValue, tickedServices, keptHallServices, serviceAmountOf, advanceAmount,
    paymentMethod, bookingGstMode, bookingGstRate,
  } = model;

  const handleGenerateOrViewInvoice = (bk: Booking) => {
    // If invoice already exists for this booking ID, open it directly
    const existing = invoices?.find(inv => inv.bookingId === bk.id && !inv.isSeparateInvoice);
    if (existing) {
      setViewingInvoice(existing);
      return;
    }

    const { stayBill, nightsCount } = buildBookingStayBill(bk);
    const allocated = allocateInvoiceNumber(invoices || [], billSettings, new Date(), {
      series: stayBill.bill.isGstInvoice ? 'GST' : 'NON_GST',
      gstEnabled: stayBill.bill.isGstInvoice,
      isWithoutGst: !stayBill.bill.isGstInvoice,
      hotelId: bk.hotelId || hotelSettings?.id,
    });
    const invoiceNum = allocated.invoiceNumber;
    const roomNumbers =
      stayBill.folio.roomNumbers.length > 0
        ? stayBill.folio.roomNumbers
        : [bk.roomNumber || 'TBD'];

    const record = buildInvoiceRecord({
      id: `INV-${Date.now()}`,
      invoiceNumber: invoiceNum,
      hotelId: bk.hotelId || hotelSettings?.id,
      bookingId: bk.id,
      guestName: bk.guestName,
      guestMobile: bk.mobile,
      guestAddress: bk.address,
      companyName: bk.companyName,
      guestGstNumber: bk.gstNumber,
      roomNumbers,
      checkInDate: bk.checkInDate,
      checkOutDate: bk.checkOutDate,
      nights: nightsCount,
      bill: stayBill.bill,
      paymentMethod: bk.paymentMethod,
      invoiceStatus: 'Generated',
      extra: {
        nationality: bk.nationality,
        voucherNumber: bk.voucherNumber,
        arrivalTime: bk.checkInTime || hotelSettings?.checkInTime || '12:00 PM',
        departureTime: bk.checkOutTime || hotelSettings?.checkOutTime || '11:00 AM',
        extraBedCount: bk.extraBedCount || 0,
        extraBedRate: bk.extraBedRate || 500,
        isGroupCheckIn: bk.isGroupCheckIn,
        groupBookingId: bk.groupBookingId,
        bookedRooms: bk.bookedRooms,
        invoiceType: stayBill.bill.isGstInvoice ? 'Booking Invoice' : 'Bill of Supply',
        notes: `Generated official booking invoice for ID ${bk.id}`,
      },
    });

    const newInvoice = record as Invoice;

    if (onUpdateInvoices) {
      onUpdateInvoices([...invoices, newInvoice]);
    }
    if (onAddAuditLog) {
      onAddAuditLog(
        'Invoice Generated',
        `Generated Invoice ${invoiceNum} (${
          stayBill.bill.isGstInvoice ? `With GST ${stayBill.bill.headlineGstRate}%` : 'No GST'
        }) for Booking ${bk.id} (${bk.guestName}). Total: ₹${newInvoice.finalAmount}`
      );
    }
    setViewingInvoice(newInvoice);
  };

  // Strict GST Immutability: Once an invoice is generated, its GST/No-GST mode CANNOT be edited.
  // Instead, staff must generate a SEPARATE new invoice with its own unique Invoice Number (PREFIX/1014/2026-27).
  const handleCreateSeparateInvoiceFromViewing = (withGstMode: boolean) => {
    if (!viewingInvoice || !onUpdateInvoices) return;
    const targetRate = withGstMode ? (configuredDefaultGst > 0 ? configuredDefaultGst : 5) : 0;
    const matchedBk = bookings.find(b => b.id === viewingInvoice.bookingId);
    const allocated = allocateInvoiceNumber(invoices || [], billSettings, new Date(), {
      series: withGstMode ? 'GST' : 'NON_GST',
      gstEnabled: withGstMode,
      isWithoutGst: !withGstMode,
      hotelId: viewingInvoice.hotelId || hotelSettings?.id,
    });
    const sepInvNumber = allocated.invoiceNumber;
    const sepId = `INV-SEP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    let separateInvoice: Invoice;
    if (matchedBk) {
      const { stayBill, nightsCount } = buildBookingStayBill(matchedBk, withGstMode);
      const roomNumbers =
        stayBill.folio.roomNumbers.length > 0
          ? stayBill.folio.roomNumbers
          : [viewingInvoice.roomNumber || 'TBD'];
      separateInvoice = buildInvoiceRecord({
        id: sepId,
        invoiceNumber: sepInvNumber,
        hotelId: viewingInvoice.hotelId || hotelSettings?.id,
        bookingId: viewingInvoice.bookingId,
        guestName: viewingInvoice.guestName,
        guestMobile: viewingInvoice.guestMobile,
        guestAddress: viewingInvoice.guestAddress,
        companyName: viewingInvoice.companyName,
        guestGstNumber: matchedBk.gstNumber || viewingInvoice.guestGstNumber || viewingInvoice.gstNumber,
        roomNumbers,
        checkInDate: viewingInvoice.checkInDate,
        checkOutDate: viewingInvoice.checkOutDate,
        nights: nightsCount,
        bill: stayBill.bill,
        paymentMethod: viewingInvoice.paymentMethod,
        isSeparateInvoice: true,
        parentInvoiceId: viewingInvoice.id,
        extra: {
          nationality: viewingInvoice.nationality,
          voucherNumber: viewingInvoice.voucherNumber,
          arrivalTime: viewingInvoice.arrivalTime,
          departureTime: viewingInvoice.departureTime,
          extraBedCount: viewingInvoice.extraBedCount,
          extraBedRate: viewingInvoice.extraBedRate,
          notes: `Separate ${
            stayBill.bill.isGstInvoice ? `GST (${stayBill.bill.headlineGstRate}%)` : 'Without GST'
          } invoice generated against ${viewingInvoice.invoiceNumber}`,
        },
      }) as Invoice;
    } else {
      const nightsCount =
        viewingInvoice.nights ||
        calNightsForDates(viewingInvoice.checkInDate, viewingInvoice.checkOutDate) ||
        1;
      const charges: BillCharge[] = [];
      if (Number(viewingInvoice.roomCharges) > 0) {
        charges.push({
          id: 'sep-room',
          kind: 'room',
          description: 'Room Charges',
          amount: Number(viewingInvoice.roomCharges),
          nights: nightsCount,
          roomNumber: viewingInvoice.roomNumber,
        });
      }
      if (Number(viewingInvoice.extraBedCharges) > 0) {
        charges.push({
          id: 'sep-xbed',
          kind: 'extra_bed',
          description: 'Extra Bed Charges',
          amount: Number(viewingInvoice.extraBedCharges),
          roomNumber: viewingInvoice.roomNumber,
        });
      }
      if (Number(viewingInvoice.foodCharges) > 0) {
        charges.push({
          id: 'sep-food',
          kind: 'food',
          description: 'Food Charges',
          amount: Number(viewingInvoice.foodCharges),
          roomNumber: viewingInvoice.roomNumber,
        });
      }
      if (Number(viewingInvoice.waterCharges) > 0) {
        charges.push({
          id: 'sep-water',
          kind: 'water',
          description: 'Water Charges',
          amount: Number(viewingInvoice.waterCharges),
          roomNumber: viewingInvoice.roomNumber,
        });
      }
      if (Number(viewingInvoice.otherCharges) > 0) {
        charges.push({
          id: 'sep-other',
          kind: 'other',
          description: 'Other Services',
          amount: Number(viewingInvoice.otherCharges),
          roomNumber: viewingInvoice.roomNumber,
        });
      }
      const sepBill = calculateBill({
        charges,
        payments:
          Number(viewingInvoice.advancePaid) > 0
            ? [
                {
                  id: 'sep-adv',
                  amount: Number(viewingInvoice.advancePaid),
                  method: viewingInvoice.paymentMethod || 'UPI',
                },
              ]
            : [],
        discount: Number(viewingInvoice.discount || 0),
        gstEnabled: targetRate > 0,
        settings: {
          ...billSettings,
          roomGstRate: targetRate,
          foodGstRate: targetRate > 0 ? billSettings.foodGstRate || targetRate : 0,
          roomRateIncludesGst: false,
        },
      });
      separateInvoice = buildInvoiceRecord({
        id: sepId,
        invoiceNumber: sepInvNumber,
        hotelId: viewingInvoice.hotelId || hotelSettings?.id,
        bookingId: viewingInvoice.bookingId,
        guestName: viewingInvoice.guestName,
        guestMobile: viewingInvoice.guestMobile,
        guestAddress: viewingInvoice.guestAddress,
        companyName: viewingInvoice.companyName,
        guestGstNumber: viewingInvoice.guestGstNumber || viewingInvoice.gstNumber,
        roomNumbers: [viewingInvoice.roomNumber || 'TBD'],
        checkInDate: viewingInvoice.checkInDate,
        checkOutDate: viewingInvoice.checkOutDate,
        nights: nightsCount,
        bill: sepBill,
        paymentMethod: viewingInvoice.paymentMethod,
        isSeparateInvoice: true,
        parentInvoiceId: viewingInvoice.id,
        extra: {
          notes: `Separate ${
            sepBill.isGstInvoice ? `GST (${targetRate}%)` : 'Without GST'
          } invoice generated against ${viewingInvoice.invoiceNumber}`,
        },
      }) as Invoice;
    }

    onUpdateInvoices([separateInvoice, ...(invoices || [])]);
    if (onAddAuditLog) {
      onAddAuditLog(
        'Separate Invoice Generated',
        `Created separate ${
          !separateInvoice.isWithoutGst ? `With GST (${separateInvoice.gstRate}%)` : 'No GST'
        } invoice ${sepInvNumber} for Booking ${viewingInvoice.bookingId} without modifying ${viewingInvoice.invoiceNumber}.`
      );
    }
    setViewingInvoice(separateInvoice);
  };

  // Automatically calculate reactive variables
  const nights = calNights();
  const activeMatchedRoom =
    rooms.find(r => r.number === selectedRoomNumber) || rooms.find(r => r.category === roomType);
  const activeBaseOccupancy = activeMatchedRoom?.baseOccupancy ?? 2;
  const activeExtraPersonRate =
    Number(activeMatchedRoom?.extraPersonCharge) > 0
      ? Number(activeMatchedRoom?.extraPersonCharge)
      : 500;
  const extraOccupancyCount = Math.max(0, (Number(adults) || 1) + (Number(children) || 0) - activeBaseOccupancy);
  const singleModeExtraBedPerNight = hasExtraBed ? Math.max(1, Number(extraBedCount) || 1) * (Number(extraBedRate) || 0) : 0;
  const singleModeExtraPaxPerNight = extraOccupancyCount * activeExtraPersonRate;
  const multiRoomsNightlySum = multiRoomSelections.reduce((sum, mr) => {
    const rmRate = Number(mr.rate) || 0;
    const exBed = mr.hasExtraBed ? (Math.max(1, Number(mr.extraBedCount) || 1) * (Number(mr.extraBedRate) || 0)) : 0;
    const exPax = (Number(mr.extraGuestsCount) || 0) * (Number((mr as any).extraPersonRate) || activeExtraPersonRate);
    return sum + rmRate + exBed + exPax;
  }, 0);
  const totalRoomPrice = isMultiRoomMode && multiRoomSelections.length > 0
    ? multiRoomsNightlySum * Math.max(1, nights)
    : (roomPrice + singleModeExtraBedPerNight + singleModeExtraPaxPerNight) * Math.max(1, nights);
  const discount = totalRoomPrice - bookingPrice;

  // Travel Agent Commission Calculation (Auto-calculated on Confirmed bookings)
  const selectedAgentObj = travelAgents.find(a => a.id === selectedAgentId);
  const isStatusConfirmedForComm = bookingStatus === 'Confirmed' || bookingStatus === 'Checked In';
  const rawCalculatedCommission = selectedAgentId
    ? commissionType === 'percentage'
      ? Math.round((Math.max(0, bookingPrice) * Math.max(0, Number(commissionValue) || 0)) / 100)
      : Math.round(Math.max(0, Number(commissionValue) || 0))
    : 0;
  const effectiveCommissionAmount = isStatusConfirmedForComm ? rawCalculatedCommission : 0;

  // Early Check-In is evaluated on actual Check-In (not on Advance Booking)
  const earlyCheckInInfo = { isEarly: false, hoursEarly: 0, charge: 0 };
  const earlyCheckInFee = 0;

  // Live Booking Billing Preview via single calculateBill() engine
  const liveBookingCharges: BillCharge[] = [
    ...(bookingPrice > 0
      ? [
          {
            id: 'live-bkg-room',
            kind: 'room' as const,
            description: 'Room Charges',
            amount: bookingPrice,
            nights: Math.max(1, nights),
            rate: r2(bookingPrice / Math.max(1, nights)),
            roomNumber: selectedRoomNumber || '101',
          },
        ]
      : []),
    ...tickedServices.map((s, idx) => ({
      id: `live-bkg-svc-${s.id || idx}`,
      kind: 'service' as const,
      description: String(s.serviceName || 'Service'),
      amount: serviceAmountOf(s),
      roomNumber: selectedRoomNumber || '101',
    })),
    ...keptHallServices.map((s) => ({
      id: `live-bkg-${s.serviceId}`,
      kind: 'service' as const,
      description: String(s.serviceName || 'Banquet'),
      amount: Number(s.amount) || 0,
      roomNumber: selectedRoomNumber || '101',
    })),
    ...(earlyCheckInFee > 0
      ? [
          {
            id: 'live-bkg-early',
            kind: 'early_checkin' as const,
            description: 'Early Check-In',
            amount: earlyCheckInFee,
            roomNumber: selectedRoomNumber || '101',
          },
        ]
      : []),
  ];
  const liveBookingBill = calculateBill({
    charges: liveBookingCharges,
    payments:
      advanceAmount > 0
        ? [{ id: 'live-bkg-adv', amount: advanceAmount, method: paymentMethod }]
        : [],
    gstEnabled: bookingGstMode !== 'non_gst' && bookingGstRate > 0,
    settings: {
      ...billSettings,
      roomGstRate: bookingGstMode === 'non_gst' ? 0 : bookingGstRate,
      foodGstRate: bookingGstMode === 'non_gst' ? 0 : billSettings.foodGstRate || bookingGstRate,
      roomRateIncludesGst: bookingGstMode === 'including_gst',
    },
  });
  const calculatedBookingGst = liveBookingBill.totalTax;
  const totalPayableWithGst = liveBookingBill.grandTotal;
  const pendingAmount = liveBookingBill.balance;

  const computeAutoPriceForStay = (
    rate: number,
    nightsCount: number,
    adultsVal: number = Number(adults) || 1,
    childrenVal: number = Number(children) || 0,
    rmObj?: Room,
    extraBedActive: boolean = hasExtraBed,
    exBedCnt: number = extraBedCount,
    exBedRt: number = extraBedRate
  ) => {
    const targetRoom = rmObj || activeMatchedRoom;
    const baseOcc = Number(targetRoom?.baseOccupancy) > 0 ? Number(targetRoom.baseOccupancy) : 2;
    const extraPaxFee = Number(targetRoom?.extraPersonCharge) > 0 ? Number(targetRoom.extraPersonCharge) : 500;
    const totalOcc = Math.max(1, (Number(adultsVal) || 1) + (Number(childrenVal) || 0));
    const extraPaxCount = Math.max(0, totalOcc - baseOcc);
    const extraPaxTotal = extraPaxCount * extraPaxFee;
    const exBedTotal = extraBedActive ? Math.max(1, Number(exBedCnt) || 1) * (Number(exBedRt) || 0) : 0;
    return (rate + exBedTotal + extraPaxTotal) * Math.max(1, nightsCount);
  };

  // Renew Price: restore standard rates from catalog (Point 6)

  return {
    ...model,
    computeAutoPriceForStay, activeMatchedRoom, totalPayableWithGst, earlyCheckInInfo, earlyCheckInFee,
    discount, singleModeExtraPaxPerNight, calculatedBookingGst, selectedAgentObj,
    effectiveCommissionAmount, handleGenerateOrViewInvoice, isStatusConfirmedForComm,
    rawCalculatedCommission, pendingAmount, handleCreateSeparateInvoiceFromViewing,
  };
}
