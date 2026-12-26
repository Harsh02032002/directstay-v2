import React from 'react';
import QuickAddBookingModal from '../../../features/front-desk/QuickAddBookingModal';
import BookingDetailsDrawer from '../../../features/front-desk/BookingDetailsDrawer';
import QuickCheckInModal from '../../../features/front-desk/QuickCheckInModal';
import GuestDocumentPreviewModal from '../../../features/guests/GuestDocumentPreviewModal';
import RecordPaymentDrawer from '../../../features/billing/RecordPaymentDrawer';
import InvoicePreviewModal from '../../../features/billing/InvoicePreviewModal';
import RoomTasksDrawer from '../../../features/housekeeping/RoomTasksDrawer';
import AddRoomOrderModal from '../../../features/pos/AddRoomOrderModal';
import CheckoutClearanceModal from '../../../features/front-desk/CheckoutClearanceModal';
import EditInvoiceModal from '../../../features/billing/EditInvoiceModal';
import StayTariffModal from '../../../features/front-desk/front-desk/modals/StayTariffModal';
import { hasAuthSessionToken } from '../../../data/billingApi';
import { clearSettleNowRequest, peekSettleNowRequest } from '../../../features/billing/settleNowHandoff';
import { showToast } from '@directstay/shared/lib/toast';
import { type LostAndFoundItem } from '@directstay/shared/types/pms';
import { useIntegratedHub } from '../context';

export const HubGlobalModals: React.FC = () => {
  const {
    setActiveTab,
    setFrontDeskSubTab,
    selectedHotelId,
    hotelSettings,
    currentRole,
    loggedInUser,
    appRooms,
    appBookings,
    appCheckins,
    appInvoices,
    appWaterBottles,
    appPosOrders,
    appLaundryOrders,
    appLostAndFoundItems,
    appCleaningLogs,
    onUpdateInvoices,
    onUpdateLostAndFoundItems,
    onUpdateCleaningLogs,
    billSettings,
    setPosSubTab,
    bookings,
    rooms,
    assetGroups,
    invoices,
    tasks,
    setTasks,
    setLostFound,
    staff,
    quickAddOpen,
    setQuickAddOpen,
    quickAddMode,
    preselectedRoom,
    setDraftBookingSeed,
    setSelectedBookingForDrawer,
    checkInBooking,
    setCheckInBooking,
    checkoutClearanceBooking,
    setCheckoutClearanceBooking,
    paymentBooking,
    setPaymentBooking,
    closePaymentDrawer,
    editInvoiceId,
    setEditInvoiceId,
    invoiceModalState,
    setInvoiceModalState,
    previewDocState,
    setPreviewDocState,
    roomTasksDrawerRoom,
    isRoomTasksOpen,
    setIsRoomTasksOpen,
    roomOrderBooking,
    setRoomOrderBooking,
    setPosRoomServiceTarget,
    handleRedirectToFullCheckInPage,
    handleUpdateGuestDocument,
    logAudit,
    findPrimaryInvoiceForBooking,
    handleCreateSeparateInvoiceInHub,
    handleConfirmCheckIn,
    handleCompleteCheckoutClearance,
    openStayTariff,
    stayTariffTarget,
    setStayTariffTarget,
    handleCancelOrNoShowBooking,
    handleSavePayment,
    handleCompleteTask,
    handleRemoveServiceFromBooking,
    effectiveHotelProfile,
    handlePrintGrc,
    liveDrawerBooking,
    liveCheckoutClearanceBooking,
    activeTab,
  } = useIntegratedHub();

  // "Settle Now" from In House Guest: open the same Record Payment drawer as Settlement Pending for that stay,
  // then go back to In House Guest when the drawer closes (unless the payment flow moved on, e.g. to the invoice).
  const settleReturnRef = React.useRef<string | null>(null);
  const [settleRecheck, setSettleRecheck] = React.useState(0);
  React.useEffect(() => {
    const req = peekSettleNowRequest();
    if (!req) return;
    const list: any[] = Array.isArray(bookings) ? bookings : [];
    const found = req.bookingIds.map((id) => list.find((b) => b && b.id === id)).find(Boolean);
    if (found) {
      clearSettleNowRequest();
      settleReturnRef.current = req.returnTo || null;
      setPaymentBooking(found);
      return;
    }
    // Bookings may still be loading: look again shortly, give up after a few seconds
    if (Date.now() - req.at < 8000) {
      const t = window.setTimeout(() => setSettleRecheck((n) => n + 1), 1000);
      return () => window.clearTimeout(t);
    }
    clearSettleNowRequest();
    showToast('This stay was not found in Settlement Pending. Please settle it from the list.', 'warning');
  }, [bookings, settleRecheck, setPaymentBooking]);
  const hadPaymentDrawerRef = React.useRef(false);
  React.useEffect(() => {
    if (paymentBooking) {
      hadPaymentDrawerRef.current = true;
      return;
    }
    if (!hadPaymentDrawerRef.current) return;
    hadPaymentDrawerRef.current = false;
    const returnTo = settleReturnRef.current;
    settleReturnRef.current = null;
    if (returnTo === 'inhouse' && activeTab === 'reports') {
      setFrontDeskSubTab('inhouse');
      setActiveTab('frontDesk');
    }
  }, [paymentBooking, activeTab, setActiveTab, setFrontDeskSubTab]);

  return (
    <>
      {/* SHARED GLOBAL MODALS & RIGHT-SIDE DRAWERS */}
      <QuickAddBookingModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        assetGroups={assetGroups}
        rooms={rooms}
        bookings={bookings}
        preselectedRoom={preselectedRoom}
        initialBookingMode={quickAddMode}
        billSettings={billSettings}
        allowBackDatedCheckIn={Boolean(hotelSettings?.allowBackDatedCheckIn)}
        onProceedBooking={(step1) => {
          setQuickAddOpen(false);
          try {
            sessionStorage.setItem(
              'directstay_quick_booking_draft',
              JSON.stringify({
                ...step1,
                preselectedRoomNumber: preselectedRoom?.number || '',
              })
            );
          } catch {
            // ignore storage errors
          }
          setDraftBookingSeed({
            checkInDate: step1.checkInDate,
            checkOutDate: step1.checkOutDate,
            isOpenStay: step1.isOpenStay,
            numGuests: step1.numGuests,
            extraBeds: step1.extraBeds,
            extraPersonRate: step1.extraPersonRate,
            withGst: step1.withGst,
            gstRate: step1.gstRate,
            preselectedRoom: preselectedRoom || undefined,
            requirements: step1.requirements,
          });
          setActiveTab('frontDesk');
          setFrontDeskSubTab(step1.bookingMode || 'reservations');
        }}
      />

      <BookingDetailsDrawer
        booking={liveDrawerBooking}
        onClose={() => setSelectedBookingForDrawer(null)}
        onOpenCheckInModal={(b) => handleRedirectToFullCheckInPage(b)}
        onCheckoutBooking={(b) => setCheckoutClearanceBooking(b)}
        onOpenRecordPayment={(b) => setPaymentBooking(b)}
        onPreviewGuestDoc={(guest, bookingNo) => setPreviewDocState({ guest, bookingNo })}
        onOpenInvoiceModal={(b, scope) =>
          setInvoiceModalState({
            booking: b,
            scope,
            invoiceRecord: findPrimaryInvoiceForBooking(b),
          })
        }
        onEditBooking={(b) => {
          setSelectedBookingForDrawer(null);
          const isInHouseOrCheckedOut = Boolean(
            b.isCheckedIn ||
              b.isCheckedOut ||
              b.status === 'Checked In' ||
              b.status === 'Checked Out'
          );
          if (isInHouseOrCheckedOut) {
            // Route checked-in / in-house guests directly to In-House Guests & auto-open Edit Guest modal (UI-BUG-03 Part B)
            try {
              sessionStorage.setItem('pms_open_edit_guest_id', String(b.id));
            } catch {
              // ignore storage errors
            }
            setActiveTab('frontDesk');
            setFrontDeskSubTab('inhouse');
          } else {
            setDraftBookingSeed({
              checkInDate: b.checkInDate,
              checkOutDate: b.checkOutDate,
              isOpenStay: b.isOpenStay,
              numGuests: b.numGuests,
              withGst: b.gstInvoice && b.taxRate > 0,
              gstRate: b.gstInvoice && b.taxRate > 0 ? b.taxRate : 0,
              editingBooking: b,
            });
            setActiveTab('frontDesk');
            setFrontDeskSubTab('reservations');
          }
        }}
        onOpenAddPosOrder={(b) => setRoomOrderBooking(b)}
        onRemoveService={handleRemoveServiceFromBooking}
        onExtendStay={(id: string) => openStayTariff(id, 'extend')}
        onLateCheckOut={(id: string) => openStayTariff(id, 'late')}
        onPrintGrc={handlePrintGrc}
        onCancelBooking={(b) => {
          handleCancelOrNoShowBooking(
            b.id,
            'Cancelled',
            b.amountPaid,
            'Guest requested cancellation from Booking Details Drawer'
          );
          setSelectedBookingForDrawer(null);
        }}
      />

      <QuickCheckInModal
        booking={checkInBooking}
        rooms={rooms}
        currentRole={currentRole}
        loggedInUser={loggedInUser}
        hasExistingInvoice={Boolean(findPrimaryInvoiceForBooking(checkInBooking))}
        billSettings={billSettings}
        allowBackDatedCheckIn={Boolean(hotelSettings?.allowBackDatedCheckIn)}
        onClose={() => setCheckInBooking(null)}
        onLogOverride={(details) =>
          logAudit('Front Desk', 'Authorised Room Check-In Override', details, 'warning')
        }
        onConfirmCheckIn={handleConfirmCheckIn}
      />

      {checkoutClearanceBooking && (
      <CheckoutClearanceModal
        booking={liveCheckoutClearanceBooking}
        hotelId={(hotelSettings as any)?.id}
        paymentModes={(hotelSettings as any)?.paymentModes}
        existingInvoice={findPrimaryInvoiceForBooking(checkoutClearanceBooking) || null}
        allInvoices={invoices}
        billSettings={billSettings}
        rawBooking={
          checkoutClearanceBooking
            ? appBookings.find((ab) => ab.id === checkoutClearanceBooking.id) || null
            : null
        }
        rawCheckin={
          checkoutClearanceBooking
            ? appCheckins.find(
                (c) =>
                  c.id === checkoutClearanceBooking.id ||
                  (c as any).bookingId === checkoutClearanceBooking.id
              ) || null
            : null
        }
        posOrders={appPosOrders}
        laundryOrders={appLaundryOrders}
        waterBottles={appWaterBottles}
        waterBottleEnabled={Boolean(hotelSettings?.waterBottleEnabled)}
        rooms={appRooms}
        currentRole={String(currentRole || '')}
        onClose={() => setCheckoutClearanceBooking(null)}
        onCompleteFinalCheckout={handleCompleteCheckoutClearance}
        onRegisterLostFound={(item) => {
          const newId = `LF-${Date.now()}`;
          const nowIso = new Date().toISOString();
          const todayIso = nowIso.slice(0, 10);
          const dbLf: LostAndFoundItem = {
            id: newId,
            hotelId: selectedHotelId,
            recordType: 'found',
            itemName: item.itemName,
            category: item.category || 'Others',
            description: item.description,
            roomNumber: item.roomNumber,
            bookingId: item.bookingId,
            source: 'Checkout',
            locationFound: `Room ${item.roomNumber} (During Checkout)`,
            foundByStaff: loggedInUser || 'Front Desk',
            dateFound: todayIso,
            storageLocation: item.storageLocation || 'Front Desk Safe',
            guestName: item.guestName,
            guestMobile: item.guestMobile,
            status: 'Found – Registered',
            createdAt: nowIso,
            updatedAt: nowIso,
            auditHistory: [
              {
                id: `AUD-${Date.now()}`,
                action: 'Found Item Registered at Checkout',
                toStatus: 'Found – Registered',
                performedBy: loggedInUser || 'Front Desk',
                dateTime: nowIso,
                notes: `Found in Room ${item.roomNumber} during checkout of ${item.guestName}`,
              },
            ],
          };
          setLostFound((prev) => [
            {
              ...dbLf,
              roomNumber: item.roomNumber,
              foundBy: dbLf.foundByStaff,
              status: 'Found – Registered',
            },
            ...prev,
          ]);
          if (onUpdateLostAndFoundItems) {
            onUpdateLostAndFoundItems([dbLf, ...appLostAndFoundItems]);
          }
          logAudit('Lost & Found', 'Checkout Found Item Logged', `Logged "${item.itemName}" found in Room ${item.roomNumber} during checkout.`, 'info');
        }}
        onPreviewInvoice={(b) =>
          setInvoiceModalState({
            booking: b,
            scope: 'Booking + Other Services',
            invoiceRecord: findPrimaryInvoiceForBooking(b),
          })
        }
      />
      )}

      {editInvoiceId && (
        <EditInvoiceModal
          invoiceId={editInvoiceId}
          invoices={appInvoices as any[]}
          billSettings={billSettings}
          appCheckins={appCheckins as any[]}
          appBookings={appBookings as any[]}
          posOrders={appPosOrders as any[]}
          onClose={() => setEditInvoiceId(null)}
          onSave={(nextInvoices, summary) => {
            if (!hasAuthSessionToken() && onUpdateInvoices) onUpdateInvoices(nextInvoices as any);
            logAudit('Invoice Center', 'Invoice Edited & Re-Issued', summary, 'info');
            setEditInvoiceId(null);
          }}
        />
      )}

      <RecordPaymentDrawer
        booking={paymentBooking}
        onClose={closePaymentDrawer}
        onSavePayment={handleSavePayment}
      />

      <InvoicePreviewModal
        booking={invoiceModalState?.booking || null}
        invoiceScope={invoiceModalState?.scope || 'Booking + Other Services'}
        invoiceRecord={
          invoiceModalState?.invoiceRecord ||
          findPrimaryInvoiceForBooking(invoiceModalState?.booking) ||
          null
        }
        rawInvoice={
          (() => {
            const rec =
              invoiceModalState?.invoiceRecord ||
              findPrimaryInvoiceForBooking(invoiceModalState?.booking);
            return rec ? appInvoices.find((ai) => ai.id === rec.id) || null : null;
          })()
        }
        rawBooking={
          invoiceModalState?.booking
            ? appBookings.find((ab) => ab.id === invoiceModalState.booking.id) || null
            : null
        }
        rawCheckin={
          invoiceModalState?.booking
            ? appCheckins.find(
                (c) =>
                  c.id === invoiceModalState.booking.id ||
                  (c as any).bookingId === invoiceModalState.booking.id
              ) || null
            : null
        }
        posOrders={appPosOrders}
        laundryOrders={appLaundryOrders}
        waterBottles={appWaterBottles}
        rooms={appRooms}
        hotelProfile={effectiveHotelProfile}
        hotelSettings={hotelSettings}
        billSettings={billSettings}
        allInvoices={invoices}
        onClose={() => setInvoiceModalState(null)}
        onCreateSeparateInvoice={(bkg, targetWithGst, scope, confirmedRefund) =>
          handleCreateSeparateInvoiceInHub(
            bkg,
            scope,
            targetWithGst,
            targetWithGst ? billSettings.roomGstRate : 0,
            confirmedRefund || 0
          )
        }
      />

      <GuestDocumentPreviewModal
        guest={previewDocState?.guest || null}
        bookingNo={previewDocState?.bookingNo || ''}
        onClose={() => setPreviewDocState(null)}
        onUpdateGuestDoc={handleUpdateGuestDocument}
      />

      <RoomTasksDrawer
        isOpen={isRoomTasksOpen}
        filterRoom={roomTasksDrawerRoom}
        tasks={tasks}
        rooms={rooms}
        staff={staff}
        onClose={() => setIsRoomTasksOpen(false)}
        onCompleteTask={handleCompleteTask}
        onAddTask={(newTask) => {
          const newId = `HK-${Date.now()}`;
          const nowStr = new Date().toLocaleString('en-IN');
          setTasks((prev) => [
            {
              ...newTask,
              id: newId,
              timing: nowStr,
            },
            ...prev,
          ]);
          if (onUpdateCleaningLogs) {
            onUpdateCleaningLogs([
              {
                id: newId,
                hotelId: selectedHotelId,
                roomNumber: newTask.roomNumber,
                assignedStaff: newTask.assignedTo,
                assignedAt: nowStr,
                status: 'Assigned',
                checklistCompleted: [],
                notes: newTask.description,
              },
              ...appCleaningLogs,
            ]);
          }
        }}
      />

      <AddRoomOrderModal
        booking={roomOrderBooking}
        onClose={() => setRoomOrderBooking(null)}
        onProceedToPos={(booking, selectedRoomNumber) => {
          setRoomOrderBooking(null);
          // Tell POS which stay/room this food order is for (it used to open on Dine In / the first in-house room,
          // so food got posted to the wrong room's folio)
          setPosRoomServiceTarget({
            bookingId: booking.id,
            roomNumber: selectedRoomNumber || booking.roomNumbers?.[0],
            nonce: Date.now(),
          });
          setActiveTab('pos');
          setPosSubTab('terminal');
        }}
      />

      {(() => {
        // Continue / Late Check-Out from the room drawer or Front Office lists (same box as In-House Guests)
        if (!stayTariffTarget) return null;
        const guest = (appCheckins || []).find((c: any) => c && String(c.id) === stayTariffTarget.checkinId);
        if (!guest) return null;
        const rawBooking =
          (appBookings || []).find((b: any) => b && (b.id === guest.bookingId || b.id === guest.id)) || null;
        return (
          <StayTariffModal
            key={`${stayTariffTarget.mode}-${guest.id}`}
            mode={stayTariffTarget.mode}
            guest={guest}
            booking={rawBooking}
            hotelSettings={hotelSettings}
            hotelId={guest.hotelId || (hotelSettings as any)?.id || selectedHotelId}
            currentRole={String(currentRole || '')}
            onClose={() => setStayTariffTarget(null)}
          />
        );
      })()}
    </>
  );
};
