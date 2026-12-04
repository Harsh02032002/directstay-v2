import React from 'react';
import { WaterBottleRecord, InventoryProduct, InventoryStockMovement, AllocatedGuestService, ExtraCharge } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';

export function useDashboardData(ctx: any): any {
  const {
    rooms,
    bookings,
    checkins,
    expenses,
    currentRole,
    loggedInUser,
    waterBottles,
    onUpdateWaterBottles,
    onUpdateRooms,
    onUpdateCheckins,
    inventoryProducts,
    onUpdateInventoryProducts,
    inventoryStockMovements,
    onUpdateInventoryMovements,
    selectedHotelId,
    onAddAuditLog,
    setSelectedAiType,
    setAiLoading,
    setAiResult,
    setIsAiDemoMode,
    logRoom,
    setLogRoom,
    logBottleCount,
    logIsChargeable,
    setLogIsChargeable,
    logUnitPrice,
    hkRoom,
    setHkRoom,
    hkStatus,
    setOpsSuccess,
    todayStr,
    occupiedRoomsCount,
    availableRoomsCount,
    dirtyRoomsCount,
    maintenanceRoomsCount,
    reservedRoomsCount,
    occupancyRate,
    activeInvoices,
    todayRevenue,
    monthlyRevenue,
    cashCollection,
    onlineCollection,
    pendingPayments,
    getActiveStayForRoom,
    waterBottleInventoryProduct,
  } = ctx;
  const handleLogWaterBottleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logRoom) {
      showToast('Please select an occupied room.', 'warning');
      return;
    }
    const qty = Math.max(0, Math.floor(Number(logBottleCount) || 0));
    if (qty <= 0) {
      showToast('Please enter a valid water bottle quantity (>= 1).', 'warning');
      return;
    }

    const activeStay = getActiveStayForRoom(logRoom);
    if (!activeStay) {
      showToast(`Room ${logRoom} does not have an active checked-in guest stay.`, 'error');
      return;
    }

    if (waterBottleInventoryProduct && waterBottleInventoryProduct.currentStock < qty) {
      showToast(
        `Note: Store stock for "${waterBottleInventoryProduct.name}" is low (${waterBottleInventoryProduct.currentStock} ${waterBottleInventoryProduct.unit || 'Bottles'}). Logging issue to Room ${logRoom}.`,
        'info'
      );
    }

    const currentHotelId =
      selectedHotelId ||
      (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
      activeStay.hotelId ||
      'hotel-1';

    const recordId = `WB-ADD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const unitPrice = logIsChargeable ? Math.max(0, Number(logUnitPrice) || 30) : 0;
    const totalAmount = logIsChargeable ? parseFloat((qty * unitPrice).toFixed(2)) : 0;
    const folioChargeId = logIsChargeable && totalAmount > 0 ? `EC-WB-${recordId}` : undefined;
    const nowIso = new Date().toISOString();
    const nowTimeStr = nowIso.replace('T', ' ').substring(0, 16);
    const actorLabel = loggedInUser || currentRole || 'Front Desk Staff';

    if (waterBottleInventoryProduct && onUpdateInventoryProducts) {
      const prevStock = Number(waterBottleInventoryProduct.currentStock) || 0;
      const newStock = Math.max(0, prevStock - qty);
      const minAlert = Number(waterBottleInventoryProduct.minStockAlert) || 0;
      const newStatus: InventoryProduct['status'] =
        newStock <= 0 ? 'Out of Stock' : newStock <= minAlert ? 'Low Stock' : 'In Stock';

      onUpdateInventoryProducts(
        inventoryProducts.map(p =>
          p.id === waterBottleInventoryProduct.id
            ? { ...p, currentStock: newStock, status: newStatus, lastUpdated: nowIso }
            : p
        )
      );

      if (onUpdateInventoryMovements) {
        const movement: InventoryStockMovement = {
          id: `MOV-WB-${recordId}`,
          productId: waterBottleInventoryProduct.id,
          productName: waterBottleInventoryProduct.name,
          type: 'OUT',
          quantity: qty,
          previousStock: prevStock,
          newStock,
          date: todayStr,
          time: new Date().toLocaleTimeString(),
          referenceType: 'Housekeeping',
          referenceId: recordId,
          notes: `Water Bottle allocation (${logIsChargeable ? `Chargeable ₹${totalAmount}` : 'Complimentary ₹0'}) to Room ${logRoom} (${activeStay.guestName})`,
          performedBy: actorLabel,
          hotelId: currentHotelId
        };
        onUpdateInventoryMovements([movement, ...inventoryStockMovements]);
      }
    }

    const newRecord: WaterBottleRecord = {
      id: recordId,
      hotelId: currentHotelId,
      roomNumber: logRoom,
      guestName: activeStay.guestName,
      checkInId: activeStay.id,
      checkinId: activeStay.id,
      quantity: qty,
      date: todayStr,
      type: logIsChargeable ? 'Chargeable' : 'Complimentary',
      isChargeable: logIsChargeable,
      unitPrice,
      totalAmount,
      chargeAmount: totalAmount,
      folioChargeId,
      deliveredBy: actorLabel,
      dateTime: nowTimeStr,
      recordType: 'water'
    };
    onUpdateWaterBottles([newRecord, ...waterBottles]);

    if (onUpdateCheckins) {
      const allocEntry: AllocatedGuestService = {
        id: `ALLOC-WB-${recordId}`,
        hotelId: currentHotelId,
        serviceId: 'WATER-BOTTLE',
        serviceName: logIsChargeable
          ? `Water Bottles (${qty} x ₹${unitPrice})`
          : `Water Bottles (${qty} - Complimentary)`,
        configuredAmount: totalAmount,
        chargedAmount: totalAmount,
        isChargeable: Boolean(logIsChargeable && totalAmount > 0),
        roomNumber: logRoom,
        checkInId: activeStay.id,
        guestName: activeStay.guestName,
        allocatedBy: actorLabel,
        dateTime: nowTimeStr
      };

      const updatedCheckins = checkins.map(c => {
        if (c.id !== activeStay.id) return c;
        const prevAllocated = c.allocatedServices || [];
        const nextAllocated = prevAllocated.some(s => s.id === allocEntry.id)
          ? prevAllocated
          : [...prevAllocated, allocEntry];

        if (logIsChargeable && totalAmount > 0 && folioChargeId) {
          const extraCharge: ExtraCharge = {
            id: folioChargeId,
            description: `Chargeable Water Bottles (${qty} x ₹${unitPrice})`,
            amount: totalAmount,
            date: todayStr,
            dateTime: nowTimeStr,
            addedBy: actorLabel,
            sourceType: 'water_bottle',
            sourceId: recordId
          };
          const prevExtras = c.extraCharges || [];
          const alreadyExists = prevExtras.some(
            ec => ec.id === folioChargeId || (ec.sourceType === 'water_bottle' && ec.sourceId === recordId)
          );
          const nextExtras = alreadyExists ? prevExtras : [...prevExtras, extraCharge];
          const nextPending = alreadyExists
            ? c.pendingAmount
            : parseFloat((Number(c.pendingAmount || 0) + totalAmount).toFixed(2));
          return {
            ...c,
            allocatedServices: nextAllocated,
            extraCharges: nextExtras,
            pendingAmount: nextPending
          };
        }

        return {
          ...c,
          allocatedServices: nextAllocated
        };
      });

      onUpdateCheckins(updatedCheckins);
    }

    onAddAuditLog?.(
      'Water Bottle Allocated',
      `Allocated ${qty} mineral water bottle(s) to Room ${logRoom} (${activeStay.guestName}) as ${
        logIsChargeable ? `Chargeable (₹${totalAmount})` : 'Complimentary (₹0)'
      }.`
    );
    setLogRoom('');
    setLogIsChargeable(false);
    setOpsSuccess(
      logIsChargeable
        ? `Allocated ${qty} chargeable water bottle(s) to Room ${logRoom}. ₹${totalAmount} added to folio!`
        : `Allocated ${qty} complimentary water bottle(s) to Room ${logRoom} (₹0 charged)!`
    );
    setTimeout(() => setOpsSuccess(''), 4000);
  };

  const handleUpdateRoomStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hkRoom) {
      showToast('Locate target room directory.', 'warning');
      return;
    }
    const updated = rooms.map(r => r.number === hkRoom ? { ...r, status: hkStatus } : r);
    onUpdateRooms(updated);
    onAddAuditLog?.(
      'Room Status Updated',
      `Room ${hkRoom} status updated to ${hkStatus} via Dashboard quick control.`
    );
    setHkRoom('');
    setOpsSuccess(`Room ${hkRoom} space successfully pivoted to ${hkStatus}!`);
    setTimeout(() => setOpsSuccess(''), 4000);
  };

  const todayArrivals = bookings.filter(b => b.checkInDate === todayStr && b.status === 'Confirmed');
  const todayDepartures = bookings.filter(b => b.checkOutDate === todayStr && b.status === 'Confirmed');

  // Trigger Gemini/Demo analytics engine call
  const triggerAiAnalysis = async (type: string) => {
    setSelectedAiType(type);
    setAiLoading(true);
    setAiResult(null);
    setIsAiDemoMode(false);

    let payload: any = {};
    if (type === 'revenue') {
      payload = {
        todayRevenue,
        monthlyRevenue,
        pendingPayments,
        invoicesCount: activeInvoices.length,
        averageInvoiceAmount: activeInvoices.length > 0 ? Math.round(monthlyRevenue / activeInvoices.length) : 0,
        invoicedSum: activeInvoices.reduce((s, i) => s + i.finalAmount, 0)
      };
    } else if (type === 'occupancy') {
      payload = {
        occupiedRoomsCount,
        availableRoomsCount,
        dirtyRoomsCount,
        maintenanceRoomsCount,
        reservedRoomsCount,
        totalRooms: rooms.length,
        occupancyRate
      };
    } else if (type === 'forecast') {
      payload = {
        todayStr,
        sourceCounts: bookings.reduce((acc: any, b) => {
          acc[b.bookingSource] = (acc[b.bookingSource] || 0) + 1;
          return acc;
        }, {}),
        upcomingNightsMap: bookings.slice(0, 10).map(b => ({
          roomNumber: b.roomNumber,
          roomType: b.roomType,
          nights: b.nights,
          source: b.bookingSource
        }))
      };
    } else if (type === 'monthly') {
      payload = {
        monthlyRevenue,
        cashCollection,
        onlineCollection,
        pendingPayments,
        totalReservations: bookings.length
      };
    } else if (type === 'expense') {
      payload = {
        monthlyRevenue,
        totalExpenses: expenses.reduce((s, e) => s + e.amount, 0),
        expensesByCategory: expenses.reduce((acc: any, e) => {
          acc[e.category] = (acc[e.category] || 0) + e.amount;
          return acc;
        }, {})
      };
    }

    try {
      const response = await fetch('/api/ai/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, data: payload })
      });
      const resData = await response.json();
      setAiResult(resData.text);
      setIsAiDemoMode(resData.isDemo || false);
    } catch (err: any) {
      setAiResult(`### ⚠️ Connection Lost\nCould not compile analytical parameters. Error details: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  return {
    handleLogWaterBottleSubmit,
    handleUpdateRoomStatusSubmit,
    todayArrivals,
    todayDepartures,
    triggerAiAnalysis,
  };
}
