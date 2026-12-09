import { Booking, Invoice } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { buildGuestGrcHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import type { createCheckoutAction } from '../utils/createCheckoutAction';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function createInvoiceActions(model: ReturnType<typeof createCheckoutAction>) {
  const {
    checkins, hotelSettings, invoices, setPreviewInvoice, rooms, onUpdateInvoices, onAddAuditLog,
    previewInvoice, setBookingToDelete, bookingToDelete, onUpdateBookings, bookings, onUpdateRooms,
    onUpdateCheckins, onMoveToDeletedFolder,
  } = model;

  const handlePrintCard = (booking: Booking) => {
    const linkedChk = checkins.find(c => c.id === booking.id) || null;
    openPrintWindow(
      buildGuestGrcHtml({
        booking,
        checkin: linkedChk,
        hotelSettings,
      }),
      true
    );
  };

  const configuredDefaultGst = hotelSettings?.isGstEnabled === false ? 0 : Number(hotelSettings?.defaultGstRate ?? 5);
  const configuredGstSlabs = Array.from(
    new Set([
      0,
      ...(Array.isArray(hotelSettings?.gstSlabs) && hotelSettings!.gstSlabs!.length > 0
        ? hotelSettings!.gstSlabs!
        : [0, 5, 12, 18]),
      configuredDefaultGst
    ])
  ).sort((a, b) => a - b);

  const handleGenerateOrViewInvoiceForBooking = (b: Booking) => {
    const existing = invoices?.find(inv => inv.bookingId === b.id);
    if (existing) {
      setPreviewInvoice(existing);
      return;
    }

    // Auto-generate invoice using dynamic GST rate from booking, check-in, or Hotel Settings
    const linkedCheckin = checkins.find(c => c.id === b.id);
    const nights = b.nights || 1;
    const roomRate = rooms.find(r => r.category === b.roomType || r.number === b.roomNumber)?.rate || 2000;
    const roomCharges = b.bookingAmount || (roomRate * nights);
    const extraBedCharges = b.hasExtraBed ? ((b.extraBedCount || 1) * (b.extraBedRate || 500) * nights) : 0;
    const subtotal = roomCharges + extraBedCharges;
    const gstRate = b.gstRate ?? linkedCheckin?.gstRate ?? configuredDefaultGst;
    const gst = gstRate > 0 ? parseFloat((subtotal * (gstRate / 100)).toFixed(2)) : 0;
    const finalAmount = parseFloat((subtotal + gst).toFixed(2));
    const advancePaid = b.advanceAmount || 0;
    const pendingAmount = Math.max(0, parseFloat((finalAmount - advancePaid).toFixed(2)));
    const isPaid = pendingAmount <= 0;

    const count = (invoices?.length || 0) + 1;
    const invoiceNum = `INV-${new Date().getFullYear()}-${String(count).padStart(4, '0')}`;
    const newInvoice: Invoice = {
      id: `INV-${Date.now()}`,
      invoiceNumber: invoiceNum,
      bookingId: b.id,
      guestName: b.guestName,
      guestMobile: b.mobile,
      roomNumber: b.roomNumber,
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      roomCharges,
      foodCharges: 0,
      waterCharges: 0,
      otherCharges: 0,
      extraBedCharges,
      extraBedCount: b.extraBedCount || 0,
      extraBedRate: b.extraBedRate || 500,
      isGroupCheckIn: b.isGroupCheckIn,
      groupBookingId: b.groupBookingId,
      bookedRooms: b.bookedRooms,
      subtotal,
      gst,
      discount: 0,
      finalAmount,
      advancePaid,
      pendingAmount,
      paymentMethod: b.paymentMethod,
      invoiceType: 'Booking Invoice',
      dateCreated: getTodayIst(),
      isPaid,
      gstRate,
      notes: `Invoice generated for booking ID ${b.id}`
    };

    if (onUpdateInvoices) {
      onUpdateInvoices([...(invoices || []), newInvoice]);
    }
    if (onAddAuditLog) {
      onAddAuditLog('Invoice Generated', `Generated ${newInvoice.invoiceType} (${invoiceNum}) for Booking ${b.id} (${b.guestName}). Total: ₹${finalAmount}`);
    }
    setPreviewInvoice(newInvoice);
  };

  const handleChangePreviewInvoiceGst = (newRate: number) => {
    const cleanRate = Math.max(0, Math.min(100, Number(newRate) || 0));
    if (!previewInvoice) return;
    const sub = Number(previewInvoice.subtotal || previewInvoice.roomCharges || 0);
    const disc = Number(previewInvoice.discount || 0);
    const newGst = cleanRate > 0 ? parseFloat((sub * (cleanRate / 100)).toFixed(2)) : 0;
    const newFinal = parseFloat((sub + newGst - disc).toFixed(2));
    const adv = Number(previewInvoice.advancePaid || 0);
    const newPending = Math.max(0, parseFloat((newFinal - adv).toFixed(2)));
    const updatedInv: Invoice = {
      ...previewInvoice,
      gstRate: cleanRate,
      gst: newGst,
      finalAmount: newFinal,
      pendingAmount: newPending,
      isPaid: newPending <= 0
    };
    setPreviewInvoice(updatedInv);
    if (onUpdateInvoices && invoices) {
      onUpdateInvoices(invoices.map(inv => inv.id === previewInvoice.id ? updatedInv : inv));
    }
    showToast(`GST updated to ${cleanRate}% (₹${newGst.toLocaleString()}). Total: ₹${newFinal.toLocaleString()}`, 'success');
  };

  const handleChangePreviewInvoiceGstAmount = (newAmount: number) => {
    const cleanGst = Math.max(0, parseFloat(String(newAmount)) || 0);
    if (!previewInvoice) return;
    const sub = Number(previewInvoice.subtotal || previewInvoice.roomCharges || 0);
    const disc = Number(previewInvoice.discount || 0);
    const computedRate = sub > 0 ? parseFloat(((cleanGst / sub) * 100).toFixed(2)) : 0;
    const newFinal = parseFloat((sub + cleanGst - disc).toFixed(2));
    const adv = Number(previewInvoice.advancePaid || 0);
    const newPending = Math.max(0, parseFloat((newFinal - adv).toFixed(2)));
    const updatedInv: Invoice = {
      ...previewInvoice,
      gstRate: computedRate,
      gst: cleanGst,
      finalAmount: newFinal,
      pendingAmount: newPending,
      isPaid: newPending <= 0
    };
    setPreviewInvoice(updatedInv);
    if (onUpdateInvoices && invoices) {
      onUpdateInvoices(invoices.map(inv => inv.id === previewInvoice.id ? updatedInv : inv));
    }
  };

  const handleDeleteBooking = (booking: Booking) => {
    setBookingToDelete(booking);
  };

  const confirmDeleteBooking = () => {
    if (!bookingToDelete) return;
    
    // Remove from bookings list
    if (onUpdateBookings) {
      const updatedBkgs = bookings.filter(b => b.id !== bookingToDelete.id);
      onUpdateBookings(updatedBkgs);
    }
    
    // Also release room if the booking was Checked In or Reserved
    if (onUpdateRooms) {
      const roomNum = bookingToDelete.roomNumber;
      const roomObj = rooms.find(r => r.number === roomNum);
      if (roomObj && (roomObj.status === 'Occupied' || roomObj.status === 'Reserved')) {
        const updatedRooms = rooms.map(r => 
          r.number === roomNum ? { ...r, status: 'Available' as const, cleaningStatus: 'Clean' as const } : r
        );
        onUpdateRooms(updatedRooms);
      }
    }

    // Filter checkins if any associated
    if (onUpdateCheckins) {
      const updatedCheckins = checkins.filter(c => c.id !== bookingToDelete.id);
      onUpdateCheckins(updatedCheckins);
    }

    // Move to Deleted Folder to ensure zero permanent data loss
    if (onMoveToDeletedFolder) {
      onMoveToDeletedFolder({
        itemType: 'Booking',
        itemId: bookingToDelete.id,
        title: `Booking #${bookingToDelete.id} (${bookingToDelete.roomType} - Room ${bookingToDelete.roomNumber || 'Auto'})`,
        guestName: bookingToDelete.guestName,
        roomNumber: bookingToDelete.roomNumber,
        amount: bookingToDelete.bookingAmount,
        reason: 'User deleted from Dashboard / Today Bookings',
        data: bookingToDelete
      });
    }

    if (onAddAuditLog) {
      onAddAuditLog('Booking Moved to Deleted Folder', `Booking ID ${bookingToDelete.id} for guest ${bookingToDelete.guestName} moved to Deleted Folder. Retained safely.`);
    }

    setBookingToDelete(null);
  };

  // --- ROOM UPGRADE HANDLERS ---

  return {
    ...model,
    handleGenerateOrViewInvoiceForBooking, handlePrintCard, handleDeleteBooking, configuredDefaultGst,
    handleChangePreviewInvoiceGst, confirmDeleteBooking,
  };
}
