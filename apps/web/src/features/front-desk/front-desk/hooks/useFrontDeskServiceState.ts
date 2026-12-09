import React, { useState, useRef, useEffect } from 'react';
import { Booking, GuestCheckIn, WaterBottleRecord, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';
import { showToast, showConfirmToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import type { createSaveInHouseGuest } from '../utils/createSaveInHouseGuest';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useFrontDeskServiceState(model: ReturnType<typeof createSaveInHouseGuest>) {
  const {
    applyEditInHouseGuestChanges, currentSubTab, checkins, handleOpenGuestOnCheckInForm,
    inventoryProducts, hotelSettings, selectedHotelId, onUpdateInventoryProducts,
    onUpdateInventoryMovements, loggedInUser, currentRole, inventoryStockMovements, onUpdateHotelSettings,
    onAddAuditLog, onUpdateWaterBottles, waterBottles, onUpdateCheckins, bookings, rooms,
    setSelectedBookingForCheckin, onSelectSubTab, handleOpenCheckoutConfirmModal,
    setSelectedBookingForInvoice,
  } = model;

  const handleSaveEditInHouseGuest = (e: React.FormEvent) => {
    e.preventDefault();
    applyEditInHouseGuestChanges(false);
  };

  // Auto-open Edit Checked-In Guest modal when routed from BookingDetailsDrawer -> Edit Details (UI-BUG-03 Part B)
  useEffect(() => {
    if (currentSubTab !== 'inhouse') return;
    try {
      const targetId = sessionStorage.getItem('pms_open_edit_guest_id');
      if (!targetId) return;
      const targetGuest = checkins.find(
        (c) => c.id === targetId || (c as any).bookingId === targetId
      );
      if (targetGuest && !targetGuest.checkedOutDateTime) {
        sessionStorage.removeItem('pms_open_edit_guest_id');
        handleOpenGuestOnCheckInForm(targetGuest, false);
      } else if (targetGuest) {
        // Guest is already checked out: clear pending edit trigger so user lands cleanly on Checked-Out History
        sessionStorage.removeItem('pms_open_edit_guest_id');
      }
    } catch {
      // ignore storage errors
    }
  }, [currentSubTab, checkins]);
  
  // Find water bottle product in inventory for current hotel (declared before state hooks that read it)
  const waterBottleInventoryProduct = inventoryProducts.find(
    p =>
      p.name.toLowerCase().includes('water bottle') ||
      p.name.toLowerCase().includes('drinking water') ||
      p.name.toLowerCase().includes('mineral water') ||
      p.name.toLowerCase() === 'water' ||
      ((p as any).sku && String((p as any).sku).toUpperCase().includes('WATER'))
  );

  // Water Bottle & Service Requests State (user-configured rate ONLY — no hardcoded ₹20 default)
  const defaultWaterBottleRate = Math.max(
    0,
    Number(waterBottleInventoryProduct?.sellingPrice || hotelSettings?.waterBottleRate || 0)
  );
  const [showWaterBottleModal, setShowWaterBottleModal] = useState(false);
  const [waterModalTab, setWaterModalTab] = useState<'allocate' | 'stock'>('allocate');
  const [addWaterStockQty, setAddWaterStockQty] = useState<number>(24);
  const [addWaterSellingRate, setAddWaterSellingRate] = useState<number | ''>('');
  const [addWaterCostRate, setAddWaterCostRate] = useState<number | ''>('');
  const [editingWaterBottleRecord, setEditingWaterBottleRecord] = useState<WaterBottleRecord | null>(null);
  const [waterRoomNo, setWaterRoomNo] = useState('');
  const [waterQuantity, setWaterQuantity] = useState(1);
  const [waterIsChargeable, setWaterIsChargeable] = useState(false);
  const [waterUnitPrice, setWaterUnitPrice] = useState<number>(() =>
    Math.max(0, Number(waterBottleInventoryProduct?.sellingPrice || hotelSettings?.waterBottleRate || 0))
  );

  React.useEffect(() => {
    if (!showWaterBottleModal && !editingWaterBottleRecord) {
      setWaterUnitPrice(
        Math.max(0, Number(waterBottleInventoryProduct?.sellingPrice || hotelSettings?.waterBottleRate || 0))
      );
    }
  }, [waterBottleInventoryProduct?.sellingPrice, hotelSettings?.waterBottleRate, showWaterBottleModal, editingWaterBottleRecord]);

  React.useEffect(() => {
    if (currentSubTab === 'services') {
      try {
        if (sessionStorage.getItem('pms_open_water_modal') === '1') {
          sessionStorage.removeItem('pms_open_water_modal');
          setEditingWaterBottleRecord(null);
          setWaterModalTab('allocate');
          setWaterRoomNo('');
          setWaterQuantity(1);
          setWaterIsChargeable(false);
          setWaterUnitPrice(
            Math.max(0, Number(waterBottleInventoryProduct?.sellingPrice || hotelSettings?.waterBottleRate || 0))
          );
          setShowWaterBottleModal(true);
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [currentSubTab, waterBottleInventoryProduct?.sellingPrice, hotelSettings?.waterBottleRate]);

  const handleAddWaterStockDirect = (e: React.FormEvent) => {
    e.preventDefault();
    const qtyToAdd = Math.max(0, Math.floor(Number(addWaterStockQty) || 0));
    if (qtyToAdd <= 0) {
      showToast('Please enter valid Water Bottle stock quantity to add (>= 1).', 'warning');
      return;
    }
    const sellRate = addWaterSellingRate !== '' ? Math.max(0, Number(addWaterSellingRate) || 0) : Number(waterBottleInventoryProduct?.sellingPrice || 0);
    const costRate = addWaterCostRate !== '' ? Math.max(0, Number(addWaterCostRate) || 0) : Number(waterBottleInventoryProduct?.costPrice || 0);
    const currentHotelId =
      selectedHotelId ||
      (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
      hotelSettings?.id ||
      'hotel-1';

    const prevStock = Number(waterBottleInventoryProduct?.currentStock || 0);
    const nextStock = prevStock + qtyToAdd;
    const prodId = waterBottleInventoryProduct?.id || `inv-prod-water-${currentHotelId}`;
    const updatedWaterProd: InventoryProduct = {
      ...(waterBottleInventoryProduct || {
        id: prodId,
        hotelId: currentHotelId,
        name: 'Packaged Drinking Water (1L)',
        code: 'WATER-1L',
        category: 'Housekeeping / F&B',
        sku: 'WATER-1L',
        unit: 'Bottles',
        minimumStock: 5,
        minStockAlert: 5,
      }),
      currentStock: nextStock,
      purchasePrice: costRate,
      costPrice: costRate,
      sellingPrice: sellRate,
      status: nextStock <= 0 ? 'Out of Stock' : nextStock <= 5 ? 'Low Stock' : 'In Stock',
      lastRestockedDate: getTodayIst(),
      lastUpdated: new Date().toISOString(),
    };

    if (onUpdateInventoryProducts) {
      const exists = inventoryProducts.some(p => p.id === updatedWaterProd.id);
      const nextList = exists
        ? inventoryProducts.map(p => (p.id === updatedWaterProd.id ? updatedWaterProd : p))
        : [updatedWaterProd, ...inventoryProducts];
      onUpdateInventoryProducts(nextList);
    }

    if (onUpdateInventoryMovements) {
      const mov: InventoryStockMovement = {
        id: `MOV-WB-IN-${Date.now()}`,
        hotelId: currentHotelId,
        productId: updatedWaterProd.id,
        productName: updatedWaterProd.name,
        type: 'IN',
        quantity: qtyToAdd,
        previousStock: prevStock,
        newStock: nextStock,
        date: getTodayIst(),
        time: new Date().toLocaleTimeString(),
        referenceType: 'Purchase' as any,
        notes: `Added ${qtyToAdd} Water Bottles to Inventory${sellRate > 0 ? ` (Selling Rate: ₹${sellRate}/bottle)` : ''}`,
        performedBy: loggedInUser || currentRole || 'Front Desk',
      };
      onUpdateInventoryMovements([mov, ...inventoryStockMovements]);
    }

    if (sellRate > 0) {
      setWaterUnitPrice(sellRate);
      if (Number(hotelSettings?.waterBottleRate || 0) !== sellRate) {
        onUpdateHotelSettings({ ...hotelSettings, waterBottleRate: sellRate });
      }
    }

    onAddAuditLog(
      'Water Bottle Stock Added',
      `Added ${qtyToAdd} bottles to Packaged Drinking Water (1L) inventory (Stock: ${prevStock} → ${nextStock}${sellRate > 0 ? `, Rate: ₹${sellRate}/bottle` : ''}).`
    );
    showToast(`Added ${qtyToAdd} Water Bottles to Inventory! Total Available: ${nextStock} Bottles.`, 'success');
    setWaterModalTab('allocate');
  };

  const handleStartEditWaterBottle = (wb: WaterBottleRecord) => {
    setEditingWaterBottleRecord(wb);
    setWaterRoomNo(wb.roomNumber || '');
    setWaterQuantity(wb.quantity || 1);
    setWaterIsChargeable(Boolean(wb.isChargeable));
    setWaterUnitPrice(
      wb.unitPrice !== undefined && wb.unitPrice > 0
        ? wb.unitPrice
        : wb.chargeAmount && wb.quantity
        ? r2(wb.chargeAmount / wb.quantity)
        : defaultWaterBottleRate
    );
    setShowWaterBottleModal(true);
  };

  const handleDeleteWaterBottle = async (recordId: string) => {
    const ok = await showConfirmToast({
      title: 'Delete Water Bottle Entry',
      message: 'Are you sure you want to delete this water bottle log entry?',
      confirmLabel: 'Yes, Delete',
      cancelLabel: 'Cancel',
      severity: 'warning',
    });
    if (!ok) return;
    if (onUpdateWaterBottles) {
      onUpdateWaterBottles(waterBottles.filter(w => w.id !== recordId));
      // Also remove corresponding EC-WB-<id> & ALLOC-WB-<id> from guest check-in folios
      const ecId = `EC-WB-${recordId}`;
      const allocId = `ALLOC-WB-${recordId}`;
      const cleanedCheckins = checkins.map(c => {
        const prevExtras = c.extraCharges || [];
        const removedExtra = prevExtras.find(
          ec => ec.id === ecId || (ec.sourceType === 'water_bottle' && ec.sourceId === recordId)
        );
        const nextExtras = prevExtras.filter(
          ec => ec.id !== ecId && !(ec.sourceType === 'water_bottle' && ec.sourceId === recordId)
        );
        const nextAlloc = (c.allocatedServices || []).filter(s => s.id !== allocId);
        if (nextExtras.length === prevExtras.length && nextAlloc.length === (c.allocatedServices || []).length) {
          return c;
        }
        return {
          ...c,
          extraCharges: nextExtras,
          allocatedServices: nextAlloc,
          pendingAmount: removedExtra
            ? Math.max(0, r2(Number(c.pendingAmount || 0) - Number(removedExtra.amount || 0)))
            : c.pendingAmount,
        };
      });
      onUpdateCheckins(cleanedCheckins);
      onAddAuditLog('Water Bottle Log Deleted', `Deleted water bottle record ${recordId}`);
      showToast('Water bottle log entry deleted.', 'info');
    }
  };

  const handleDeleteAllocatedService = async (recordId: string) => {
    const ok = await showConfirmToast({
      title: 'Remove Allocated Service',
      message: 'Are you sure you want to remove this allocated room service?',
      confirmLabel: 'Yes, Remove',
      cancelLabel: 'Cancel',
      severity: 'warning',
    });
    if (!ok) return;
    if (onUpdateWaterBottles) {
      onUpdateWaterBottles(waterBottles.filter(w => w.id !== recordId));
      onAddAuditLog('Room Service Removed', `Removed allocated room service ${recordId}`);
      showToast('Allocated room service removed.', 'info');
    }
  };

  // Add Service & Allocate Service State
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceAmount, setNewServiceAmount] = useState('');
  const [isSavingService, setIsSavingService] = useState(false);
  const [createServiceReqId, setCreateServiceReqId] = useState('');
  const savingServiceLockRef = useRef(false);

  const [showAllocateServiceModal, setShowAllocateServiceModal] = useState(false);
  const [selectedServiceRoomNo, setSelectedServiceRoomNo] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [chargeServiceToGuest, setChargeServiceToGuest] = useState(false);
  const [isAllocatingService, setIsAllocatingService] = useState(false);
  const [allocateServiceReqId, setAllocateServiceReqId] = useState('');
  const allocatingServiceLockRef = useRef(false);

  // Active checkins (not yet checked out) + fallback for any Checked-In booking without a checkin mirror
  const activeCheckins = React.useMemo(() => {
    const activeFromCheckins = checkins.filter(
      c => !c.checkedOutDateTime && String(c.status || '').toLowerCase() !== 'checked out' && String(c.status || '').toLowerCase() !== 'checked-out'
    );
    const existingBookingIds = new Set(activeFromCheckins.map(c => String(c.bookingId || c.id || '').trim()));
    const fallbackFromBookings: GuestCheckIn[] = bookings
      .filter(b => {
        const st = String(b.status || '').toLowerCase().replace(/[-\s]+/g, '');
        const isCheckedInState = Boolean(b.isCheckedIn) || st === 'checkedin';
        const isDone = Boolean(b.isCompleted) || st === 'checkedout' || st === 'cancelled' || st === 'noshow';
        return isCheckedInState && !isDone && !existingBookingIds.has(String(b.id || '').trim());
      })
      .map(b => ({
        id: b.id,
        bookingId: b.id,
        hotelId: b.hotelId,
        guestName: b.guestName,
        mobile: b.mobile,
        email: b.email,
        aadhaarNumber: b.aadhaarNumber || '',
        address: b.address || '',
        roomNumber: b.roomNumber,
        roomType: b.roomType,
        tariff: Number(b.tariff || b.totalAmount || 0),
        checkInDate: b.checkInDate,
        checkOutDate: b.checkOutDate,
        checkInDateTime: b.createdAt || `${b.checkInDate} 12:00`,
        nights: b.nights || 1,
        adults: b.adults || 1,
        children: b.children || 0,
        advanceAmount: Number(b.advanceAmount || 0),
        paymentMethod: b.paymentMethod || 'Cash',
        bookingSource: b.bookingSource || 'Direct',
        status: 'Checked In',
        payments: Array.isArray(b.payments) ? b.payments : [],
        bookedRooms: b.bookedRooms,
      } as unknown as GuestCheckIn));
    return [...activeFromCheckins, ...fallbackFromBookings];
  }, [checkins, bookings]);

  // Segregated records from waterBottles array
  const waterOnlyRecords = waterBottles.filter(w => !w.recordType || w.recordType === 'water');
  const savedServices = waterBottles.filter(w => w.recordType === 'service_catalog');
  const serviceAllocationRecords = waterBottles.filter(w => w.recordType === 'service_allocation');

  // Helper to find active guest stay for a given room number
  const getActiveStayForRoom = (roomNo: string): GuestCheckIn | undefined => {
    if (!roomNo) return undefined;
    return activeCheckins.find(
      c =>
        String(c.roomNumber).trim() === String(roomNo).trim() ||
        (c.bookedRooms || []).some(br => String(br.roomNumber).trim() === String(roomNo).trim())
    );
  };

  // Occupied rooms with an active guest stay in the current hotel
  const occupiedRoomsWithStay = rooms.filter(r => Boolean(getActiveStayForRoom(r.number)));
  const selectedRoomActiveStay = getActiveStayForRoom(selectedServiceRoomNo);
  const selectedServiceConfig = savedServices.find(
    s => String(s.id) === String(selectedServiceId) || String(s.serviceId) === String(selectedServiceId)
  );
  const selectedServiceAmountVal = selectedServiceConfig
    ? Number(selectedServiceConfig.configuredAmount ?? selectedServiceConfig.chargeAmount ?? 0)
    : 0;

  // Nav Menu items mapping: Old Front Desk items + Pre-Arrival Desk
  const preArrivalBookingsList = bookings.filter(
    b =>
      !b.isCheckedIn &&
      !b.isCompleted &&
      b.status !== 'Cancelled' &&
      String(b.status || '').toLowerCase() !== 'checkedout' &&
      String(b.status || '').toLowerCase() !== 'checked out'
  );

  // Helper Check-in handler from Reservations / Dashboard
  const handleTriggerCheckIn = (booking: Booking) => {
    setSelectedBookingForCheckin(booking);
    onSelectSubTab('checkin');
    try {
      if (window.location.pathname !== '/admin/frontDesk/checkin') {
        window.history.pushState({}, '', '/admin/frontDesk/checkin');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  };

  // Helper Check-Out trigger
  const handleTriggerCheckOut = (booking: Booking) => {
    const isAlreadyCheckedOut =
      Boolean(booking.isCompleted) ||
      String(booking.status || '').toLowerCase() === 'checkedout' ||
      String(booking.status || '').toLowerCase() === 'checked out';
    const matchedGuest =
      !isAlreadyCheckedOut &&
      (checkins.find(c => !c.checkedOutDateTime && c.id === booking.id) ||
        checkins.find(c => !c.checkedOutDateTime && c.roomNumber === booking.roomNumber));
    if (matchedGuest) {
      handleOpenCheckoutConfirmModal(matchedGuest);
    } else {
      setSelectedBookingForInvoice(booking);
      onSelectSubTab('billing');
    }
  };

  // Water bottle log save with inventory validation, stock deduction, OUT movement, and Guest Folio / Slip billing

  return {
    ...model,
    waterRoomNo, waterQuantity, getActiveStayForRoom, editingWaterBottleRecord,
    waterBottleInventoryProduct, waterIsChargeable, waterUnitPrice, defaultWaterBottleRate,
    setEditingWaterBottleRecord, setShowWaterBottleModal, setWaterRoomNo, setWaterQuantity,
    setWaterIsChargeable, setWaterUnitPrice, setNewServiceName, setNewServiceAmount,
    setCreateServiceReqId, setIsSavingService, savingServiceLockRef, setShowAddServiceModal,
    isSavingService, newServiceName, newServiceAmount, createServiceReqId, occupiedRoomsWithStay,
    savedServices, setSelectedServiceRoomNo, setSelectedServiceId, setChargeServiceToGuest,
    setAllocateServiceReqId, setIsAllocatingService, allocatingServiceLockRef,
    setShowAllocateServiceModal, isAllocatingService, selectedServiceRoomNo, selectedServiceId,
    selectedServiceConfig, allocateServiceReqId, chargeServiceToGuest, activeCheckins,
    handleTriggerCheckIn, handleTriggerCheckOut, preArrivalBookingsList, waterOnlyRecords,
    serviceAllocationRecords, handleDeleteAllocatedService, handleStartEditWaterBottle,
    handleDeleteWaterBottle, showAddServiceModal, showAllocateServiceModal, selectedRoomActiveStay,
    selectedServiceAmountVal, showWaterBottleModal, setWaterModalTab, waterModalTab,
    setAddWaterSellingRate, setAddWaterCostRate, handleAddWaterStockDirect, addWaterStockQty,
    setAddWaterStockQty, addWaterSellingRate, addWaterCostRate, handleSaveEditInHouseGuest,
  };
}
