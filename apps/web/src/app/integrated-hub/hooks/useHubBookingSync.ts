import { useRef, useState } from 'react';
import { openStandalonePosInNewTab } from '../../../features/pos/posConfigHelpers';
import { triggerBookingEmail, isValidEmailAddress } from '../../../features/notifications/bookingEmailService';
import { AuditLogEntry, BookedCategoryRequirement, BookingRecord, GuestPerson, InvoiceRecord, InvoiceScope, RoomAsset } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { type Booking } from '@directstay/shared/types/pms';
import { mapAssetToAppRoom, mapRecordToAppBooking } from '../mappers/roomAndDocMappers';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHubBookingSync(ctx: any): any {
  const {
    setActiveTab,
    setFrontDeskSubTab,
    setFinanceSubTab,
    selectedHotelId,
    hotelName,
    hotelSettings,
    currentRole,
    loggedInUser,
    onAddAuditLog,
    setSelectedBookingForCheckin,
    appRooms,
    appBookings,
    appCheckins,
    appPosOrders,
    onUpdateRooms,
    onUpdateBookings,
    onUpdateCheckins,
    setRoomSubTab,
    setHousekeepingSubTab,
    setPosSubTab,
    setReportsSubTab,
    setStaffSubTab,
    bookings,
    setBookings,
    rooms,
    setRooms,
    invoices,
    setAuditLogs,
  } = ctx;

  // Global Modals & Drawers State
  const [quickAddMode, setQuickAddMode] = useState<'reservations' | 'walkin'>('reservations');
  const [preselectedRoom, setPreselectedRoom] = useState<RoomAsset | null>(null);
  const [draftBookingSeed, setDraftBookingSeed] = useState<{
    checkInDate: string;
    checkOutDate: string;
    isOpenStay?: boolean;
    numGuests: number;
    extraBeds?: number;
    extraPersonRate?: number;
    withGst?: boolean;
    gstRate?: number;
    preselectedRoom?: RoomAsset;
    requirements?: BookedCategoryRequirement[];
    editingBooking?: BookingRecord;
  } | null>(null);

  const [selectedBookingForDrawer, setSelectedBookingForDrawer] = useState<BookingRecord | null>(null);
  const [checkInBooking, setCheckInBooking] = useState<BookingRecord | null>(null);
  const [checkoutClearanceBooking, setCheckoutClearanceBooking] = useState<BookingRecord | null>(null);
  const [paymentBooking, setPaymentBooking] = useState<BookingRecord | null>(null);
  const paymentIntentRef = useRef<{ hotelId: string; bookingId: string; key: string; timestamp: number } | null>(null);
  const closePaymentDrawer = () => {
    paymentIntentRef.current = null;
    setPaymentBooking(null);
  };
  const [editInvoiceId, setEditInvoiceId] = useState<string | null>(null);
  const [invoiceModalState, setInvoiceModalState] = useState<{
    booking: BookingRecord;
    scope: InvoiceScope;
    invoiceRecord?: InvoiceRecord;
  } | null>(null);
  const [previewDocState, setPreviewDocState] = useState<{
    guest: GuestPerson;
    bookingNo: string;
  } | null>(null);
  const [roomTasksDrawerRoom, setRoomTasksDrawerRoom] = useState<RoomAsset | null>(null);
  const [isRoomTasksOpen, setIsRoomTasksOpen] = useState(false);
  const [roomOrderBooking, setRoomOrderBooking] = useState<BookingRecord | null>(null);
  const [posRoomServiceTarget, setPosRoomServiceTarget] = useState<{
    bookingId: string;
    roomNumber?: string;
    nonce: number;
  } | null>(null);

  const handleRedirectToFullCheckInPage = (b: BookingRecord) => {
    const matchedExisting = appBookings.find(
      (ab) =>
        ab.id === b.id ||
        ab.id === b.bookingNo ||
        ab.id.replace(/^#/, '') === String(b.bookingNo || '').replace(/^#/, '')
    );
    const targetAppBooking = matchedExisting || mapRecordToAppBooking(b, selectedHotelId);
    setSelectedBookingForDrawer(null);
    setCheckInBooking(null);
    if (setSelectedBookingForCheckin) {
      setSelectedBookingForCheckin(targetAppBooking);
    } else {
      setActiveTab('frontDesk');
      setFrontDeskSubTab('checkin');
      try {
        if (window.location.pathname !== '/admin/frontDesk/checkin') {
          window.history.pushState({}, '', '/admin/frontDesk/checkin');
        }
      } catch {
        // ignore
      }
    }
  };

  const syncRoomsToDb = (nextRooms: RoomAsset[]) => {
    setRooms(nextRooms);
    if (onUpdateRooms) {
      const existingRoomsList = Array.isArray(appRooms) ? appRooms : [];
      onUpdateRooms(
        nextRooms.map((rm) => {
          const existingRoom = existingRoomsList.find(
            (er: any) =>
              er &&
              ((rm.id && String(er.id || '').trim() === String(rm.id).trim()) ||
                (rm.number && String(er.number || '').trim() === String(rm.number).trim()))
          );
          return mapAssetToAppRoom(rm, selectedHotelId, existingRoom);
        })
      );
    }
  };

  const isPosOrderDead = (o: any): boolean =>
    ['cancelled', 'voided'].includes(String(o?.status || '').toLowerCase()) ||
    String(o?.kotStatus || '').toLowerCase() === 'cancelled' ||
    String(o?.kitchenStatus || '').toLowerCase() === 'cancelled';

  const recordMatchesDeadPos = (
    rec: any,
    deadList: Array<{ id?: string; orderNumber?: string; folioChargeId?: string; description?: string }>
  ): boolean => {
    if (!rec || deadList.length === 0) return false;
    const recId = String(rec?.id || '');
    const recSrc = String(rec?.sourceId || '');
    const recOrd = String(rec?.orderNumber || '');
    const desc = String(rec?.description || rec?.itemsSummary || '');
    return deadList.some((d) => {
      const did = String(d?.id || '');
      const dno = String(d?.orderNumber || '');
      const dfc = String(d?.folioChargeId || '');
      if (did && (recId === did || recId === `EC-POS-${did}` || recSrc === did)) return true;
      if (dfc && recId === dfc) return true;
      if (dno && (recOrd === dno || recId === dno || recId === `EC-POS-${dno}` || recSrc === dno)) return true;
      if (dno) {
        const esc = dno.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`#${esc}(?![\\w-])`, 'i').test(desc)) return true;
      }
      return false;
    });
  };

  const syncBookingsToDb = (
    nextBookings: BookingRecord[],
    removedChargesOrPos: Array<{ id?: string; orderNumber?: string; folioChargeId?: string; description?: string }> = [],
    /** Extra changes for the matched check-in copies (e.g. guest details corrected at check-out). */
    patchMatchedCheckin?: (checkin: Record<string, any>, booking: BookingRecord) => void
  ) => {
    const deadPosList = [
      ...appPosOrders.filter((po) => isPosOrderDead(po)),
      ...removedChargesOrPos,
    ];
    setBookings(nextBookings);
    if (onUpdateBookings) {
      onUpdateBookings(
        nextBookings.map((b) => {
          const prevAppBkg = appBookings.find((ab) => ab.id === b.id);
          const cleanedPrev =
            prevAppBkg && deadPosList.length > 0 && Array.isArray((prevAppBkg as any).otherServices)
              ? ({
                  ...prevAppBkg,
                  otherServices: (prevAppBkg as any).otherServices.filter(
                    (sv: any) => !recordMatchesDeadPos(sv, deadPosList)
                  ),
                } as Booking)
              : prevAppBkg;
          return mapRecordToAppBooking(b, selectedHotelId, cleanedPrev);
        })
      );
    }
    if (onUpdateCheckins && appCheckins.length > 0) {
      const updatedCheckins = appCheckins.map((c) => {
        const matchedBkg = nextBookings.find(
          (b) => b.id === c.id || b.bookingNo === c.id || (c as any).bookingId === b.id
        );
        if (!matchedBkg) return c;
        const pri = matchedBkg.guests?.[0];

        // Merge any newly added payments from matchedBkg without duplicating existing payment IDs (BUG-P2-04)
        const existingPayments = Array.isArray(c.payments) ? [...c.payments] : [];
        const existingPayIds = new Set(existingPayments.map((p: any) => String(p?.id || '')).filter(Boolean));
        const existingPaySigs = new Set(
          existingPayments.map((p: any) => `${String(p?.paymentMethod || '').toLowerCase()}|${r2(p?.amount || 0)}|${String(p?.date || p?.dateTime || '').slice(0, 10)}`)
        );
        const syncedPayments = [...existingPayments];
        (Array.isArray(matchedBkg.payments) ? matchedBkg.payments : []).forEach((mp) => {
          const mpId = String(mp?.id || '').trim();
          const mpAmt = r2(mp?.amount || 0);
          if (mpAmt === 0) return;
          if (mpId && existingPayIds.has(mpId)) return;
          const sig = `${String(mp?.paymentMethod || '').toLowerCase()}|${mpAmt}|${String(mp?.date || '').slice(0, 10)}`;
          if (existingPaySigs.has(sig) && mpId.startsWith('pay-adv-')) return;
          if (mpId) existingPayIds.add(mpId);
          existingPaySigs.add(sig);
          syncedPayments.push({
            id: mpId || `PAY-SYNC-${Date.now()}`,
            amount: mpAmt,
            paymentMethod: (mp.paymentMethod as any) || 'Cash',
            paymentType: (matchedBkg.isCheckedOut ? 'Final Settlement' : 'Partial Payment') as any,
            dateTime: mp.date ? `${mp.date}T12:00:00` : new Date().toISOString(),
            date: String(mp.date || getTodayIst()).slice(0, 10),
            notes: mp.notes || (matchedBkg.isCheckedOut ? 'Checkout Settlement' : 'Payment Recorded'),
          } as any);
        });

        // Merge any newly added checkout/folio extra services WITHOUT resurrecting deleted/cancelled POS or removed room charges!
        const existingExtras = (Array.isArray(c.extraCharges) ? [...c.extraCharges] : []).filter(
          (ec: any) => !recordMatchesDeadPos(ec, deadPosList)
        );
        const existingExtraKeys = new Set(
          existingExtras
            .flatMap((ec: any) => [String(ec?.id || ''), String(ec?.sourceId || '')])
            .filter(Boolean)
        );
        const syncedExtras = [...existingExtras];
        (Array.isArray(matchedBkg.otherServices) ? matchedBkg.otherServices : []).forEach((sv) => {
          if (recordMatchesDeadPos(sv, deadPosList)) return;
          const svId = String(sv?.id || '').trim();
          const svOrd = String(sv?.orderNumber || '').trim();
          const svAmt = r2(sv?.amount || 0);
          if (svAmt <= 0) return;
          if (svId && (existingExtraKeys.has(svId) || svId.startsWith('EC-WB-') || svId.startsWith('EC-POS-') || svId.startsWith('EC-LND-'))) return;
          if (svOrd && existingExtraKeys.has(svOrd)) return;
          const stUpper = String(sv.serviceType || '').toUpperCase();
          const cat: any =
            stUpper === 'LAUNDRY'
              ? 'Laundry'
              : stUpper.includes('WATER')
              ? 'Water Bottle'
              : stUpper.includes('DAMAGE') || stUpper.includes('FINE')
              ? 'Damage'
              : stUpper === 'POS_FOOD' || stUpper === 'ROOM SERVICE'
              ? 'Food'
              : 'Other';
          if (svId) existingExtraKeys.add(svId);
          syncedExtras.push({
            id: svId || `ec-sync-${Date.now()}`,
            category: cat,
            description: sv.description || sv.itemsSummary || sv.serviceType || 'Extra Service',
            amount: svAmt,
            amountIncludesGst: false,
            dateTime: sv.dateTime || new Date().toISOString(),
          });
        });

        const syncedRoomNumbers =
          Array.isArray(matchedBkg.roomNumbers) && matchedBkg.roomNumbers.length > 0
            ? matchedBkg.roomNumbers.map((rn) => String(rn).trim()).filter(Boolean)
            : [];
        const nextPrimaryRoom = syncedRoomNumbers[0] || c.roomNumber;
        const nextBookedRooms =
          syncedRoomNumbers.length > 0 && Array.isArray((c as any).bookedRooms) && (c as any).bookedRooms.length > 0
            ? (c as any).bookedRooms.map((br: any, idx: number) => ({
                ...br,
                roomNumber: syncedRoomNumbers[idx] || br.roomNumber,
              }))
            : (c as any).bookedRooms;

        const patched: Record<string, any> = { ...c };
        if (patchMatchedCheckin) patchMatchedCheckin(patched, matchedBkg);
        return {
          ...(patched as typeof c),
          roomNumber: nextPrimaryRoom,
          ...(nextBookedRooms ? { bookedRooms: nextBookedRooms } : {}),
          status: matchedBkg.isCheckedOut ? ('Checked Out' as const) : c.status,
          checkOutDate: matchedBkg.checkOutDate || c.checkOutDate,
          checkedOutDateTime: matchedBkg.isCheckedOut
            ? c.checkedOutDateTime || new Date().toISOString()
            : c.checkedOutDateTime,
          idType: (pri?.documentType as any) || c.idType,
          idNumber: pri?.documentNumber || c.idNumber,
          idProofFileData: pri?.documentImageUrl || c.idProofFileData,
          gstRate: matchedBkg.gstInvoice && matchedBkg.taxRate > 0 ? matchedBkg.taxRate : 0,
          gstAmount: matchedBkg.gstInvoice && matchedBkg.taxRate > 0 ? matchedBkg.taxAmount : 0,
          isWithoutGst: !matchedBkg.gstInvoice || matchedBkg.taxRate <= 0,
          discount: r2(matchedBkg.discountAmount || 0),
          discountAmount: r2(matchedBkg.discountAmount || 0),
          totalAmount: r2(matchedBkg.totalPayable || c.totalAmount || 0),
          pendingAmount: r2(matchedBkg.dueAmount ?? c.pendingAmount ?? 0),
          payments: syncedPayments,
          extraCharges: syncedExtras,
        };
      });
      onUpdateCheckins(updatedCheckins);
    }
  };

  const handleUpdateGuestDocument = (
    bookingNoOrId: string,
    guestId: string,
    updates: Partial<GuestPerson>
  ) => {
    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingNoOrId && b.bookingNo !== bookingNoOrId) return b;
      const updatedGuests = b.guests.map((g) => (g.id === guestId ? { ...g, ...updates } : g));
      const updatedBkg: BookingRecord = {
        ...b,
        guests: updatedGuests,
      };
      if (selectedBookingForDrawer?.id === b.id) {
        setSelectedBookingForDrawer(updatedBkg);
      }
      return updatedBkg;
    });
    syncBookingsToDb(nextBookings);
    setPreviewDocState((prev) =>
      prev && prev.guest.id === guestId
        ? { ...prev, guest: { ...prev.guest, ...updates } }
        : prev
    );
    logAudit(
      'Front Desk',
      'Guest Identity Document Updated',
      `Updated ID document (${updates.documentType || 'ID'}) for booking ${bookingNoOrId}.`,
      'success'
    );
  };

  const logAudit = (
    module: string,
    action: string,
    details: string,
    severity: AuditLogEntry['severity'] = 'info'
  ) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}`,
        timestamp: new Date().toLocaleString('en-IN'),
        actorName: loggedInUser || currentRole,
        actorRole: currentRole,
        module,
        action,
        details,
        severity,
      },
      ...prev,
    ]);
    if (onAddAuditLog) {
      onAddAuditLog(`${module}: ${action}`, details);
    }
  };

  const handleNavigate = (mod: string, subTab?: string) => {
    const normalized = mod === 'front_desk' ? 'frontDesk' : mod;
    if (normalized === 'pos') {
      const isAlreadyInStandalonePos =
        typeof window !== 'undefined' &&
        window.location.pathname.toLowerCase().startsWith('/pos');
      if (!isAlreadyInStandalonePos) {
        openStandalonePosInNewTab(subTab || 'terminal', selectedHotelId);
        return;
      }
      setActiveTab('pos');
      if (subTab) setPosSubTab(subTab);
      return;
    }
    setActiveTab(normalized);
    if (normalized === 'frontDesk' && subTab) setFrontDeskSubTab(subTab);
    if (normalized === 'finance' && subTab) setFinanceSubTab(subTab);
    if (normalized === 'rooms' && subTab) setRoomSubTab(subTab);
    if (normalized === 'housekeeping' && subTab) setHousekeepingSubTab(subTab);
    if (normalized === 'reports' && subTab) setReportsSubTab(subTab);
    if (normalized === 'staff' && subTab && setStaffSubTab) setStaffSubTab(subTab);
  };

  // 1. Save or Update Full Booking (Step 1 / Step 2)
  const handleSaveFullBooking = (newBooking: BookingRecord, isEdit: boolean) => {
    if (isEdit) {
      const nextBookings = bookings.map((b) => (b.id === newBooking.id ? newBooking : b));
      syncBookingsToDb(nextBookings);
      if (selectedBookingForDrawer?.id === newBooking.id) {
        setSelectedBookingForDrawer(newBooking);
      }
      logAudit(
        'Front Desk',
        'Booking Updated',
        `Updated Booking ${newBooking.bookingNo} for ${newBooking.customerName}.`,
        'info'
      );
    } else {
      const nextBookings = [newBooking, ...bookings];
      syncBookingsToDb(nextBookings);
      const nextRooms = rooms.map((rm) =>
        newBooking.roomNumbers.includes(rm.number)
          ? {
              ...rm,
              status: (newBooking.isCheckedIn ? 'Occupied' : 'Confirmed') as RoomAsset['status'],
              currentBookingId: newBooking.id,
              currentGuestName: newBooking.customerName,
              currentNights: newBooking.nights,
            }
          : rm
      );
      syncRoomsToDb(nextRooms);
      logAudit(
        'Front Desk',
        'New Booking Created',
        `Created Booking ${newBooking.bookingNo} (${newBooking.customerName}) for Room(s) ${newBooking.roomNumbers.join(', ')} with ${newBooking.taxRate}% GST.`,
        'success'
      );
    }

    if (isValidEmailAddress(newBooking.email)) {
      const mappedForEmail = mapRecordToAppBooking(newBooking, selectedHotelId);
      void triggerBookingEmail(mappedForEmail, {
        hotelId: selectedHotelId,
        hotelName: hotelName || hotelSettings?.name || 'DirectStay Hotel',
        eventType: isEdit ? 'booking_updated' : 'booking_confirmation',
      });
    }
  };

  // Helper: Find existing active non-superseded primary stay invoice for a booking
  // Never fall back to a standalone/split food-only invoice (e.g. INV/2/2026-27-F)
  const findPrimaryInvoiceForBooking = (b: BookingRecord | null | undefined): InvoiceRecord | undefined => {
    if (!b) return undefined;
    return (
      invoices.find(
        (inv) =>
          !inv.id.startsWith('FOLIO-') &&
          isActiveInvoice(inv) &&
          !inv.isSeparateInvoice &&
          !isSeparateFoodOnlyInvoiceRecord(inv) &&
          (inv.bookingId === b.id || inv.bookingNo === b.bookingNo)
      ) ||
      invoices.find(
        (inv) =>
          !inv.id.startsWith('FOLIO-') &&
          isActiveInvoice(inv) &&
          !isSeparateFoodOnlyInvoiceRecord(inv) &&
          (inv.bookingId === b.id || inv.bookingNo === b.bookingNo)
      )
    );
  };

  return {
    quickAddMode,
    setQuickAddMode,
    preselectedRoom,
    setPreselectedRoom,
    draftBookingSeed,
    setDraftBookingSeed,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    checkInBooking,
    setCheckInBooking,
    checkoutClearanceBooking,
    setCheckoutClearanceBooking,
    paymentBooking,
    setPaymentBooking,
    paymentIntentRef,
    closePaymentDrawer,
    editInvoiceId,
    setEditInvoiceId,
    invoiceModalState,
    setInvoiceModalState,
    previewDocState,
    setPreviewDocState,
    roomTasksDrawerRoom,
    setRoomTasksDrawerRoom,
    isRoomTasksOpen,
    setIsRoomTasksOpen,
    roomOrderBooking,
    setRoomOrderBooking,
    posRoomServiceTarget,
    setPosRoomServiceTarget,
    handleRedirectToFullCheckInPage,
    syncRoomsToDb,
    isPosOrderDead,
    recordMatchesDeadPos,
    syncBookingsToDb,
    handleUpdateGuestDocument,
    logAudit,
    handleNavigate,
    handleSaveFullBooking,
    findPrimaryInvoiceForBooking,
  };
}
