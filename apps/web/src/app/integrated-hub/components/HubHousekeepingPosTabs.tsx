import React from 'react';
import { type PosItem, type LaundryOrder, type LostAndFoundItem, type HousekeepingCleaningLog } from '@directstay/shared/types/pms';
import { PosModule, HousekeepingModule } from '../lazyModules';
import { useIntegratedHub } from '../context';
import { laundryModeOf } from '@directstay/shared/laundry/linenStock';

export const HubHousekeepingPosTabs: React.FC = () => {
  const {
    activeTab,
    selectedHotelId,
    hotelSettings,
    onUpdateHotelSettings,
    currentRole,
    loggedInUser,
    onAddAuditLog,
    appPosItems,
    appPosOrders,
    appLaundryOrders,
    appLostAndFoundItems,
    appCleaningLogs,
    appPosAdvanceBookings,
    appPosCategories,
    appPosTables,
    onUpdatePosItems,
    onUpdatePosOrders,
    onUpdateLaundryOrders,
    onUpdateLostAndFoundItems,
    onUpdateCleaningLogs,
    onUpdatePosAdvanceBookings,
    onUpdatePosCategories,
    onUpdatePosTables,
    billSettings,
    housekeepingSubTab,
    setHousekeepingSubTab,
    posSubTab,
    setPosSubTab,
    bookings,
    rooms,
    tasks,
    setTasks,
    laundryOrders,
    setLaundryOrders,
    lostFound,
    setLostFound,
    posMenu,
    setPosMenu,
    posOrders,
    setPosOrders,
    inventoryItems,
    recordWarehouseStockMovement,
    staff,
    posRoomServiceTarget,
    syncBookingsToDb,
    logAudit,
    handleCompleteTask,
    handleUpdateRoomHousekeeping,
    handleSettlePosOrders,
    reconcileBookingIdsWithPosOrders,
    handleCreatePosOrder,
    effectiveHotelProfile,
    appInventoryProducts,
    appInventorySuppliers,
    appExpenses,
  } = useIntegratedHub();
  return (
    <>
      {activeTab === 'housekeeping' && (
        <HousekeepingModule
          activeSubTab={housekeepingSubTab}
          onSubTabChange={setHousekeepingSubTab}
          rooms={rooms}
          staff={staff}
          tasks={tasks}
          laundryOrders={laundryOrders}
          lostFound={lostFound}
          autoMarkDirtyOnCheckout={hotelSettings?.autoMarkDirtyOnCheckout !== false}
          onToggleAutoMarkDirty={(enabled) => {
            if (onUpdateHotelSettings) {
              onUpdateHotelSettings({ ...(hotelSettings || {}), autoMarkDirtyOnCheckout: enabled });
            }
            logAudit(
              'Housekeeping Settings',
              'Auto-Dirty on Checkout Updated',
              `Set automatic post-checkout room Dirty status to ${enabled ? 'ENABLED' : 'DISABLED'}.`,
              'info'
            );
          }}
          onUpdateRoomHousekeeping={handleUpdateRoomHousekeeping}
          onCompleteTask={handleCompleteTask}
          onAddTask={(t) => {
            const newId = `HK-${Date.now()}`;
            setTasks((prev) => [{ id: newId, ...t }, ...prev]);
            if (onUpdateCleaningLogs) {
              const newLog: HousekeepingCleaningLog = {
                id: newId,
                hotelId: selectedHotelId,
                roomNumber: t.roomNumber,
                assignedStaff: t.assignedTo,
                assignedAt: t.timing || new Date().toLocaleString('en-IN'),
                status: 'Assigned',
                checklistCompleted: [],
                notes: t.description,
              };
              onUpdateCleaningLogs([newLog, ...appCleaningLogs]);
            }
          }}
          linenOrders={appLaundryOrders}
          onSaveLinenOrders={onUpdateLaundryOrders}
          onLinenAudit={(action, details) => logAudit('Laundry', action, details, 'info')}
          linenDesk={{
            hotelId: selectedHotelId,
            currentRole,
            laundryMode: laundryModeOf({ ...(effectiveHotelProfile || {}), ...(hotelSettings || {}) }),
            products: appInventoryProducts || [],
            suppliers: appInventorySuppliers || [],
            orders: appLaundryOrders || [],
            expenses: appExpenses || [],
            rooms,
            staff: staff || [],
          }}
          onAddLaundryOrder={(ord) => {
            const newId = `LND-${Date.now()}`;
            setLaundryOrders((prev) => [{ id: newId, ...ord }, ...prev]);
            // Only the guest staying in the room now is charged (not a later reservation of the same room).
            const roomBilled = ord.paymentStatus === 'Billed to Room' && Boolean(ord.roomNumber) && ord.totalAmount > 0;
            const inHouseBooking = ord.roomNumber
              ? bookings.find(
                  (b) =>
                    b.roomNumbers.includes(ord.roomNumber!) &&
                    b.isCheckedIn &&
                    !b.isCheckedOut &&
                    b.status !== 'Checked Out' &&
                    b.status !== 'Cancelled'
                )
              : undefined;
            if (onUpdateLaundryOrders) {
              const dbLaundry: LaundryOrder = {
                id: newId,
                orderNumber: ord.orderNumber || newId,
                hotelId: selectedHotelId,
                orderType: ord.orderType === 'Hotel Linen' ? 'Hotel Linen Laundry' : 'Guest Laundry',
                roomNumber: ord.roomNumber,
                guestName: ord.guestName,
                ...(inHouseBooking ? { bookingId: inHouseBooking.id, checkInId: inHouseBooking.id } : {}),
                items: [
                  {
                    itemId: `li-${Date.now()}`,
                    name: ord.itemsSummary,
                    unitPrice: ord.totalAmount,
                    quantity: 1,
                    total: ord.totalAmount,
                  },
                ],
                totalAmount: ord.totalAmount,
                paymentStatus: ord.paymentStatus === 'Paid' ? 'Paid' : 'Billed to Room',
                deliveryStatus: 'In Wash',
                date: ord.date,
                handledBy: ord.handledBy,
              };
              onUpdateLaundryOrders([dbLaundry, ...appLaundryOrders]);
            }
            if (roomBilled && inHouseBooking) {
              const nextBookings = bookings.map((b) => {
                if (b.id !== inHouseBooking.id) {
                  return b;
                }
                const newSrv = {
                  // Same id stem and an explicit link, so the bill counts the order and this copy once.
                  id: `SRV-${newId}`,
                  sourceId: newId,
                  bookingId: b.id,
                  orderNumber: ord.orderNumber,
                  roomNumber: ord.roomNumber!,
                  roomName: `Room ${ord.roomNumber}`,
                  serviceType: 'LAUNDRY' as const,
                  description: `Guest Laundry (${ord.itemsSummary})`,
                  itemsSummary: ord.itemsSummary,
                  quantity: 1,
                  amount: ord.totalAmount,
                  taxAmount: 0,
                  dateTime: ord.date,
                  isPaid: false,
                };
                return {
                  ...b,
                  otherServices: [newSrv, ...b.otherServices],
                  otherServicesTotal: b.otherServicesTotal + ord.totalAmount,
                  totalPayable: b.totalPayable + ord.totalAmount,
                  dueAmount: Math.max(0, b.dueAmount + ord.totalAmount),
                };
              });
              syncBookingsToDb(nextBookings);
            }
          }}
          loggedInUser={loggedInUser}
          onAddLostFound={(item) => {
            const newId = `LF-${Date.now()}`;
            const fullRecord = { id: newId, ...item };
            setLostFound((prev) => [fullRecord, ...prev]);
            if (onUpdateLostAndFoundItems) {
              const dbLf: LostAndFoundItem = {
                id: newId,
                hotelId: selectedHotelId,
                recordType: item.recordType || 'found',
                itemName: item.itemName,
                category: (item.category as any) || 'Others',
                description: item.description,
                roomNumber: item.roomNumber,
                bookingId: item.bookingId,
                checkInId: item.checkInId,
                source: item.source || 'Register',
                locationFound: item.locationFound || `Room ${item.roomNumber}`,
                foundByStaff: item.foundBy || loggedInUser || 'Staff',
                dateFound: item.dateFound,
                storageLocation: item.storageLocation,
                guestName: item.guestName,
                guestMobile: item.guestMobile,
                guestEmail: item.guestEmail,
                dateReported: item.dateReported,
                lastSeenLocation: item.lastSeenLocation,
                reportedByStaff: item.reportedByStaff,
                status: item.status || (item.recordType === 'lost' ? 'Lost – Reported' : 'Found – Registered'),
                createdAt: item.createdAt || new Date().toISOString(),
                updatedAt: item.updatedAt || new Date().toISOString(),
                auditHistory: item.auditHistory,
              };
              onUpdateLostAndFoundItems([dbLf, ...appLostAndFoundItems]);
            }
            logAudit('Lost & Found', item.recordType === 'lost' ? 'Lost Item Reported' : 'Found Item Registered', `${item.itemName} (${item.category}, Room ${item.roomNumber || 'N/A'})`, 'info');
          }}
          onUpdateLostFound={(id, patch) => {
            setLostFound((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
            if (onUpdateLostAndFoundItems) {
              const nextDb = appLostAndFoundItems.map((lf) =>
                lf.id === id
                  ? {
                      ...lf,
                      ...patch,
                      claimedByGuest: patch.claimedBy ?? lf.claimedByGuest,
                      foundByStaff: patch.foundBy ?? lf.foundByStaff,
                    }
                  : lf
              );
              onUpdateLostAndFoundItems(nextDb);
            }
          }}
          onUpdateAllLostFound={(nextAll) => {
            setLostFound(nextAll);
            if (onUpdateLostAndFoundItems) {
              const nextDb: LostAndFoundItem[] = nextAll.map((it) => ({
                id: it.id,
                hotelId: it.hotelId || selectedHotelId,
                recordType: it.recordType || 'found',
                itemName: it.itemName,
                category: it.category || 'Others',
                description: it.description,
                roomNumber: it.roomNumber,
                bookingId: it.bookingId,
                checkInId: it.checkInId,
                source: it.source,
                locationFound: it.locationFound || `Room ${it.roomNumber}`,
                foundByStaff: it.foundBy || 'Staff',
                dateFound: it.dateFound,
                storageLocation: it.storageLocation,
                guestName: it.guestName,
                guestMobile: it.guestMobile,
                guestEmail: it.guestEmail,
                dateReported: it.dateReported,
                lastSeenLocation: it.lastSeenLocation,
                reportedByStaff: it.reportedByStaff,
                matchedItemId: it.matchedItemId,
                matchedItemName: it.matchedItemName,
                matchedBy: it.matchedBy,
                matchedAt: it.matchedAt,
                matchNotes: it.matchNotes,
                status: it.status,
                claimedByGuest: it.claimedBy,
                claimGuestMobile: it.claimGuestMobile,
                claimIdProof: it.claimIdProof,
                claimDate: it.claimDate,
                returnedBy: it.returnedBy,
                returnNotes: it.returnNotes,
                closedAt: it.closedAt,
                closedBy: it.closedBy,
                closedReason: it.closedReason,
                createdAt: it.createdAt,
                updatedAt: it.updatedAt,
                auditHistory: it.auditHistory,
              }));
              onUpdateLostAndFoundItems(nextDb);
            }
          }}
        />
      )}

      {activeTab === 'pos' && (
        <PosModule
          activeSubTab={posSubTab}
          roomServiceTarget={posRoomServiceTarget}
          onSubTabChange={setPosSubTab}
          menuItems={posMenu}
          orders={posOrders}
          bookings={bookings}
          hotelId={selectedHotelId}
          hotelName={effectiveHotelProfile.name}
          loggedInUser={loggedInUser}
          foodGstRate={billSettings.foodGstRate}
          inventoryItems={inventoryItems}
          hotelSettings={{ ...effectiveHotelProfile, ...(hotelSettings || {}) }}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onRecordStockMovement={recordWarehouseStockMovement}
          posAdvanceBookings={appPosAdvanceBookings}
          onUpdatePosAdvanceBookings={onUpdatePosAdvanceBookings}
          posCategories={appPosCategories}
          onUpdatePosCategories={onUpdatePosCategories}
          posTables={appPosTables}
          onUpdatePosTables={onUpdatePosTables}
          currentRole={currentRole}
          onAddAuditLog={onAddAuditLog}
          onSettlePosOrders={handleSettlePosOrders}
          onCreatePosOrder={handleCreatePosOrder}
          onUpdateKotStatus={(ordId, status) => {
            setPosOrders((prev) =>
              prev.map((o) => (o.id === ordId ? { ...o, kotStatus: status } : o))
            );
            const nextAppOrders = appPosOrders.map((po) =>
              po.id === ordId
                ? ({
                    ...po,
                    status: status === 'Cancelled' ? 'Cancelled' : po.status,
                    kitchenStatus: status as any,
                    kotStatus: status,
                  } as any)
                : po
            );
            if (onUpdatePosOrders) {
              onUpdatePosOrders(nextAppOrders);
            }
            const targetOrd = appPosOrders.find((po) => po.id === ordId);
            if (targetOrd) {
              reconcileBookingIdsWithPosOrders(
                [targetOrd.bookingId, (targetOrd as any).checkInId, (targetOrd as any).checkinId],
                nextAppOrders,
                status === 'Cancelled' ? [targetOrd as any] : [],
                [targetOrd.roomNumber]
              );
            }
          }}
          onDeletePosOrder={(deletedOrd) => {
            const matchedApp = appPosOrders.find((po) => po.id === deletedOrd.id);
            setPosOrders((prev) => prev.filter((o) => o.id !== deletedOrd.id));
            const nextAppOrders = appPosOrders.filter((po) => po.id !== deletedOrd.id);
            if (onUpdatePosOrders) {
              onUpdatePosOrders(nextAppOrders);
            }
            reconcileBookingIdsWithPosOrders(
              [deletedOrd.bookingId, matchedApp?.bookingId, (matchedApp as any)?.checkInId, (matchedApp as any)?.checkinId],
              nextAppOrders,
              [deletedOrd as any, ...(matchedApp ? [matchedApp as any] : [])],
              [deletedOrd.roomNumber, matchedApp?.roomNumber]
            );
          }}
          onUpdatePosOrder={(updatedOrd) => {
            const prevOrd = posOrders.find((o) => o.id === updatedOrd.id);
            setPosOrders((prev) => prev.map((o) => (o.id === updatedOrd.id ? updatedOrd : o)));
            const nextAppOrders = appPosOrders.map((po) =>
              po.id === updatedOrd.id
                ? ({
                    ...po,
                    orderType:
                      updatedOrd.orderType === 'Room Service'
                        ? 'Room Service'
                        : updatedOrd.orderType === 'Takeaway'
                        ? 'Takeaway'
                        : 'Dine In',
                    roomNumber: updatedOrd.roomNumber,
                    roomName: updatedOrd.roomName,
                    bookingId: updatedOrd.bookingId,
                    tableNo: updatedOrd.tableNumber,
                    tableNumber: updatedOrd.tableNumber,
                    pax: updatedOrd.pax,
                    waiterName: updatedOrd.waiterName,
                    guestName: updatedOrd.customerName,
                    customerName: updatedOrd.customerName,
                    customerPhone: updatedOrd.customerPhone,
                    subtotal: updatedOrd.subtotal,
                    discount: updatedOrd.discount,
                    packagingCharge: updatedOrd.packagingCharge,
                    taxAmount: updatedOrd.taxAmount,
                    gstAmount: updatedOrd.taxAmount,
                    grandTotal: updatedOrd.grandTotal,
                    totalAmount: updatedOrd.grandTotal,
                    notes: updatedOrd.instructions,
                    instructions: updatedOrd.instructions,
                    pickupTime: updatedOrd.pickupTime,
                    isWithoutGst: updatedOrd.isWithoutGst,
                    gstRate: updatedOrd.gstRate,
                    customerGstin: updatedOrd.customerGstin,
                    companyName: updatedOrd.companyName,
                    customerAddress: updatedOrd.customerAddress,
                    tourNo: updatedOrd.tourNo,
                    nationality: updatedOrd.nationality,
                    date: /^\d{4}-\d{2}-\d{2}/.test(String(updatedOrd.dateTime || '').trim())
                      ? String(updatedOrd.dateTime).trim().slice(0, 10)
                      : po.date,
                    createdAt: updatedOrd.dateTime || (po as any).createdAt || po.date,
                    discountMeta: updatedOrd.discountMeta,
                    settlement: updatedOrd.settlement,
                    priceOverrides: updatedOrd.priceOverrides,
                    bomDeducted: updatedOrd.bomDeducted,
                    bomReversed: updatedOrd.bomReversed,
                    bomDeductionSnapshot: updatedOrd.bomDeductionSnapshot,
                    postToRoomBill:
                      updatedOrd.paymentMethod === 'Room Charge' ||
                      updatedOrd.paymentStatus === 'Unpaid (Room Folio)',
                    status: updatedOrd.isHeld
                      ? 'Held'
                      : updatedOrd.kotStatus === 'Cancelled'
                      ? 'Cancelled'
                      : updatedOrd.paymentStatus === 'Paid'
                      ? 'Settled'
                      : 'KOT Sent',
                    kitchenStatus: updatedOrd.kotStatus as any,
                    kotStatus: updatedOrd.kotStatus,
                    paymentMethod: updatedOrd.paymentMethod as any,
                    paymentStatus: updatedOrd.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid',
                    paymentStatusDetail: updatedOrd.paymentStatus,
                    payments: updatedOrd.payments,
                    amountPaid: updatedOrd.amountPaid,
                    balanceDue: updatedOrd.balanceDue,
                    paymentSummary: updatedOrd.paymentSummary,
                    isOpenCheck: updatedOrd.isOpenCheck,
                    isHeld: updatedOrd.isHeld,
                    holdNote: updatedOrd.holdNote,
                    reprintCount: updatedOrd.reprintCount,
                    pickupStatus: updatedOrd.pickupStatus,
                    voidedAt: updatedOrd.voidedAt,
                    voidReason: updatedOrd.voidReason,
                    voidedBy: updatedOrd.voidedBy,
                    refundAmount: updatedOrd.refundAmount,
                    items: updatedOrd.items.map((it) => ({
                      itemId: it.itemId,
                      itemName: it.name,
                      itemCode: it.itemId.slice(-5).toUpperCase(),
                      quantity: it.qty,
                      price: it.price,
                      taxRate: updatedOrd.isWithoutGst
                        ? 0
                        : (updatedOrd.gstRate ?? billSettings.foodGstRate),
                      total: it.total,
                      menuPrice: it.menuPrice,
                      overrideReason: it.overrideReason,
                      selectedVariant: it.variant,
                      variant: it.variant,
                      selectedAddons: it.addons,
                      addons: it.addons,
                      addonPriceTotal: it.addonPriceTotal,
                      kitchenStation: it.kitchenStation,
                      itemNotes: it.itemNotes,
                      itemDiscount: it.itemDiscount,
                      itemStatus: it.itemStatus,
                    })),
                  } as any)
                : po
            );
            if (onUpdatePosOrders) {
              onUpdatePosOrders(nextAppOrders);
            }
            reconcileBookingIdsWithPosOrders(
              [prevOrd?.bookingId, updatedOrd.bookingId],
              nextAppOrders,
              updatedOrd.kotStatus === 'Cancelled' ? [updatedOrd as any, ...(prevOrd ? [prevOrd as any] : [])] : [],
              [prevOrd?.roomNumber, updatedOrd.roomNumber]
            );
          }}
          onAddMenuItem={(item) => {
            setPosMenu((prev) => [...prev, item]);
            if (onUpdatePosItems) {
              const dbItem: PosItem = {
                ...(item as any),
                id: item.id,
                hotelId: selectedHotelId,
                code: item.code,
                name: item.name,
                category: item.category,
                price: item.price,
                taxRate: item.taxRate,
                isVeg: Boolean(item.isVeg),
                available: item.available !== false,
                kitchenStation: item.kitchenStation,
              };
              onUpdatePosItems([...appPosItems, dbItem]);
            }
          }}
          onUpdateMenuItem={(item) => {
            setPosMenu((prev) => prev.map((m) => (m.id === item.id ? item : m)));
            if (onUpdatePosItems) {
              const dbItem: PosItem = {
                ...(item as any),
                id: item.id,
                hotelId: selectedHotelId,
                code: item.code,
                name: item.name,
                category: item.category,
                price: item.price,
                taxRate: item.taxRate,
                isVeg: Boolean(item.isVeg),
                available: item.available !== false,
                kitchenStation: item.kitchenStation,
              };
              onUpdatePosItems(appPosItems.map((pi) => (pi.id === item.id ? dbItem : pi)));
            }
          }}
          onUpdateAllMenuItems={(items) => {
            setPosMenu(items);
            if (onUpdatePosItems) {
              const updatedById = new Map(
                items.map((item) => [
                  item.id,
                  {
                    ...(item as any),
                    id: item.id,
                    hotelId: selectedHotelId,
                    code: item.code,
                    name: item.name,
                    category: item.category,
                    price: item.price,
                    taxRate: item.taxRate,
                    isVeg: Boolean(item.isVeg),
                    available: item.available !== false,
                    kitchenStation: item.kitchenStation,
                  } as PosItem,
                ])
              );
              onUpdatePosItems(appPosItems.map((pi) => updatedById.get(pi.id) || pi));
            }
          }}
          onDeleteMenuItem={(itemId) => {
            setPosMenu((prev) => prev.filter((m) => m.id !== itemId));
            if (onUpdatePosItems) {
              onUpdatePosItems(appPosItems.filter((pi) => pi.id !== itemId));
            }
          }}
        />
      )}
    </>
  );
};
