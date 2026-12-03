import { Booking, GuestCheckIn, ExtraCharge, RoomUpgradeRecord, RoomStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { createInvoiceActions } from '../utils/createInvoiceActions';

export function createRoomUpgradeActions(model: ReturnType<typeof createInvoiceActions>) {
  const {
    setSelectedUpgradeBooking, checkins, setSelectedUpgradeCheckIn, rooms, setTargetRoomNumber,
    setUpgradeReason, setOverrideUpgradeCharge, setIsUpgradeModalOpen, selectedUpgradeBooking,
    targetRoomNumber, selectedUpgradeCheckIn, overrideUpgradeCharge, onUpdateRooms, verifierName,
    upgradeReason, onUpdateBookings, bookings, getBookingAmountVal, onUpdateCheckins, onAddAuditLog,
    setUpgradeSuccessToast, setSelectedGuestDetails, isBookingAdvance, liveTodayStr, searchQuery,
    dateFilterType, yesterdayStr, filterSingleDate, currentMonthPrefix, filterStartDate, filterEndDate,
    getBookingStatusText, statusFilter, categoryFilter, isBookingCheckedIn, isBookingCheckedOut,
  } = model;

  const handleOpenUpgradeModal = (b: Booking) => {
    setSelectedUpgradeBooking(b);
    const existingCheckin = checkins.find(c => c.id === b.id || (c.roomNumber === b.roomNumber && c.checkInDate === b.checkInDate));
    setSelectedUpgradeCheckIn(existingCheckin || null);
    
    // Find first available room that isn't the current room
    const availRooms = rooms.filter(r => r.status === 'Available' && r.number !== b.roomNumber);
    if (availRooms.length > 0) {
      setTargetRoomNumber(availRooms[0].number);
    } else {
      setTargetRoomNumber('');
    }
    setUpgradeReason('Guest requested room upgrade / relocation');
    setOverrideUpgradeCharge('');
    setIsUpgradeModalOpen(true);
  };

  const getUpgradeCalculationDetails = () => {
    if (!selectedUpgradeBooking) {
      return { remainingNights: 0, totalStayNights: 0, elapsedDays: 0, oldRoomRate: 0, newRoomRate: 0, rateDiffPerNight: 0, totalCalculatedCharge: 0, oldRoom: null, newRoom: null };
    }
    
    const b = selectedUpgradeBooking;
    const oldRoom = rooms.find(r => r.number === b.roomNumber) || null;
    const newRoom = rooms.find(r => r.number === targetRoomNumber) || null;
    
    const oldRoomRate = oldRoom?.rate || selectedUpgradeCheckIn?.roomRate || 2500;
    const newRoomRate = newRoom?.rate || 0;
    
    // Calculate remaining nights
    const sysNow = new Date();
    const todayYMD = sysNow.getFullYear() + '-' + String(sysNow.getMonth() + 1).padStart(2, '0') + '-' + String(sysNow.getDate()).padStart(2, '0');
    
    const checkInDate = b.checkInDate || todayYMD;
    const checkOutDate = b.checkOutDate || todayYMD;
    
    const d1 = new Date(checkInDate);
    const d2 = new Date(checkOutDate);
    const dNow = new Date(todayYMD);
    
    const totalStayNights = Math.max(1, Math.ceil(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 3600 * 24)));
    
    let elapsedDays = Math.floor((dNow.getTime() - d1.getTime()) / (1000 * 3600 * 24));
    if (elapsedDays < 0) elapsedDays = 0;
    
    let remainingNights = totalStayNights - elapsedDays;
    if (remainingNights < 1) remainingNights = 1;
    
    const rateDiffPerNight = Math.max(0, newRoomRate - oldRoomRate);
    const totalCalculatedCharge = rateDiffPerNight * remainingNights;
    
    return {
      remainingNights,
      totalStayNights,
      elapsedDays,
      oldRoomRate,
      newRoomRate,
      rateDiffPerNight,
      totalCalculatedCharge,
      oldRoom,
      newRoom
    };
  };

  const handleConfirmUpgrade = () => {
    if (!selectedUpgradeBooking || !targetRoomNumber) return;
    
    const b = selectedUpgradeBooking;
    const { remainingNights, oldRoomRate, newRoomRate, rateDiffPerNight, totalCalculatedCharge, oldRoom, newRoom } = getUpgradeCalculationDetails();
    
    if (!newRoom) {
      showToast('Please select a valid destination room for the upgrade.', 'warning');
      return;
    }
    
    const finalUpgradeCharge = overrideUpgradeCharge !== '' && !isNaN(Number(overrideUpgradeCharge))
      ? Number(overrideUpgradeCharge)
      : totalCalculatedCharge;
      
    const oldRoomNumber = b.roomNumber;
    const oldCategory = b.roomType || oldRoom?.category || 'Standard';
    const newRoomNumber = newRoom.number;
    const newCategory = newRoom.category;
    
    // 1. Update Room Statuses
    if (onUpdateRooms) {
      const updatedRooms = rooms.map(r => {
        if (r.number === oldRoomNumber) {
          return { ...r, status: 'Dirty' as RoomStatus, cleaningStatus: 'Dirty' as any };
        }
        if (r.number === newRoomNumber) {
          return { ...r, status: 'Occupied' as RoomStatus };
        }
        return r;
      });
      onUpdateRooms(updatedRooms);
    }
    
    // 2. Create Upgrade History Record
    const upgradeRecord: RoomUpgradeRecord = {
      id: `UPG-${Date.now()}`,
      bookingId: b.id,
      guestName: b.guestName,
      oldRoomNumber,
      oldRoomCategory: oldCategory,
      oldRoomRate,
      newRoomNumber,
      newRoomCategory: newCategory,
      newRoomRate,
      remainingNights,
      rateDifferencePerNight: rateDiffPerNight,
      totalUpgradeCharge: finalUpgradeCharge,
      upgradedAt: new Date().toISOString(),
      upgradedBy: verifierName || 'Front Desk Reception',
      reason: upgradeReason || 'Guest Requested Upgrade'
    };
    
    // 3. Update Booking Record (keep same booking ID!)
    if (onUpdateBookings) {
      const updatedBookings = bookings.map(item => {
        if (item.id === b.id) {
          const prevHistory = item.upgradeHistory || [];
          const currentBVal = item.bookingAmount ?? getBookingAmountVal(item);
          return {
            ...item,
            roomNumber: newRoomNumber,
            roomType: newCategory,
            bookingAmount: currentBVal + finalUpgradeCharge,
            upgradeHistory: [...prevHistory, upgradeRecord]
          };
        }
        return item;
      });
      onUpdateBookings(updatedBookings);
    }
    
    // 4. Update CheckIn Record
    if (onUpdateCheckins) {
      const updatedCheckins = checkins.map(item => {
        if (item.id === b.id || (item.guestName === b.guestName && item.checkInDate === b.checkInDate)) {
          const prevHistory = item.upgradeHistory || [];
          const prevExtraCharges = item.extraCharges || [];
          
          const newExtraCharge: ExtraCharge = {
            id: `EC-UPG-${Date.now()}`,
            category: 'Upgrade',
            description: `Room Upgrade: #${oldRoomNumber} (${oldCategory}) → #${newRoomNumber} (${newCategory}) for ${remainingNights} remaining night(s) @ +₹${rateDiffPerNight}/night`,
            amount: finalUpgradeCharge,
            dateTime: new Date().toISOString()
          };
          
          return {
            ...item,
            roomNumber: newRoomNumber,
            roomRate: newRoomRate,
            totalAmount: (item.totalAmount || 0) + finalUpgradeCharge,
            pendingAmount: (item.pendingAmount || 0) + finalUpgradeCharge,
            extraCharges: [...prevExtraCharges, newExtraCharge],
            upgradeHistory: [...prevHistory, upgradeRecord]
          };
        }
        return item;
      });
      onUpdateCheckins(updatedCheckins);
    }
    
    // 5. Audit log
    if (onAddAuditLog) {
      onAddAuditLog(
        'Room Upgrade',
        `Moved guest ${b.guestName} (Booking ID: ${b.id}) from Room ${oldRoomNumber} (${oldCategory}) to Room ${newRoomNumber} (${newCategory}). Added rate difference of ₹${finalUpgradeCharge} for ${remainingNights} remaining night(s). Reason: ${upgradeReason}`
      );
    }
    
    setUpgradeSuccessToast(`Room upgraded successfully! ${b.guestName} moved from Room ${oldRoomNumber} to Room ${newRoomNumber}. Added ₹${finalUpgradeCharge} to existing bill.`);
    setIsUpgradeModalOpen(false);
    setSelectedUpgradeBooking(null);
    setSelectedUpgradeCheckIn(null);
    
    setTimeout(() => {
      setUpgradeSuccessToast(null);
    }, 6000);
  };

  // View Modal routines
  const openGuestDetailsByBooking = (booking: Booking) => {
    const record = checkins.find(c => c.id === booking.id || c.roomNumber === booking.roomNumber);
    if (record) {
      setSelectedGuestDetails(record);
    } else {
      const tempDetails: GuestCheckIn = {
        id: booking.id,
        guestName: booking.guestName,
        mobile: booking.mobile,
        aadhaarNumber: booking.aadhaarNumber,
        nationality: booking.nationality || 'Indian',
        address: booking.address,
        city: 'City',
        state: 'State',
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        numGuests: booking.adults + booking.children,
        roomNumber: booking.roomNumber,
        roomRate: rooms.find(r => r.number === booking.roomNumber)?.rate || 2500,
        hasExtraPerson: Boolean((booking as any).hasExtraPerson || Number((booking as any).extraPersonChargeApplied || 0) > 0),
        extraPersonCount: Number((booking as any).extraPersonCount || 0) || undefined,
        extraPersonRate: Number((booking as any).extraPersonRate || 0) || undefined,
        extraPersonNights: Number((booking as any).extraPersonNights || booking.nights || 1) || undefined,
        extraPersonChargeApplied: Number((booking as any).extraPersonChargeApplied || 0) || undefined,
        totalAmount: getBookingAmountVal(booking),
        advanceAmount: booking.advanceAmount,
        cashAmountPaid: booking.paymentMethod === 'Cash' ? booking.advanceAmount : 0,
        onlineAmountPaid: booking.paymentMethod !== 'Cash' ? booking.advanceAmount : 0,
        pendingAmount: Math.max(0, getBookingAmountVal(booking) - booking.advanceAmount),
        dateTime: booking.checkInDate + 'T14:00:00'
      };
      setSelectedGuestDetails(tempDetails);
    }
  };

  // MASTER BOOKINGS LIST DATA — Dynamic Date-Wise Filter & Scope Control
  const futureAdvanceCount = bookings.filter(
    b => isBookingAdvance(b) && Boolean(b.checkInDate && b.checkInDate > liveTodayStr)
  ).length;

  const masterBookingsList = bookings.filter(b => {
    if (searchQuery.trim().length > 0) return true;
    if (dateFilterType === 'All') return true;
    const bDate = b.checkInDate || (b as any).date || '';
    if (dateFilterType === 'Today') {
      return (
        bDate === liveTodayStr ||
        (b.checkInDate && b.checkInDate <= liveTodayStr && (!b.checkOutDate || b.checkOutDate >= liveTodayStr) && (b.isCheckedIn || b.status === 'Confirmed' || b.status === 'Advance'))
      );
    }
    if (dateFilterType === 'Yesterday') {
      return bDate === yesterdayStr;
    }
    if (dateFilterType === 'Date') {
      return bDate === filterSingleDate;
    }
    if (dateFilterType === 'This Month') {
      return bDate.startsWith(currentMonthPrefix);
    }
    if (dateFilterType === 'Range') {
      return (!filterStartDate || bDate >= filterStartDate) && (!filterEndDate || bDate <= filterEndDate);
    }
    return true;
  });

  // Filter lists based on inputs
  const filteredBookings = masterBookingsList.filter(b => {
    // 1. Search filter (ID, Guest Name, Mobile, Room Number)
    const matchSearch = 
      b.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.mobile.includes(searchQuery) ||
      b.roomNumber.includes(searchQuery);

    // 2. Status Badge Filter
    const statusText = getBookingStatusText(b);
    const matchStatus = statusFilter === 'All' || statusText === statusFilter;

    // 3. Room Category Filter
    const matchCategory = categoryFilter === 'All' || b.roomType === categoryFilter;

    return matchSearch && matchStatus && matchCategory;
  });

  // Calculate high-level metrics for standard visual headers
  const countAdvance = masterBookingsList.filter(b => isBookingAdvance(b)).length;
  const countCheckedIn = masterBookingsList.filter(b => isBookingCheckedIn(b)).length;
  const countCheckedOut = masterBookingsList.filter(b => isBookingCheckedOut(b)).length;
  const countCancelled = masterBookingsList.filter(b => b.status === 'Cancelled').length;

  return {
    ...model,
    masterBookingsList, countAdvance, countCheckedIn, countCheckedOut, countCancelled, filteredBookings,
    openGuestDetailsByBooking, handleOpenUpgradeModal, getUpgradeCalculationDetails, handleConfirmUpgrade,
  };
}
