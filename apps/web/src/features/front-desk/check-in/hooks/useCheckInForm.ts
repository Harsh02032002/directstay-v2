import React, { useState, useEffect } from 'react';
import { InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { CheckInFormViewProps } from '../types';
import { getTodayDateStr } from '../utils/checkInDates';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useCheckInForm({
  mode = 'checkin',
  onSwitchTab,
  bookings,
  rooms,
  checkins,
  selectedBooking,
  setSelectedBooking,
  onUpdateBookings,
  onUpdateRooms,
  onUpdateCheckins,
  invoices = [],
  onUpdateInvoices,
  currentRole,
  staff,
  onAddAuditLog,
  hotelSettings,
  onUpdateHotelSettings,
  loggedInUser,
  waterBottles,
  onUpdateWaterBottles,
  posOrders = [],
  inventoryProducts = [],
  onUpdateInventoryProducts,
  inventoryStockMovements = [],
  onUpdateInventoryMovements,
  travelAgents = [],
  initialEditCheckIn = null,
  initialViewOnly = false,
  onClearInitialEditCheckIn,
  onBackToInHouse,
}: CheckInFormViewProps) {
  const allowBackDatedCheckIn = Boolean(hotelSettings?.allowBackDatedCheckIn);
  const waterBottleEnabled = Boolean(hotelSettings?.waterBottleEnabled);

  const waterBottleInventoryProduct = (inventoryProducts || []).find(
    p =>
      p.name?.toLowerCase().includes('water bottle') ||
      p.name?.toLowerCase().includes('mineral water') ||
      p.name?.toLowerCase() === 'water' ||
      ((p as any).sku && String((p as any).sku).toUpperCase().includes('WATER'))
  );
  const availableWaterStock = Math.max(0, Number(waterBottleInventoryProduct?.currentStock ?? 0));
  const defaultInventoryWaterRate = Number(
    (waterBottleInventoryProduct as any)?.sellingPrice ||
      (waterBottleInventoryProduct as any)?.unitPrice ||
      hotelSettings?.waterBottleRate ||
      20
  );
  const [complimentaryWaterBottles, setComplimentaryWaterBottles] = useState<number>(() =>
    waterBottleEnabled ? Math.min(2, availableWaterStock) : 0
  );
  const [chargeableWaterBottles, setChargeableWaterBottles] = useState<number>(0);
  const [chargeableWaterRateInput, setChargeableWaterRateInput] = useState<string>(() =>
    String(defaultInventoryWaterRate)
  );
  const waterRateManuallyEditedRef = React.useRef(false);
  const [showQuickAddWaterStock, setShowQuickAddWaterStock] = useState<boolean>(false);
  const [quickWaterAddQty, setQuickWaterAddQty] = useState<string>('24');
  const [quickWaterSellRate, setQuickWaterSellRate] = useState<string>(() =>
    String(defaultInventoryWaterRate)
  );
  const [quickWaterCostRate, setQuickWaterCostRate] = useState<string>('10');

  // Track booking ID created via "Save as Draft" / "Add to Waitlist" in this form session
  // so clicking Draft -> Waitlist -> Reserve & Check-In updates the SAME booking in-place (ZERO duplicates!)
  const [activeSessionBookingId, setActiveSessionBookingId] = useState<string | null>(null);
  // Remembers which booking type (individual / group / corporate / event) the session booking was saved as,
  // so switching type and saving again creates a NEW booking instead of silently overwriting the previous one.
  const activeSessionCategoryRef = React.useRef<string>('');

  useEffect(() => {
    if (!waterBottleEnabled) {
      setComplimentaryWaterBottles(0);
      setChargeableWaterBottles(0);
      return;
    }
    const avail = Math.max(0, Number(waterBottleInventoryProduct?.currentStock ?? 0));
    setComplimentaryWaterBottles(prev => (prev > avail ? avail : prev));
    setChargeableWaterBottles(prev => {
      const maxChargeable = Math.max(0, avail - Math.min(complimentaryWaterBottles, avail));
      return prev > maxChargeable ? maxChargeable : prev;
    });
  }, [waterBottleInventoryProduct?.currentStock, waterBottleEnabled]);

  useEffect(() => {
    if (!waterRateManuallyEditedRef.current) {
      setChargeableWaterRateInput(String(defaultInventoryWaterRate));
      setQuickWaterSellRate(String(defaultInventoryWaterRate));
    }
  }, [defaultInventoryWaterRate]);

  const effectiveChargeableWaterRate = Math.max(
    0,
    Number(chargeableWaterRateInput === '' ? 0 : chargeableWaterRateInput) || 0
  );
  const chargeableWaterTotal = waterBottleEnabled
    ? Math.max(0, Number(chargeableWaterBottles) || 0) * effectiveChargeableWaterRate
    : 0;
  const totalRequestedWaterBottles = waterBottleEnabled
    ? Math.max(0, Number(complimentaryWaterBottles) || 0) +
      Math.max(0, Number(chargeableWaterBottles) || 0)
    : 0;

  const handleQuickAddWaterStockToInventory = () => {
    const qtyToAdd = Math.max(0, Math.floor(Number(quickWaterAddQty) || 0));
    const sellRate = Math.max(0, Number(quickWaterSellRate) || 0);
    const costRate = Math.max(0, Number(quickWaterCostRate) || 0);
    if (qtyToAdd <= 0) {
      showToast('Please enter a valid quantity of water bottles to add (at least 1).', 'warning');
      return;
    }
    if (!onUpdateInventoryProducts) {
      showToast('Inventory update handler is not available on this screen.', 'error');
      return;
    }
    const currentHotelId =
      rooms[0]?.hotelId ||
      (hotelSettings as any)?.id ||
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
      unitPrice: sellRate,
      status: nextStock <= 0 ? 'Out of Stock' : nextStock <= 5 ? 'Low Stock' : 'In Stock',
      lastRestockedDate: getTodayIst(),
      lastUpdated: new Date().toISOString(),
    } as any;

    const exists = (inventoryProducts || []).some(p => p.id === updatedWaterProd.id);
    const nextProds = exists
      ? (inventoryProducts || []).map(p => (p.id === updatedWaterProd.id ? updatedWaterProd : p))
      : [updatedWaterProd, ...(inventoryProducts || [])];
    onUpdateInventoryProducts(nextProds);

    if (onUpdateInventoryMovements) {
      const inMov = {
        id: `MOV-WB-IN-${Date.now()}`,
        productId: updatedWaterProd.id,
        productName: updatedWaterProd.name,
        type: 'IN' as const,
        quantity: qtyToAdd,
        previousStock: prevStock,
        newStock: nextStock,
        date: getTodayDateStr(),
        time: new Date().toLocaleTimeString(),
        referenceType: 'Purchase' as any,
        referenceId: `QUICK-CI-${Date.now()}`,
        notes: `Quick restock from Check-In (+${qtyToAdd} bottles @ ₹${sellRate}/bottle)`,
        performedBy: loggedInUser || 'Admin',
        hotelId: currentHotelId,
      } as unknown as InventoryStockMovement;
      onUpdateInventoryMovements([inMov, ...(inventoryStockMovements || [])]);
    }

    if (sellRate > 0) {
      setChargeableWaterRateInput(String(sellRate));
    }
    setShowQuickAddWaterStock(false);
    showToast(
      `Added ${qtyToAdd} water bottles to Inventory (Stock: ${prevStock} → ${nextStock}, Rate: ₹${sellRate}/bottle).`,
      'success'
    );
  };

  return {
    currentRole, mode, onSwitchTab, selectedBooking, bookings, checkins, waterBottles, hotelSettings,
    onUpdateHotelSettings, onAddAuditLog, initialViewOnly, rooms, activeSessionBookingId,
    activeSessionCategoryRef, initialEditCheckIn, invoices, posOrders, chargeableWaterBottles,
    chargeableWaterTotal, effectiveChargeableWaterRate, travelAgents, loggedInUser,
    setActiveSessionBookingId, setSelectedBooking, onClearInitialEditCheckIn, allowBackDatedCheckIn,
    onUpdateBookings, totalRequestedWaterBottles, waterBottleInventoryProduct, staff,
    complimentaryWaterBottles, onUpdateRooms, onUpdateCheckins, onUpdateInvoices,
    onUpdateInventoryProducts, inventoryProducts, onUpdateInventoryMovements, inventoryStockMovements,
    onUpdateWaterBottles, setChargeableWaterBottles, setComplimentaryWaterBottles, availableWaterStock,
    setShowQuickAddWaterStock, waterRateManuallyEditedRef, onBackToInHouse, waterBottleEnabled,
    showQuickAddWaterStock, quickWaterAddQty, setQuickWaterAddQty, quickWaterSellRate,
    setQuickWaterSellRate, quickWaterCostRate, setQuickWaterCostRate, handleQuickAddWaterStockToInventory,
    chargeableWaterRateInput, setChargeableWaterRateInput, defaultInventoryWaterRate,
  };
}
