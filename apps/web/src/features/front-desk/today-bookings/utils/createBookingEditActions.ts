import { Booking, GuestCheckIn, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { calculateBill, normalizeBillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import type { useTodayBookings } from '../hooks/useTodayBookings';

export function createBookingEditActions(model: ReturnType<typeof useTodayBookings>) {
  const {
    rooms, getBookingAmountVal, setSelectedEditBooking, setEditForm, todayStr, setIsEditModalOpen,
    selectedEditBooking, editForm, calcNights, onUpdateBookings, bookings, checkins, onUpdateCheckins,
    onUpdateRooms, setSelectedCheckInBooking, setCheckInForm, setIsCheckInModalOpen,
    selectedCheckInBooking, checkInForm, hotelSettings, onUpdateInvoices, onAddAuditLog,
  } = model;

  const handleOpenEditModal = (b: Booking) => {
    const room = rooms.find(r => r.number === b.roomNumber);
    const calculatedRate = room ? room.rate : 2500;
    const totalAmt = getBookingAmountVal(b);
    
    setSelectedEditBooking(b);
    setEditForm({
      guestName: b.guestName || '',
      mobile: b.mobile || '',
      aadhaarNumber: b.aadhaarNumber || '',
      address: b.address || '',
      roomNumber: b.roomNumber || '',
      roomType: b.roomType || (room ? room.category : 'Standard'),
      checkInDate: b.checkInDate || todayStr,
      checkOutDate: b.checkOutDate || todayStr,
      advanceAmount: b.advanceAmount || 0,
      bookingAmount: totalAmt,
      bookingSource: b.bookingSource || 'Walk-in',
      paymentMethod: b.paymentMethod || 'Cash',
      status: b.status || 'Confirmed',
      email: b.email || '',
      adults: b.adults || 1,
      children: b.children || 0,
      notes: b.notes || '',
      transactionId: b.transactionId || '',
      paymentStatus: b.paymentStatus || (b.advanceAmount === 0 ? 'Unpaid' : 'Partially Paid')
    });
    setIsEditModalOpen(true);
  };

  // Save modified values to PMS database state
  const handleSaveEditForm = () => {
    if (!selectedEditBooking) return;
    if (!editForm.guestName.trim()) {
      showToast('Guest Name is required', 'warning');
      return;
    }
    if (!editForm.mobile.trim()) {
      showToast('Mobile Number is required', 'warning');
      return;
    }
    if (!editForm.roomNumber) {
      showToast('Please assign a room', 'warning');
      return;
    }

    const calculatedNights = calcNights(editForm.checkInDate, editForm.checkOutDate);

    // 1. Create modified booking
    const updatedBooking: Booking = {
      ...selectedEditBooking,
      guestName: editForm.guestName,
      mobile: editForm.mobile,
      aadhaarNumber: editForm.aadhaarNumber,
      address: editForm.address,
      roomNumber: editForm.roomNumber,
      roomType: editForm.roomType,
      checkInDate: editForm.checkInDate,
      checkOutDate: editForm.checkOutDate,
      nights: calculatedNights,
      advanceAmount: Number(editForm.advanceAmount),
      bookingSource: editForm.bookingSource,
      paymentMethod: editForm.paymentMethod,
      status: editForm.status,
      email: editForm.email,
      adults: Number(editForm.adults),
      children: Number(editForm.children),
      notes: editForm.notes,
      transactionId: editForm.transactionId || undefined,
      paymentStatus: editForm.paymentStatus
    };

    // 2. Propagate Booking updates to parent state
    if (onUpdateBookings) {
      const newBookingsList = bookings.map(b => b.id === selectedEditBooking.id ? updatedBooking : b);
      onUpdateBookings(newBookingsList);
    }

    // 3. Propagate Check-In profile updates if they are checked-in
    const matchingCheckinIdx = checkins.findIndex(c => c.id === selectedEditBooking.id);
    if (matchingCheckinIdx !== -1 && onUpdateCheckins) {
      const originalCheckin = checkins[matchingCheckinIdx];
      const updatedCheckin: GuestCheckIn = {
        ...originalCheckin,
        guestName: editForm.guestName,
        mobile: editForm.mobile,
        aadhaarNumber: editForm.aadhaarNumber,
        address: editForm.address,
        roomNumber: editForm.roomNumber,
        checkInDate: editForm.checkInDate,
        checkOutDate: editForm.checkOutDate,
        advanceAmount: Number(editForm.advanceAmount),
        numGuests: Number(editForm.adults) + Number(editForm.children),
        totalAmount: Number(editForm.bookingAmount),
        pendingAmount: Math.max(0, Number(editForm.bookingAmount) - Number(editForm.advanceAmount)),
        roomRate: rooms.find(r => r.number === editForm.roomNumber)?.rate || originalCheckin.roomRate,
      };
      
      const newCheckinsList = [...checkins];
      newCheckinsList[matchingCheckinIdx] = updatedCheckin;
      onUpdateCheckins(newCheckinsList);
    }

    // 4. Update Room status if assigned room is modified
    if (onUpdateRooms && editForm.roomNumber !== selectedEditBooking.roomNumber) {
      const oldRoomNum = selectedEditBooking.roomNumber;
      const newRoomNum = editForm.roomNumber;

      const newRoomsList = rooms.map(r => {
        if (r.number === oldRoomNum) {
          return { ...r, status: 'Available' as const };
        }
        if (r.number === newRoomNum) {
          return { 
            ...r, 
            status: selectedEditBooking.isCheckedIn ? ('Occupied' as const) : ('Reserved' as const) 
          };
        }
        return r;
      });
      onUpdateRooms(newRoomsList);
    }

    setIsEditModalOpen(false);
    setSelectedEditBooking(null);
  };

  // --- WORKFLOW BUSINESS HANDLERS ---

  // Initiate Express Check-In Confirmation
  const handleInitiateExpressCheckIn = (booking: Booking) => {
    setSelectedCheckInBooking(booking);
    setCheckInForm({
      idType: 'Aadhaar',
      idNumber: booking.aadhaarNumber || '',
      address: booking.address || '',
      city: 'Bhubaneswar',
      state: 'Odisha',
      nationality: booking.nationality || 'Indian',
      country: 'India',
      companyName: booking.companyName || '',
      gstNumber: booking.gstNumber || ''
    });
    setIsCheckInModalOpen(true);
  };

  // Perform Express Check-In and convert booking into active stay
  const handleConfirmExpressCheckIn = async () => {
    if (!selectedCheckInBooking) return;
    if (!checkInForm.idNumber.trim()) {
      showToast('Government ID Proof Number is required to check in the guest.', 'warning');
      return;
    }

    const booking = selectedCheckInBooking;
    const room = rooms.find(r => r.number === booking.roomNumber);
    const stayNights = Math.max(1, Number(booking.nights) || 1);
    const bookingSub = Number((booking as any).roomSubtotal ?? booking.bookingAmount ?? 0);
    const standardRate = bookingSub > 0 ? r2(bookingSub / stayNights) : (room ? room.rate : 2500);
    const totalRoomAmount = bookingSub > 0 ? r2(bookingSub) : r2(standardRate * stayNights);

    const isNcBkg = Boolean((booking as any).isNc);
    const baseSettings = normalizeBillSettings(hotelSettings);
    const resolvedGstRate = isNcBkg || (booking as any).isWithoutGst === true
      ? 0
      : booking.gstRate !== undefined && Number.isFinite(Number(booking.gstRate))
      ? Number(booking.gstRate)
      : hotelSettings?.isGstEnabled === false
      ? 0
      : baseSettings.roomGstRate;
    const gstEnabled = resolvedGstRate > 0;
    const inclGst = Boolean((booking as any).roomRateIncludesGst ?? hotelSettings?.roomRateIncludesGst);
    const calcDiscount = Math.max(0, r2(Number((booking as any).discountAmount ?? (booking as any).discount ?? 0)));

    const expressBill = calculateBill({
      charges: isNcBkg
        ? []
        : [
            {
              id: `room-${booking.id}`,
              kind: 'room',
              description: 'Room Charges',
              amount: totalRoomAmount,
              rate: standardRate,
              nights: stayNights,
              roomNumber: booking.roomNumber,
            },
          ],
      payments: [],
      discount: isNcBkg ? 0 : calcDiscount,
      gstEnabled,
      settings: {
        ...baseSettings,
        roomGstRate: resolvedGstRate,
        roomRateIncludesGst: inclGst,
      },
    });
    const gstPercent = gstEnabled ? resolvedGstRate : 0;
    const gstTax = expressBill.totalTax;
    const finalAmount = expressBill.grandTotal;

    const initialPayments: PaymentRecord[] = [];
    const existingBkgPays: any[] = Array.isArray((booking as any).paymentHistory)
      ? (booking as any).paymentHistory
      : Array.isArray((booking as any).payments)
      ? (booking as any).payments
      : [];
    if (existingBkgPays.length > 0 && !isNcBkg) {
      existingBkgPays.forEach((p, idx) => {
        const amt = r2(Number(p?.amount) || 0);
        if (amt <= 0) return;
        initialPayments.push({
          id: p.id || `PAY-${booking.id}-adv-${idx + 1}`,
          amount: amt,
          paymentMethod: (p.paymentMethod || p.method || booking.paymentMethod || 'Cash') as any,
          paymentType: 'Advance Deposit',
          dateTime: p.dateTime || `${p.date || getTodayIst()}T12:00:00`,
          notes: p.notes || 'Advance deposit carried forward during check-in',
        });
      });
    } else if (!isNcBkg && Number(booking.advanceAmount) > 0) {
      initialPayments.push({
        id: `PAY-${booking.id}-adv`,
        amount: r2(booking.advanceAmount),
        paymentMethod: booking.paymentMethod,
        paymentType: 'Advance Deposit',
        dateTime: new Date().toISOString(),
        notes: 'Advance deposit during check-in'
      });
    }
    const advTotalPaid = r2(initialPayments.reduce((s, p) => s + Number(p.amount || 0), 0));
    const advCashPaid = r2(
      initialPayments
        .filter(p => String(p.paymentMethod || '').toLowerCase() === 'cash')
        .reduce((s, p) => s + Number(p.amount || 0), 0)
    );
    const advOnlinePaid = r2(Math.max(0, advTotalPaid - advCashPaid));

    const newCheckIn: GuestCheckIn = {
      id: booking.id,
      hotelId: booking.hotelId || hotelSettings?.id,
      bookingId: booking.id,
      guestName: booking.guestName,
      mobile: booking.mobile,
      alternateMobile: booking.alternateMobile || undefined,
      aadhaarNumber: checkInForm.idType === 'Aadhaar' ? checkInForm.idNumber : '',
      passportNumber: checkInForm.idType === 'Passport' ? checkInForm.idNumber : '',
      nationality: checkInForm.nationality,
      address: `${checkInForm.address}, ${checkInForm.city}, ${checkInForm.state}, ${checkInForm.country}`,
      city: checkInForm.city,
      state: checkInForm.state,
      country: checkInForm.country,
      idType: checkInForm.idType,
      idNumber: checkInForm.idNumber,
      companyName: checkInForm.companyName || undefined,
      gstNumber: checkInForm.gstNumber || undefined,
      depositBalance: 0,
      payments: initialPayments,
      extraCharges: [],
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      nights: stayNights,
      numGuests: booking.adults + booking.children,
      roomNumber: booking.roomNumber,
      roomRate: isNcBkg ? 0 : standardRate,
      discount: isNcBkg ? 0 : calcDiscount,
      discountAmount: isNcBkg ? 0 : calcDiscount,
      gstRate: gstPercent,
      gstAmount: gstTax,
      isWithoutGst: !gstEnabled || isNcBkg,
      roomRateIncludesGst: inclGst,
      ...(isNcBkg ? { isNc: true } : {}),
      totalAmount: finalAmount,
      advanceAmount: advTotalPaid,
      cashAmountPaid: advCashPaid,
      onlineAmountPaid: advOnlinePaid,
      pendingAmount: Math.max(0, r2(finalAmount - advTotalPaid)),
      dateTime: new Date().toISOString(),
      secondaryGuests: [],
      bookedRooms: Array.isArray((booking as any).bookedRooms) && (booking as any).bookedRooms.length > 0
        ? (booking as any).bookedRooms
        : [
            {
              roomNumber: booking.roomNumber,
              category: booking.roomType,
              rate: isNcBkg ? 0 : standardRate,
              originalRate: isNcBkg ? 0 : standardRate,
              discountAmountOfRoom: 0,
              guestsCount: booking.adults + booking.children,
              extraGuestsCount: 0,
              extraPersonChargeApplied: 0,
              totalRoomAmount: finalAmount
            }
          ],
      checkedInBy: 'Reception Desk'
    };

    if (hasAuthSessionToken()) {
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/stays/checkin',
          {
            hotelId: booking.hotelId || hotelSettings?.id,
            bookingId: booking.id,
            checkin: newCheckIn,
            checkInDate: booking.checkInDate,
            checkOutDate: booking.checkOutDate,
            roomRate: newCheckIn.roomRate,
            discountType: 'flat',
            discountValue: isNcBkg ? 0 : calcDiscount,
            gstMode: !gstEnabled || isNcBkg ? 'non_gst' : inclGst ? 'including_gst' : 'gst_extra',
            gstRate: gstPercent,
          },
          { idempotencyKey: generateIdempotencyKey(`express-ci-${booking.id}`) }
        );
        if (authRes?.rooms && onUpdateRooms) onUpdateRooms(authRes.rooms);
        if (authRes?.bookings && onUpdateBookings) onUpdateBookings(authRes.bookings);
        if (authRes?.checkins && onUpdateCheckins) onUpdateCheckins(authRes.checkins);
        if (authRes?.invoices && onUpdateInvoices) onUpdateInvoices(authRes.invoices);
        publishAuthoritativeStatePatch({
          hotelId: booking.hotelId || hotelSettings?.id,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode || 'upsert',
          rooms: authRes.rooms,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          invoices: authRes.invoices,
          auditLogs: authRes.auditLogs,
        });
        setIsCheckInModalOpen(false);
        setSelectedCheckInBooking(null);
        showToast(`${booking.guestName} checked in to Room ${booking.roomNumber}!`, 'success');
        return;
      } catch (err: any) {
        showToast(err?.message || 'Check-In failed on server. Please retry.', 'error');
        return;
      }
    }

    // Update Room status to Occupied
    if (onUpdateRooms) {
      const updatedRooms = rooms.map(r => 
        r.number === booking.roomNumber ? { ...r, status: 'Occupied' as const } : r
      );
      onUpdateRooms(updatedRooms);
    }

    // Update Booking status
    if (onUpdateBookings) {
      const updatedBkgs = bookings.map(b => 
        b.id === booking.id ? { ...b, isCheckedIn: true, companyName: checkInForm.companyName || undefined, gstNumber: checkInForm.gstNumber || undefined } : b
      );
      onUpdateBookings(updatedBkgs);
    }

    // Save check-in
    if (onUpdateCheckins) {
      onUpdateCheckins([...checkins, newCheckIn]);
    }

    if (onAddAuditLog) {
      onAddAuditLog('Guest Checked In', `Express check-in processed for ${booking.guestName} into Room ${booking.roomNumber}.`);
    }

    setIsCheckInModalOpen(false);
    setSelectedCheckInBooking(null);
  };

  // Open Unified Checkout & Payment Settlement Modal

  return {
    ...model,
    handleOpenEditModal, handleSaveEditForm, handleConfirmExpressCheckIn,
  };
}
