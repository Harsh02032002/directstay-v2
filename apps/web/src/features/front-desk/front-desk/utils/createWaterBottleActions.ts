import React from 'react';
import { WaterBottleRecord, AllocatedGuestService, ExtraCharge, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import type { useFrontDeskServiceState } from '../hooks/useFrontDeskServiceState';

export function createWaterBottleActions(model: ReturnType<typeof useFrontDeskServiceState>) {
  const {
    waterRoomNo, waterQuantity, getActiveStayForRoom, editingWaterBottleRecord,
    waterBottleInventoryProduct, waterIsChargeable, waterUnitPrice, selectedHotelId, hotelSettings,
    defaultWaterBottleRate, loggedInUser, currentRole, waterBottles, onUpdateWaterBottles, checkins,
    onUpdateCheckins, onAddAuditLog, setEditingWaterBottleRecord, setShowWaterBottleModal, setWaterRoomNo,
    setWaterQuantity, setWaterIsChargeable, setWaterUnitPrice, onUpdateInventoryProducts,
    inventoryProducts, onUpdateInventoryMovements, inventoryStockMovements,
  } = model;

  const handleSaveWaterBottle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waterRoomNo) {
      showToast('Please select an occupied room.', 'warning');
      return;
    }
    const qty = Math.max(0, Math.floor(Number(waterQuantity) || 0));
    if (qty <= 0) {
      showToast('Please enter a valid water bottle quantity (>= 1).', 'warning');
      return;
    }

    const activeStay = getActiveStayForRoom(waterRoomNo);
    if (!activeStay) {
      showToast(`Room ${waterRoomNo} does not have an active checked-in guest stay.`, 'error');
      return;
    }

    // Strict Inventory Stock Validation before room allocation
    const prevEditQty = editingWaterBottleRecord ? Number(editingWaterBottleRecord.quantity || 0) : 0;
    const availStock = Number(waterBottleInventoryProduct?.currentStock ?? 0) + prevEditQty;
    if (availStock <= 0) {
      showToast(
        'Insufficient Water Bottle stock in Inventory (0 available). If bottles are physically available, please add a stock record in Inventory first.',
        'error'
      );
      return;
    }
    if (availStock < qty) {
      showToast(
        `Insufficient Water Bottle stock in Inventory! Only ${availStock} bottle(s) available while requesting ${qty}. Please add stock in Inventory first.`,
        'error'
      );
      return;
    }

    if (waterIsChargeable && !(Number(waterUnitPrice) > 0)) {
      showToast('Please enter your Rate / Bottle (₹) before saving a chargeable entry.', 'warning');
      return;
    }

    const currentHotelId =
      selectedHotelId ||
      (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
      activeStay.hotelId ||
      hotelSettings?.id ||
      'hotel-1';

    if (editingWaterBottleRecord) {
      const editId = editingWaterBottleRecord.id;
      const parsedUnit = Number(waterUnitPrice);
      const unitPrice = waterIsChargeable
        ? Math.max(0, Number.isFinite(parsedUnit) ? parsedUnit : defaultWaterBottleRate)
        : 0;
      const totalAmount = waterIsChargeable ? r2(qty * unitPrice) : 0;
      const editFolioChargeId = `EC-WB-${editId}`;
      const editAllocId = `ALLOC-WB-${editId}`;
      const nowIsoEdit = new Date().toISOString();
      const todayEdit = editingWaterBottleRecord.date || nowIsoEdit.split('T')[0];
      const nowTimeEdit = editingWaterBottleRecord.dateTime || nowIsoEdit.replace('T', ' ').substring(0, 16);
      const actorEdit = loggedInUser || currentRole || 'Front Desk Staff';

      const updatedList = waterBottles.map(w => {
        if (w.id === editId) {
          return {
            ...w,
            roomNumber: waterRoomNo,
            guestName: activeStay.guestName,
            checkInId: activeStay.id,
            checkinId: activeStay.id,
            quantity: qty,
            type: (waterIsChargeable ? 'Chargeable' : 'Complimentary') as any,
            isChargeable: waterIsChargeable,
            unitPrice,
            totalAmount,
            chargeAmount: totalAmount,
            folioChargeId: waterIsChargeable && totalAmount > 0 ? editFolioChargeId : undefined,
          };
        }
        return w;
      });
      if (onUpdateWaterBottles) onUpdateWaterBottles(updatedList);

      // Sync edited water bottle record to checkins (EC-WB-<id> & ALLOC-WB-<id> -> fixes C6)
      const updatedAllocEntry: AllocatedGuestService = {
        id: editAllocId,
        hotelId: currentHotelId,
        serviceId: 'WATER-BOTTLE',
        serviceName: waterIsChargeable
          ? `Water Bottles (${qty} x ₹${unitPrice})`
          : `Water Bottles (${qty} - Complimentary)`,
        configuredAmount: totalAmount,
        chargedAmount: totalAmount,
        isChargeable: Boolean(waterIsChargeable && totalAmount > 0),
        roomNumber: waterRoomNo,
        checkInId: activeStay.id,
        guestName: activeStay.guestName,
        allocatedBy: actorEdit,
        dateTime: nowTimeEdit,
      };

      const syncedCheckins = checkins.map(c => {
        const prevExtras = c.extraCharges || [];
        const prevAllocated = c.allocatedServices || [];
        const existingEc = prevExtras.find(
          ec => ec.id === editFolioChargeId || (ec.sourceType === 'water_bottle' && ec.sourceId === editId)
        );
        const filteredExtras = prevExtras.filter(
          ec => ec.id !== editFolioChargeId && !(ec.sourceType === 'water_bottle' && ec.sourceId === editId)
        );
        const filteredAllocated = prevAllocated.filter(s => s.id !== editAllocId);

        if (c.id !== activeStay.id) {
          // If room/stay changed, clean up old stay's folio
          if (filteredExtras.length === prevExtras.length && filteredAllocated.length === prevAllocated.length) {
            return c;
          }
          return {
            ...c,
            extraCharges: filteredExtras,
            allocatedServices: filteredAllocated,
            pendingAmount: existingEc
              ? Math.max(0, r2(Number(c.pendingAmount || 0) - Number(existingEc.amount || 0)))
              : c.pendingAmount,
          };
        }

        const nextAllocated = [...filteredAllocated, updatedAllocEntry];
        const prevAmt = Number(existingEc?.amount || 0);

        if (waterIsChargeable && totalAmount > 0) {
          const updatedExtra: ExtraCharge = {
            id: editFolioChargeId,
            category: 'Water Bottle' as any,
            description: `Chargeable Water Bottles (${qty} x ₹${unitPrice})`,
            amount: totalAmount,
            dateTime: nowTimeEdit,
            sourceType: 'water_bottle',
            sourceId: editId,
          };
          return {
            ...c,
            allocatedServices: nextAllocated,
            extraCharges: [...filteredExtras, updatedExtra],
            pendingAmount: Math.max(0, r2(Number(c.pendingAmount || 0) - prevAmt + totalAmount)),
          };
        }

        return {
          ...c,
          allocatedServices: nextAllocated,
          extraCharges: filteredExtras,
          pendingAmount: Math.max(0, r2(Number(c.pendingAmount || 0) - prevAmt)),
        };
      });
      onUpdateCheckins(syncedCheckins);

      onAddAuditLog('Water Bottle Log Updated', `Updated water bottle record ${editId} for Room ${waterRoomNo}`);
      showToast('Water bottle log entry & guest folio updated successfully.', 'success');
      setEditingWaterBottleRecord(null);
      setShowWaterBottleModal(false);
      setWaterRoomNo('');
      setWaterQuantity(2);
      setWaterIsChargeable(false);
      setWaterUnitPrice(defaultWaterBottleRate);
      return;
    }

    const recordId = `WB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const parsedNewUnit = Number(waterUnitPrice);
    const unitPrice = waterIsChargeable
      ? Math.max(0, Number.isFinite(parsedNewUnit) ? parsedNewUnit : defaultWaterBottleRate)
      : 0;
    const totalAmount = waterIsChargeable ? r2(qty * unitPrice) : 0;
    const folioChargeId = waterIsChargeable && totalAmount > 0 ? `EC-WB-${recordId}` : undefined;
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];
    const nowTimeStr = nowIso.replace('T', ' ').substring(0, 16);
    const actorLabel = loggedInUser || currentRole || 'Front Desk Staff';

    // 1. Deduct inventory stock & record OUT movement if tracked product exists
    if (waterBottleInventoryProduct && onUpdateInventoryProducts) {
      const prevStock = Number(waterBottleInventoryProduct.currentStock) || 0;
      const newStock = Math.max(0, prevStock - qty);
      const minAlert = Number((waterBottleInventoryProduct as any).minStockAlert ?? (waterBottleInventoryProduct as any).reorderLevel) || 0;
      const newStatus: InventoryProduct['status'] =
        newStock <= 0 ? 'Out of Stock' : newStock <= minAlert ? 'Low Stock' : 'In Stock';

      onUpdateInventoryProducts(
        inventoryProducts.map(p =>
          p.id === waterBottleInventoryProduct.id
            ? { ...p, currentStock: newStock, status: newStatus, lastUpdated: nowIso }
            : p
        )
      );

      if (newStock === 0) {
        showToast('Water Bottle allocated! Alert: Water Bottle stock in Inventory is now 0 — please restock in Inventory Store.', 'warning');
      } else if (newStock <= 5) {
        showToast(`Low Stock Alert: Only ${newStock} water bottle(s) remaining in Inventory.`, 'warning');
      }

      if (onUpdateInventoryMovements) {
        const movement = {
          id: `MOV-WB-${recordId}`,
          productId: waterBottleInventoryProduct.id,
          productName: waterBottleInventoryProduct.name,
          type: 'OUT' as const,
          quantity: qty,
          previousStock: prevStock,
          newStock,
          date: todayStr,
          time: new Date().toLocaleTimeString(),
          referenceType: 'Housekeeping' as any,
          referenceId: recordId,
          notes: `Water Bottle allocation (${waterIsChargeable ? `Chargeable ₹${totalAmount}` : 'Complimentary ₹0'}) to Room ${waterRoomNo} (${activeStay.guestName})`,
          performedBy: actorLabel,
          hotelId: currentHotelId
        } as unknown as InventoryStockMovement;
        onUpdateInventoryMovements([movement, ...inventoryStockMovements]);
      }
    }

    // 2. Create WaterBottleRecord
    const newRecord = {
      id: recordId,
      hotelId: currentHotelId,
      roomNumber: waterRoomNo,
      guestName: activeStay.guestName,
      checkInId: activeStay.id,
      checkinId: activeStay.id,
      quantity: qty,
      date: todayStr,
      type: waterIsChargeable ? 'Chargeable' : 'Complimentary',
      isChargeable: waterIsChargeable,
      unitPrice,
      totalAmount,
      chargeAmount: totalAmount,
      folioChargeId,
      deliveredBy: actorLabel,
      dateTime: nowTimeStr,
      recordType: 'water'
    } as unknown as WaterBottleRecord;

    if (onUpdateWaterBottles) {
      onUpdateWaterBottles([newRecord, ...waterBottles]);
    }

    // 3. Sync to active Guest Stay (Chargeable -> ExtraCharge EC-WB-* + AllocatedService; Complimentary -> ₹0 AllocatedService ONLY)
    const allocEntry: AllocatedGuestService = {
      id: `ALLOC-WB-${recordId}`,
      hotelId: currentHotelId,
      serviceId: 'WATER-BOTTLE',
      serviceName: waterIsChargeable
        ? `Water Bottles (${qty} x ₹${unitPrice})`
        : `Water Bottles (${qty} - Complimentary)`,
      configuredAmount: totalAmount,
      chargedAmount: totalAmount,
      isChargeable: Boolean(waterIsChargeable && totalAmount > 0),
      roomNumber: waterRoomNo,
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

      if (waterIsChargeable && totalAmount > 0 && folioChargeId) {
        const extraCharge: ExtraCharge = {
          id: folioChargeId,
          category: 'Water Bottle' as any,
          description: `Chargeable Water Bottles (${qty} x ₹${unitPrice})`,
          amount: totalAmount,
          dateTime: nowTimeStr,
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

      // Complimentary: ₹0, never added to extraCharges or pendingAmount
      return {
        ...c,
        allocatedServices: nextAllocated
      };
    });

    onUpdateCheckins(updatedCheckins);

    onAddAuditLog(
      'Water Bottle Allocation',
      `Allocated ${qty} water bottle(s) to Room ${waterRoomNo} (${activeStay.guestName}) as ${
        waterIsChargeable ? `Chargeable (₹${totalAmount} added to folio)` : 'Complimentary (₹0)'
      }`
    );

    showToast(
      waterIsChargeable
        ? `Allocated ${qty} water bottle(s) to Room ${waterRoomNo}. ₹${totalAmount} added to ${activeStay.guestName}'s folio.`
        : `Allocated ${qty} complimentary water bottle(s) to Room ${waterRoomNo} (₹0 charged).`,
      'success'
    );

    setShowWaterBottleModal(false);
    setWaterRoomNo('');
    setWaterQuantity(2);
    setWaterIsChargeable(false);
  };

  const getActiveSessionToken = (): string => {
    if (typeof window === 'undefined') return '';
    return (
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      ''
    );
  };

  const buildAuthHeaders = (): Record<string, string> => {
    const token = getActiveSessionToken();
    const hotelId =
      selectedHotelId ||
      hotelSettings?.id ||
      (typeof window !== 'undefined' ? sessionStorage.getItem('pms_hotel_id') : '') ||
      'hotel-1';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-user-role': currentRole || 'Admin',
      'x-hotel-id': hotelId,
      'x-user-name': loggedInUser || currentRole || 'Front Desk Staff'
    };
    if (token) {
      headers['x-session-token'] = token;
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  // 1. Add Service (Service Name + Amount ₹)

  return {
    ...model,
    buildAuthHeaders, getActiveSessionToken, handleSaveWaterBottle,
  };
}
