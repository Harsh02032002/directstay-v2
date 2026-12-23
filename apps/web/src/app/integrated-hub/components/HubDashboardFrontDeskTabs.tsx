import React from 'react';
import { WaterBottleLogEntry } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { invoiceKeptOnStayDelete } from '@directstay/shared/billing/stayBilling';
import { type WaterBottleRecord } from '@directstay/shared/types/pms';
import { DashboardModule, FrontDeskModule, InvoiceModule, CalendarBookingView, RoomManagementView } from '../lazyModules';
import { useIntegratedHub } from '../context';
import { isDbStateHydrated } from '../../../data/supabaseClient';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

/** Shown instead of a dashboard full of zeros while the hotel's data is still on its way from the server. */
const DashboardDataPending: React.FC = () => (
  <div className="space-y-4 animate-pulse" role="status" aria-busy="true" aria-label="Loading hotel data">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-24 rounded-xl bg-luxury-brown-100/70" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <div className="h-64 rounded-xl bg-luxury-brown-100/70 lg:col-span-2" />
      <div className="h-64 rounded-xl bg-luxury-brown-100/70" />
    </div>
  </div>
);

export const HubDashboardFrontDeskTabs: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    frontDeskSubTab,
    setFrontDeskSubTab,
    selectedHotelId,
    hotelName,
    hotelAddress,
    hotelGst,
    hotelPhone,
    hotelEmail,
    hotelSettings,
    onUpdateHotelSettings,
    currentRole,
    loggedInUser,
    onAddAuditLog,
    setSelectedBookingForCheckin,
    appRooms,
    appBookings,
    appCheckins,
    appInvoices,
    appAuditLogs,
    appWaterBottles,
    appPosOrders,
    appLaundryOrders,
    onUpdateRooms,
    onUpdateBookings,
    onUpdateCheckins,
    onUpdateWaterBottles,
    onCascadeDeleteGuest,
    billSettings,
    invoiceSubTab,
    setInvoiceSubTab,
    roomSubTab,
    setRoomSubTab,
    bookings,
    setBookings,
    rooms,
    setRooms,
    assetGroups,
    roomBlocks,
    invoices,
    setInvoices,
    tasks,
    setPosOrders,
    setVouchers,
    waterLogs,
    setWaterLogs,
    setQuickAddOpen,
    setQuickAddMode,
    setPreselectedRoom,
    draftBookingSeed,
    setDraftBookingSeed,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    setCheckoutClearanceBooking,
    setPaymentBooking,
    setEditInvoiceId,
    setInvoiceModalState,
    setPreviewDocState,
    setRoomTasksDrawerRoom,
    setIsRoomTasksOpen,
    setRoomOrderBooking,
    handleRedirectToFullCheckInPage,
    handleUpdateGuestDocument,
    logAudit,
    handleNavigate,
    handleSaveFullBooking,
    findPrimaryInvoiceForBooking,
    handleCreateSeparateInvoiceInHub,
    openStayTariff,
    handleChangeRoom,
    handleCancelOrNoShowBooking,
    effectiveHotelProfile,
    handlePrintGrc,
    normalizedStaffRole,
    activeModulePerm,
  } = useIntegratedHub();

  // Server data not here yet (and nothing cached): show a placeholder instead of zeros. Give up after 10 s so an
  // offline / failed load still shows the (empty) dashboard rather than a placeholder forever.
  const [pendingTimedOut, setPendingTimedOut] = React.useState(false);
  React.useEffect(() => {
    const t = window.setTimeout(() => setPendingTimedOut(true), 10_000);
    return () => window.clearTimeout(t);
  }, []);
  const waitingForHotelData =
    !pendingTimedOut && !isDbStateHydrated() && appRooms.length === 0 && appBookings.length === 0;
  return (
    <>
      {normalizedStaffRole &&
        (!activeModulePerm.createEdit ||
          !activeModulePerm.deleteCancel ||
          !activeModulePerm.approveExport) && (
          <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-800">
              🛡️ Active Role Policy (<span className="text-amber-800">{normalizedStaffRole}</span>):
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                ✓ View Module
              </span>
              <span
                className={`px-2 py-0.5 rounded ${
                  activeModulePerm.createEdit
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {activeModulePerm.createEdit ? '✓ Create & Edit' : '✕ Create & Edit (Read-Only)'}
              </span>
              <span
                className={`px-2 py-0.5 rounded ${
                  activeModulePerm.deleteCancel
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {activeModulePerm.deleteCancel ? '✓ Cancel / Delete' : '✕ Cancel / Delete'}
              </span>
              <span
                className={`px-2 py-0.5 rounded ${
                  activeModulePerm.approveExport
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {activeModulePerm.approveExport ? '✓ Approve & Export' : '✕ Approve & Export'}
              </span>
            </div>
          </div>
        )}
      {(activeTab === 'dashboard' || activeTab === 'todayBookings') && waitingForHotelData && <DashboardDataPending />}
      {(activeTab === 'dashboard' || activeTab === 'todayBookings') && !waitingForHotelData && (
        <DashboardModule
          rooms={rooms}
          bookings={bookings}
          tasks={tasks}
          hotelName={effectiveHotelProfile.name}
          appRooms={appRooms}
          appBookings={appBookings}
          appCheckins={appCheckins}
          appPosOrders={appPosOrders}
          appInvoices={appInvoices}
          roomBlocks={roomBlocks}
          hotelSettings={hotelSettings}
          onUpdateBookings={onUpdateBookings}
          onUpdateRooms={onUpdateRooms}
          onUpdateCheckins={onUpdateCheckins}
          onChangeRoom={handleChangeRoom as any}
          onOpenQuickAddBooking={(rm, mode = 'checkin') => {
            setPreselectedRoom(rm || null);
            if (mode) {
              const today = getTodayIst();
              const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
              setDraftBookingSeed({
                checkInDate: today,
                checkOutDate: tomorrow,
                isOpenStay: false,
                numGuests: 2,
                preselectedRoom: rm || undefined,
              });
              try {
                if (rm) {
                  sessionStorage.setItem(
                    'pms_preselect_room',
                    JSON.stringify({
                      roomNumber: rm.number,
                      roomType: rm.category,
                      rate: rm.rate,
                      mode,
                    })
                  );
                }
              } catch {
                // ignore storage errors
              }
              if (setSelectedBookingForCheckin) {
                setSelectedBookingForCheckin(null);
              }
              setActiveTab('frontDesk');
              setFrontDeskSubTab('checkin');
              try {
                if (window.location.pathname !== '/admin/frontDesk/checkin') {
                  window.history.pushState({}, '', '/admin/frontDesk/checkin');
                }
              } catch {
                // ignore
              }
            } else {
              setQuickAddMode('reservations');
              setQuickAddOpen(true);
            }
          }}
          onSelectBooking={(b) => setSelectedBookingForDrawer(b)}
          onOpenCheckIn={(b) => handleRedirectToFullCheckInPage(b)}
          onQuickCheckOut={(b) => setCheckoutClearanceBooking(b)}
          onOpenRecordPayment={(b) => setPaymentBooking(b)}
          onOpenInvoice={(b, scope) =>
            setInvoiceModalState({
              booking: b,
              scope,
              invoiceRecord: findPrimaryInvoiceForBooking(b),
            })
          }
          onOpenRoomTasks={(rm) => {
            setRoomTasksDrawerRoom(rm);
            setIsRoomTasksOpen(true);
          }}
          onOpenRoomOrder={(b) => setRoomOrderBooking(b)}
          onNavigate={handleNavigate}
          onCancelBooking={(b) => {
            handleCancelOrNoShowBooking(
              b.id,
              'Cancelled',
              b.amountPaid,
              'Guest requested cancellation prior to arrival'
            );
          }}
        />
      )}

      {(activeTab === 'frontDesk' ||
        activeTab === 'bookings' ||
        activeTab === 'checkin') && (
        <FrontDeskModule
          activeSubTab={
            activeTab === 'bookings'
              ? 'reservations'
              : activeTab === 'checkin'
              ? 'checkin'
              : frontDeskSubTab
          }
          onSubTabChange={(sub) => {
            setActiveTab('frontDesk');
            setFrontDeskSubTab(sub);
          }}
          rooms={rooms}
          assetGroups={assetGroups}
          bookings={bookings}
          checkins={appCheckins}
          tasks={tasks}
          waterLogs={waterLogs}
          waterBottleEnabled={Boolean(hotelSettings?.waterBottleEnabled)}
          billSettings={billSettings}
          loggedInUser={loggedInUser}
          onPrintGrc={handlePrintGrc}
          draftBookingSeed={draftBookingSeed}
          onClearDraftSeed={() => setDraftBookingSeed(null)}
          onSaveFullBooking={handleSaveFullBooking}
          onSelectBooking={(b) => setSelectedBookingForDrawer(b)}
          onOpenCheckIn={(b) => handleRedirectToFullCheckInPage(b)}
          onQuickCheckOut={(b) => setCheckoutClearanceBooking(b)}
          onOpenRecordPayment={(b) => setPaymentBooking(b)}
          onOpenInvoice={(b, scope) =>
            setInvoiceModalState({
              booking: b,
              scope,
              invoiceRecord: findPrimaryInvoiceForBooking(b),
            })
          }
          onOpenPreviewDocument={(guest, bookingNo) => setPreviewDocState({ guest, bookingNo })}
          onUpdateGuestDoc={handleUpdateGuestDocument}
          onOpenRoomOrder={(b) => setRoomOrderBooking(b)}
          onDeleteGuestRecord={
            onCascadeDeleteGuest
              ? (target) => {
                  const idSet = new Set([target.bookingId, target.checkinId].filter(Boolean).map(String));
                  const nextBookings = bookings.filter(
                    (b) => !idSet.has(String(b.id)) && (!target.bookingRef || b.bookingNo !== target.bookingRef)
                  );
                  setBookings(nextBookings);
                  // Issued bills stay as Cancelled (number kept); drafts go.
                  const cancelAt = new Date().toISOString();
                  setInvoices((prev) =>
                    prev.flatMap((inv) => {
                      if (!idSet.has(String(inv.bookingId))) return [inv];
                      const kept = invoiceKeptOnStayDelete(inv as any, { at: cancelAt });
                      return kept ? [kept as typeof inv] : [];
                    })
                  );
                  setVouchers((prev) => prev.filter((v) => !idSet.has(String((v as any).sourceId || ''))));
                  setPosOrders((prev) => prev.filter((po) => !idSet.has(String((po as any).bookingId || ''))));
                  setWaterLogs((prev) => prev.filter((w) => !idSet.has(String((w as any).bookingId || ''))));
                  if (selectedBookingForDrawer && idSet.has(String(selectedBookingForDrawer.id))) {
                    setSelectedBookingForDrawer(null);
                  }
                  const rmNums = new Set((target.roomNumbers || []).map((n) => String(n).trim()));
                  if (rmNums.size > 0) {
                    const stillActiveRooms = new Set<string>();
                    nextBookings.forEach((b) => {
                      if (b.isCheckedIn && !b.isCheckedOut) {
                        (b.roomNumbers || []).forEach((rn) => stillActiveRooms.add(String(rn).trim()));
                      }
                    });
                    setRooms((prev) =>
                      prev.map((r) =>
                        rmNums.has(String(r.number).trim()) &&
                        !stillActiveRooms.has(String(r.number).trim()) &&
                        (r.status === 'Occupied' || (r.status as string) === 'Reserved')
                          ? { ...r, status: 'Available' as const }
                          : r
                      )
                    );
                  }
                  onCascadeDeleteGuest({ ...target, hotelId: selectedHotelId });
                }
              : undefined
          }
          onAddWaterLog={(entry) => {
            const newId = `WB-${Date.now()}`;
            const todayIso = getTodayIst();
            const totalQty = Math.max(1, Number(entry.qty) || 1);
            const chgQty =
              entry.extraChargeableCount !== undefined
                ? Math.max(0, Number(entry.extraChargeableCount) || 0)
                : entry.isChargeable
                ? totalQty
                : 0;
            const freeQty =
              entry.complimentaryCount !== undefined
                ? Math.max(0, Number(entry.complimentaryCount) || 0)
                : Math.max(0, totalQty - chgQty);
            const rate =
              Number(entry.ratePerBottle) > 0
                ? r2(entry.ratePerBottle)
                : billSettings.waterBottleRate;
            const amount = r2(entry.amount ?? chgQty * rate);
            const matchedStay = bookings.find(
              (b) =>
                (entry.bookingId && b.id === entry.bookingId) ||
                (b.roomNumbers.includes(entry.roomNumber) && b.isCheckedIn && !b.isCheckedOut)
            );
            const fullEntry: WaterBottleLogEntry = {
              id: newId,
              date: entry.date || todayIso,
              dateTime: entry.dateTime || new Date().toLocaleString('en-IN'),
              roomNumber: entry.roomNumber,
              bookingId: entry.bookingId || matchedStay?.id,
              checkInId: entry.checkInId || matchedStay?.id,
              guestName: entry.guestName || matchedStay?.customerName || 'In-House Guest',
              qty: totalQty,
              complimentaryCount: freeQty,
              extraChargeableCount: chgQty,
              ratePerBottle: rate,
              isChargeable: chgQty > 0,
              amount,
              deliveredBy: entry.deliveredBy || loggedInUser || 'Front Desk',
            };
            setWaterLogs((prev) => [fullEntry, ...prev]);
            if (onUpdateWaterBottles) {
              // Store BOTH legacy fields & hub fields so 0-bottle bugs never happen!
              const dbWater: WaterBottleRecord = {
                id: newId,
                hotelId: selectedHotelId,
                roomNumber: fullEntry.roomNumber,
                guestName: fullEntry.guestName,
                bookingId: fullEntry.bookingId,
                checkInId: fullEntry.checkInId,
                recordType: 'water',
                quantity: totalQty,
                unitPrice: rate,
                totalAmount: amount,
                chargeAmount: amount,
                isChargeable: chgQty > 0,
                deliveredBy: fullEntry.deliveredBy,
                date: todayIso,
                dateTime: fullEntry.dateTime,
                ...({
                  complimentaryCount: freeQty,
                  extraChargeableCount: chgQty,
                  ratePerBottle: rate,
                  totalCharge: amount,
                  suppliedBy: fullEntry.deliveredBy,
                } as any),
              };
              onUpdateWaterBottles([dbWater, ...appWaterBottles]);
            }
          }}
          onExtendStay={(id: string) => openStayTariff(id, 'extend')}
          onLateCheckOut={(id: string) => openStayTariff(id, 'late')}
          onChangeRoom={handleChangeRoom as any}
          onCancelOrNoShowBooking={handleCancelOrNoShowBooking}
        />
      )}

      {(activeTab === 'calendar' ||
        (activeTab === 'frontDesk' && frontDeskSubTab === 'calendar')) && (
        <CalendarBookingView
          rooms={appRooms}
          bookings={appBookings}
          checkins={appCheckins}
          roomBlocks={roomBlocks}
          hubBookings={bookings}
          currentRole={currentRole}
          loggedInUser={loggedInUser}
          autoMarkDirtyOnCheckout={hotelSettings?.autoMarkDirtyOnCheckout !== false}
          allowBackDatedCheckIn={Boolean(hotelSettings?.allowBackDatedCheckIn)}
          setActiveTab={setActiveTab}
          setFrontDeskSubTab={setFrontDeskSubTab}
          onUpdateBookings={(b) => onUpdateBookings && onUpdateBookings(b)}
          onUpdateRooms={(r) => onUpdateRooms && onUpdateRooms(r)}
          onUpdateCheckins={(c) => onUpdateCheckins && onUpdateCheckins(c)}
          onAddAuditLog={onAddAuditLog}
          onSelectHubBooking={(b) => setSelectedBookingForDrawer(b)}
          onOpenCheckInHub={(b) => handleRedirectToFullCheckInPage(b)}
          onOpenCheckOutHub={(b) => setCheckoutClearanceBooking(b)}
          onCancelOrNoShowHub={handleCancelOrNoShowBooking}
        />
      )}

      {activeTab === 'invoice' && (
        <InvoiceModule
          activeSubTab={invoiceSubTab}
          onSubTabChange={setInvoiceSubTab}
          invoices={invoices}
          appInvoices={appInvoices as any[]}
          bookings={bookings}
          billSettings={billSettings}
          hotelSettings={hotelSettings}
          appBookings={appBookings}
          appCheckins={appCheckins}
          posOrders={appPosOrders}
          laundryOrders={appLaundryOrders}
          waterBottles={appWaterBottles}
          rooms={appRooms}
          onOpenInvoiceModal={(b, scope, invRec) =>
            setInvoiceModalState({
              booking: b,
              scope,
              invoiceRecord: invRec || findPrimaryInvoiceForBooking(b),
            })
          }
          onOpenRecordPayment={(b) => setPaymentBooking(b)}
          onCreateSeparateInvoice={handleCreateSeparateInvoiceInHub}
          onEditInvoice={(invRec) => setEditInvoiceId(invRec.id)}
        />
      )}

      {activeTab === 'rooms' && (
        <RoomManagementView
          rooms={appRooms}
          currentRole={currentRole as any}
          onUpdateRooms={(r) => onUpdateRooms && onUpdateRooms(r)}
          bookings={appBookings}
          onUpdateBookings={(b) => onUpdateBookings && onUpdateBookings(b)}
          activeSubTab={roomSubTab}
          onSubTabChange={(st) => setRoomSubTab && setRoomSubTab(st)}
          hotelSettings={{
            id: selectedHotelId,
            name: hotelName || 'Hotel Royal Palace',
            gstNumber: hotelGst || '',
            phone: hotelPhone || '',
            email: hotelEmail || '',
            address: hotelAddress || '',
            ...effectiveHotelProfile,
            ...(hotelSettings || {}),
          } as any}
          onUpdateHotelSettings={(updated) => {
            if (onUpdateHotelSettings) onUpdateHotelSettings(updated);
            logAudit('Room Management', 'Settings Updated', 'Updated room & hotel tariff settings', 'info');
          }}
          auditLogs={appAuditLogs}
          onAddAuditLog={(action, details) => logAudit('Room Management', action, details, 'info')}
        />
      )}
    </>
  );
};
