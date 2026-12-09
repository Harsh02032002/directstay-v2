import React, { useMemo } from 'react';
import { Booking, GuestCheckIn, Invoice } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { RegisteredGuest } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useGuestUserListData(ctx: any): any {
  const {
    checkins,
    bookings,
    invoices,
    hotelId,
    customGuests,
    setShowAddGuestModal,
    newGuestForm,
    setNewGuestForm,
    handleSaveCustomGuests,
    filteredGuests,
    docSearch,
    docCategoryFilter,
  } = ctx;
  const documentRecords = useMemo(() => {
    const list: Array<{
      id: string;
      guestName: string;
      mobile: string;
      roomNumber: string;
      type: 'Aadhaar Card' | 'Passport' | 'GRC' | 'Tax Invoice' | 'Driving License / ID';
      idProofNumber: string;
      date: string;
      checkInDate?: string;
      checkOutDate?: string;
      amount?: number;
      status: 'Verified' | 'Uploaded' | 'System Generated';
      details: string;
      rawCheckin?: GuestCheckIn;
      rawInvoice?: Invoice;
      rawBooking?: Booking;
    }> = [];

    // 1. Process Check-ins for GRC, Aadhaar, Passport & ID proofs
    checkins.forEach((c) => {
      const gName = c.guestName || 'Guest';
      const gMobile = c.mobile || '';
      const rm = c.roomNumber || 'Assigned';
      const cDate = c.checkInDate || '';

      // Digital Guest Registration Card (GRC)
      list.push({
        id: `grc_${c.id}`,
        guestName: gName,
        mobile: gMobile,
        roomNumber: rm,
        type: 'GRC',
        idProofNumber: c.grcNumber || `GRC-${c.id.slice(-6)}`,
        date: cDate,
        checkInDate: c.checkInDate,
        checkOutDate: c.checkOutDate,
        amount: Number(c.totalAmount || c.roomRate || 0),
        status: 'System Generated',
        details: `Digital GRC Registration Card for Room ${rm} (Stay: ${cDate} to ${c.checkOutDate || 'Open'})`,
        rawCheckin: c,
      });

      // Government Aadhaar Card
      if (c.aadhaarNumber && c.aadhaarNumber.trim()) {
        list.push({
          id: `adh_${c.id}`,
          guestName: gName,
          mobile: gMobile,
          roomNumber: rm,
          type: 'Aadhaar Card',
          idProofNumber: c.aadhaarNumber,
          date: cDate,
          checkInDate: c.checkInDate,
          status: 'Verified',
          details: `Govt. 12-Digit Aadhaar ID verified during check-in for Room ${rm}`,
          rawCheckin: c,
        });
      }

      // Foreign Passport
      if (c.passportNumber && c.passportNumber.trim()) {
        list.push({
          id: `pass_${c.id}`,
          guestName: gName,
          mobile: gMobile,
          roomNumber: rm,
          type: 'Passport',
          idProofNumber: c.passportNumber,
          date: cDate,
          checkInDate: c.checkInDate,
          status: 'Verified',
          details: `International Passport verified for Room ${rm} (${c.nationality || 'Foreign National'})`,
          rawCheckin: c,
        });
      }

      // Other Photo ID
      if (c.idProofNumber && c.idProofNumber !== c.aadhaarNumber && c.idProofNumber !== c.passportNumber) {
        list.push({
          id: `idp_${c.id}`,
          guestName: gName,
          mobile: gMobile,
          roomNumber: rm,
          type: 'Driving License / ID',
          idProofNumber: c.idProofNumber,
          date: cDate,
          checkInDate: c.checkInDate,
          status: 'Verified',
          details: `${c.idProofType || 'Govt Photo ID'} verified for Room ${rm}`,
          rawCheckin: c,
        });
      }
    });

    // 2. Process Invoices for Official GST Tax Invoices
    invoices.forEach((inv) => {
      const gName = inv.guestName || 'Guest';
      const gMobile = inv.guestMobile || '';
      const rm = inv.roomNumber || '-';
      const invNum = inv.invoiceNumber || `INV-${inv.id}`;
      const invDate = inv.date || inv.createdAt?.split('T')[0] || '';
      const invAmt = Number(inv.totalAmount ?? (inv as any).grandTotal ?? 0);

      list.push({
        id: `inv_${inv.id}`,
        guestName: gName,
        mobile: gMobile,
        roomNumber: rm,
        type: 'Tax Invoice',
        idProofNumber: invNum,
        date: invDate,
        amount: invAmt,
        status: 'System Generated',
        details: `Official GST Tax Invoice (${invNum}) • Total ₹${invAmt.toLocaleString('en-IN')}`,
        rawInvoice: inv,
      });
    });

    // 3. Process Bookings with Aadhaar/Passport that didn't check in yet
    bookings.forEach((b) => {
      const bAdh = b.aadhaarNumber?.trim();
      const bPass = b.passportNumber?.trim();
      if (bAdh && !list.some(r => r.idProofNumber === bAdh)) {
        list.push({
          id: `adh_bkg_${b.id}`,
          guestName: b.guestName,
          mobile: b.mobile,
          roomNumber: b.roomNumber || 'Pre-allocated',
          type: 'Aadhaar Card',
          idProofNumber: bAdh,
          date: b.checkInDate,
          status: 'Uploaded',
          details: `Advance Booking Govt ID for Booking #${b.bookingNo || b.id}`,
          rawBooking: b,
        });
      }
      if (bPass && !list.some(r => r.idProofNumber === bPass)) {
        list.push({
          id: `pass_bkg_${b.id}`,
          guestName: b.guestName,
          mobile: b.mobile,
          roomNumber: b.roomNumber || 'Pre-allocated',
          type: 'Passport',
          idProofNumber: bPass,
          date: b.checkInDate,
          status: 'Uploaded',
          details: `Advance Booking Passport for Booking #${b.bookingNo || b.id}`,
          rawBooking: b,
        });
      }
    });

    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return list;
  }, [checkins, invoices, bookings]);

  // Filtered Documents
  const filteredDocuments = useMemo(() => {
    let list = [...documentRecords];
    if (docCategoryFilter !== 'All') {
      list = list.filter(d => d.type === docCategoryFilter);
    }
    if (docSearch.trim()) {
      const q = docSearch.toLowerCase().trim();
      list = list.filter(d =>
        d.guestName.toLowerCase().includes(q) ||
        d.mobile.includes(q) ||
        d.roomNumber.toLowerCase().includes(q) ||
        d.idProofNumber.toLowerCase().includes(q) ||
        d.details.toLowerCase().includes(q)
      );
    }
    return list;
  }, [documentRecords, docCategoryFilter, docSearch]);

  // Handle Form Submission for Adding New Guest
  const handleAddNewGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuestForm.name.trim() || !newGuestForm.mobile.trim()) {
      showToast('Guest Name and Mobile Number are required', 'error');
      return;
    }

    const newGuest: RegisteredGuest = {
      id: `custom_gst_${Date.now()}`,
      hotelId,
      name: newGuestForm.name.trim(),
      mobile: newGuestForm.mobile.trim(),
      email: newGuestForm.email.trim(),
      nationality: newGuestForm.nationality || 'Indian',
      aadhaarNumber: newGuestForm.aadhaarNumber.trim(),
      passportNumber: newGuestForm.passportNumber.trim(),
      city: newGuestForm.city.trim(),
      state: newGuestForm.state.trim(),
      address: newGuestForm.address.trim(),
      companyName: newGuestForm.companyName.trim(),
      gstNumber: newGuestForm.gstNumber.trim(),
      isVip: newGuestForm.isVip,
      notes: newGuestForm.notes.trim(),
      totalStays: 0,
      totalSpent: 0,
      pendingBalance: 0,
      currentStatus: 'Registered',
      idVerified: Boolean(newGuestForm.aadhaarNumber.length >= 8 || newGuestForm.passportNumber),
      history: [],
      createdAt: getTodayIst()
    };

    handleSaveCustomGuests([newGuest, ...customGuests]);
    showToast(`Guest profile for ${newGuest.name} created successfully!`, 'success');

    // Reset Form
    setNewGuestForm({
      name: '',
      mobile: '',
      email: '',
      nationality: 'Indian',
      aadhaarNumber: '',
      passportNumber: '',
      city: '',
      state: '',
      address: '',
      companyName: '',
      gstNumber: '',
      isVip: false,
      notes: ''
    });
    setShowAddGuestModal(false);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredGuests.length === 0) {
      showToast('No guest records to export', 'error');
      return;
    }

    const headers = ['Guest Name', 'Mobile', 'Email', 'Nationality', 'City', 'Aadhaar / ID', 'Status', 'Total Stays', 'Total Spent (INR)', 'Last Stay Date', 'Last Room'];
    const rows = filteredGuests.map(g => [
      `"${g.name}"`,
      `"${g.mobile}"`,
      `"${g.email || ''}"`,
      `"${g.nationality || 'Indian'}"`,
      `"${g.city || ''}"`,
      `"${g.aadhaarNumber || g.passportNumber || ''}"`,
      `"${g.currentStatus}"`,
      g.totalStays,
      g.totalSpent,
      `"${g.lastStayDate || ''}"`,
      `"${g.lastRoomNumber || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DirectStay_Guests_Directory_${getTodayIst()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Guest directory exported as CSV!', 'success');
  };

  return {
    documentRecords,
    filteredDocuments,
    handleAddNewGuestSubmit,
    handleExportCSV,
  };
}
