/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useState } from 'react';
import { PosMenuItem, PosOrderRecord } from '@directstay/shared/types/hub';
import { type PosTableRecord } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { r4, resolveDefaultVariantForItem, getConfiguredMenuUnitPrice, isManualPriceOverride } from '@directstay/shared/billing/posBilling';
import { PosInvoiceFormat, resolvePosCapabilities, writeStoredPosFacilityFallback } from '../../posConfigHelpers';
import type { PosModuleProps, RestaurantTableConfig, CartLine } from '../types';
import { makeCartLineId } from '../utils/posHelpers';

export function usePosModuleState({
  activeSubTab,
  roomServiceTarget,
  onSubTabChange,
  menuItems,
  orders,
  bookings,
  hotelId = 'hotel-1',
  hotelName = 'Hotel Royal Palace',
  loggedInUser = 'Admin',
  foodGstRate,
  posAdvanceBookings = [],
  onUpdatePosAdvanceBookings,
  posCategories = [],
  onUpdatePosCategories,
  posTables = [],
  onUpdatePosTables,
  currentRole = 'Admin',
  onAddAuditLog,
  onSettlePosOrders,
  onCreatePosOrder,
  onUpdateKotStatus,
  onUpdatePosOrder,
  onDeletePosOrder,
  onAddMenuItem,
  onUpdateMenuItem,
  onUpdateAllMenuItems,
  onDeleteMenuItem,
  inventoryItems = [],
  hotelSettings,
  onUpdateHotelSettings,
  onRecordStockMovement,
}: PosModuleProps): any {
  // Per-hotel POS Facility Configuration (In-House Kitchen & In-House Café / Restaurant & A4 Invoice Settings)
  const [facilityOverrides, setFacilityOverrides] = useState<{
    inHouseKitchenAvailable?: boolean;
    inHouseRestaurantAvailable?: boolean;
    posOutletName?: string;
    posA4InvoiceEnabled?: boolean;
    posDefaultInvoiceFormat?: PosInvoiceFormat;
    posFssaiNumber?: string;
    posLogoUrl?: string;
    posRestaurantName?: string;
    posPricesIncludeGst?: boolean;
  }>({});

  useEffect(() => {
    setFacilityOverrides({});
  }, [
    hotelId,
    hotelSettings?.inHouseKitchenAvailable,
    hotelSettings?.inHouseRestaurantAvailable,
    hotelSettings?.posOutletName,
    hotelSettings?.posA4InvoiceEnabled,
    hotelSettings?.posDefaultInvoiceFormat,
    (hotelSettings as any)?.posFssaiNumber,
    (hotelSettings as any)?.posLogoUrl,
    (hotelSettings as any)?.posRestaurantName,
    (hotelSettings as any)?.posPricesIncludeGst,
  ]);

  const posCapabilities = useMemo(
    () =>
      resolvePosCapabilities(
        {
          ...(hotelSettings || {}),
          ...facilityOverrides,
        },
        hotelId
      ),
    [hotelSettings, facilityOverrides, hotelId]
  );

  const [outletNameInput, setOutletNameInput] = useState<string>(posCapabilities.posOutletName);
  const [fnbGstRateInput, setFnbGstRateInput] = useState<number>(
    Number(hotelSettings?.foodGstRate ?? foodGstRate ?? 5)
  );
  useEffect(() => {
    setOutletNameInput(posCapabilities.posOutletName);
  }, [posCapabilities.posOutletName]);

  const handleSavePosFacilitySettings = (patch: {
    inHouseKitchenAvailable?: boolean;
    inHouseRestaurantAvailable?: boolean;
    posOutletName?: string;
    foodGstRate?: number;
    posA4InvoiceEnabled?: boolean;
    posDefaultInvoiceFormat?: PosInvoiceFormat;
    posFssaiNumber?: string;
    posLogoUrl?: string;
    posRestaurantName?: string;
    posPricesIncludeGst?: boolean;
  }) => {
    const nextKitchen =
      patch.inHouseKitchenAvailable !== undefined
        ? patch.inHouseKitchenAvailable
        : posCapabilities.inHouseKitchenAvailable;
    const nextRestaurant =
      patch.inHouseRestaurantAvailable !== undefined
        ? patch.inHouseRestaurantAvailable
        : posCapabilities.inHouseRestaurantAvailable;
    const nextOutlet =
      patch.posOutletName !== undefined
        ? patch.posOutletName.trim() ||
          (nextRestaurant ? 'Main Restaurant & Room Service' : 'In-Room Dining (Room Service)')
        : posCapabilities.posOutletName;
    const nextA4Enabled =
      patch.posA4InvoiceEnabled !== undefined
        ? patch.posA4InvoiceEnabled
        : posCapabilities.posA4InvoiceEnabled;
    const requestedDefaultFmt =
      patch.posDefaultInvoiceFormat !== undefined
        ? patch.posDefaultInvoiceFormat
        : posCapabilities.posDefaultInvoiceFormat;
    const nextDefaultFormat: PosInvoiceFormat =
      nextA4Enabled && requestedDefaultFmt === 'a4' ? 'a4' : 'thermal';

    const nextFssai =
      patch.posFssaiNumber !== undefined ? patch.posFssaiNumber.trim().toUpperCase() : posCapabilities.posFssaiNumber || '';
    const nextLogo = patch.posLogoUrl !== undefined ? patch.posLogoUrl : posCapabilities.posLogoUrl || '';
    const nextRestaurantName =
      patch.posRestaurantName !== undefined
        ? patch.posRestaurantName.trim()
        : posCapabilities.posRestaurantName || '';
    const nextInclGst =
      patch.posPricesIncludeGst !== undefined ? patch.posPricesIncludeGst : Boolean(posCapabilities.posPricesIncludeGst);

    setFacilityOverrides({
      posFssaiNumber: nextFssai,
      posLogoUrl: nextLogo,
      posRestaurantName: nextRestaurantName,
      posPricesIncludeGst: nextInclGst,
      inHouseKitchenAvailable: nextKitchen,
      inHouseRestaurantAvailable: nextRestaurant,
      posOutletName: nextOutlet,
      posA4InvoiceEnabled: nextA4Enabled,
      posDefaultInvoiceFormat: nextDefaultFormat,
    });

    writeStoredPosFacilityFallback(hotelId, {
      inHouseKitchenAvailable: nextKitchen,
      inHouseRestaurantAvailable: nextRestaurant,
      posOutletName: nextOutlet,
      posA4InvoiceEnabled: nextA4Enabled,
      posDefaultInvoiceFormat: nextDefaultFormat,
    });

    if (onUpdateHotelSettings) {
      onUpdateHotelSettings({
        ...(hotelSettings || { name: hotelName }),
        id: hotelId,
        name: hotelSettings?.name || hotelName,
        inHouseKitchenAvailable: nextKitchen,
        inHouseRestaurantAvailable: nextRestaurant,
        posOutletName: nextOutlet,
        posA4InvoiceEnabled: nextA4Enabled,
        posDefaultInvoiceFormat: nextDefaultFormat,
        posFssaiNumber: nextFssai,
        posLogoUrl: nextLogo,
        posRestaurantName: nextRestaurantName,
        posPricesIncludeGst: nextInclGst,
        ...(patch.foodGstRate !== undefined ? { foodGstRate: patch.foodGstRate } : {}),
      });
    }

    if (onAddAuditLog) {
      onAddAuditLog(
        'POS Configuration Updated',
        `Updated POS settings for ${hotelName} by ${loggedInUser}: In-House Kitchen = ${
          nextKitchen ? 'YES' : 'NO'
        }, In-House Café/Restaurant = ${nextRestaurant ? 'YES' : 'NO'}, A4 Food Invoice = ${
          nextA4Enabled ? 'ON' : 'OFF'
        }, Default Format = ${nextDefaultFormat.toUpperCase()}, Outlet = "${nextOutlet}", Restaurant name on bill = "${
          nextRestaurantName || '-'
        }", FSSAI = "${
          nextFssai || '-'
        }", Menu prices include GST = ${nextInclGst ? 'YES' : 'NO'}.`
      );
    }
    showToast(
      `POS settings updated (Kitchen: ${nextKitchen ? 'ON' : 'OFF'} • A4 Invoice: ${
        nextA4Enabled ? `ON (${nextDefaultFormat.toUpperCase()} default)` : 'OFF'
      })`,
      'success'
    );
  };

  const [historySearch, setHistorySearch] = useState('');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [historyModeFilter, setHistoryModeFilter] = useState<'ALL' | 'Dine In' | 'Takeaway' | 'Room Service'>('ALL');
  const [leftColTab, setLeftColTab] = useState<'tables' | 'orders' | 'bookings'>('tables');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('ALL');
  const [showQuickCatModal, setShowQuickCatModal] = useState<boolean>(false);
  const [quickCatName, setQuickCatName] = useState<string>('');
  const [quickSubName, setQuickSubName] = useState<string>('');
  const [quickTargetCat, setQuickTargetCat] = useState<string>('');
  const [quickMode, setQuickMode] = useState<'category' | 'subcategory'>('category');
  const [mealWindowFilter, setMealWindowFilter] = useState<'All' | 'Breakfast' | 'Lunch' | 'Dinner'>('All');
  const [vegFilter, setVegFilter] = useState<'All' | 'Veg' | 'Non-Veg'>('All');
  const [search, setSearch] = useState('');
  const [leftOrderSearch, setLeftOrderSearch] = useState('');

  const [orderType, setOrderType] = useState<'Room Service' | 'Dine In' | 'Takeaway'>('Dine In');
  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    bookings.find((b) => b.isCheckedIn && !b.isCheckedOut)?.id || ''
  );
  const [tableNumber, setTableNumber] = useState(() => posTables[0]?.number || '');
  const [dineInPax, setDineInPax] = useState<number>(2);
  const [waiterName, setWaiterName] = useState<string>('');
  const [customerNameInput, setCustomerNameInput] = useState<string>('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState<string>('');
  const [packagingCharge, setPackagingCharge] = useState<number | ''>('');
  const [pickupTime, setPickupTime] = useState<string>('');
  const [linkedAdvanceId, setLinkedAdvanceId] = useState<string>('');
  const [advanceDepositCredit, setAdvanceDepositCredit] = useState<number>(0);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [editingOrder, setEditingOrder] = useState<PosOrderRecord | null>(null);
  const [pendingEditAdvanceId, setPendingEditAdvanceId] = useState<string | null>(null);
  const [printingFoodOrder, setPrintingFoodOrder] = useState<PosOrderRecord | null>(null);
  const [invoiceFormatTab, setInvoiceFormatTab] = useState<PosInvoiceFormat>('thermal');

  useEffect(() => {
    if (!printingFoodOrder) return;
    setInvoiceFormatTab(
      posCapabilities.posA4InvoiceEnabled ? posCapabilities.posDefaultInvoiceFormat : 'thermal'
    );
  }, [printingFoodOrder?.id, posCapabilities.posA4InvoiceEnabled, posCapabilities.posDefaultInvoiceFormat]);
  const [printingKotOrder, setPrintingKotOrder] = useState<{ order: PosOrderRecord; isReprint?: boolean } | null>(null);

  // Dynamic Database-Persisted Restaurant Tables (NO hardcoded T-01..T-08 fallback)
  const tableConfigs = useMemo<RestaurantTableConfig[]>(() => {
    return (Array.isArray(posTables) ? posTables : [])
      .filter((t) => t && t.isActive !== false && String(t.status || '') !== 'Inactive')
      .map((t) => ({
        id: t.id,
        tableNumber: String(t.number || t.name || '').trim(),
        floor: String(t.floor || t.zone || 'Main Hall').trim(),
        capacity: Math.max(1, Number(t.capacity) || 4),
        status: t.status || 'Available',
        isActive: t.isActive !== false,
      }))
      .filter((t) => Boolean(t.tableNumber));
  }, [posTables]);

  useEffect(() => {
    if (tableConfigs.length > 0 && (!tableNumber || !tableConfigs.some((t) => t.tableNumber === tableNumber))) {
      setTableNumber(tableConfigs[0].tableNumber);
    } else if (tableConfigs.length === 0 && tableNumber) {
      setTableNumber('');
    }
  }, [tableConfigs, hotelId]);

  const [editingTableOriginalNo, setEditingTableOriginalNo] = useState<string | null>(null);
  const [newTableNo, setNewTableNo] = useState('');
  const [newTableFloor, setNewTableFloor] = useState('Main Hall');
  const [newTableCap, setNewTableCap] = useState<number>(4);
  const [newTableStatus, setNewTableStatus] = useState<'Available' | 'Reserved' | 'Blocked'>('Available');

  const saveTableConfigs = (next: RestaurantTableConfig[]) => {
    const nowIso = new Date().toISOString();
    const dbRecords: PosTableRecord[] = next.map((t, idx) => ({
      id: t.id || `TBL-${hotelId}-${t.tableNumber.replace(/[^A-Za-z0-9]/g, '')}-${idx}`,
      hotelId,
      number: t.tableNumber,
      name: t.tableNumber,
      floor: t.floor || 'Main Hall',
      zone: t.floor || 'Main Hall',
      capacity: Math.max(1, Number(t.capacity) || 4),
      status: t.status || 'Available',
      isActive: t.isActive !== false,
      updatedAt: nowIso,
    }));
    onUpdatePosTables?.(dbRecords);
  };

  // New / Edit Menu Item State (Complete Section 1 Product Management)
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCode, setNewItemCode] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<PosMenuItem['category']>('North Indian');
  const [newItemSubCategory, setNewItemSubCategory] = useState('');
  const [newItemPrice, setNewItemPrice] = useState<number | ''>(180);
  const [newItemCostPrice, setNewItemCostPrice] = useState<number | ''>('');
  const [newItemTaxRate, setNewItemTaxRate] = useState<number>(5);
  const [newItemVeg, setNewItemVeg] = useState<boolean>(true);
  const [newItemStation, setNewItemStation] = useState<string>('Main Kitchen');
  const [newItemPrepTime, setNewItemPrepTime] = useState<number | ''>(15);
  const [newItemImage, setNewItemImage] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemVariantsText, setNewItemVariantsText] = useState(''); // e.g. "Half:160, Full:280"
  const [newItemAddonsText, setNewItemAddonsText] = useState(''); // e.g. "Extra Butter:30, Cheese:50"
  const [newItemMeals, setNewItemMeals] = useState<('Breakfast' | 'Lunch' | 'Dinner' | 'All Day')[]>(['All Day']);
  const [newItemStockTrack, setNewItemStockTrack] = useState<boolean>(false);
  const [newItemStockQty, setNewItemStockQty] = useState<number | ''>('');
  const [newItemAvailable, setNewItemAvailable] = useState<boolean>(true);
  const [newItemActive, setNewItemActive] = useState<boolean>(true);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCatFilter, setCatalogCatFilter] = useState('ALL');
  const [bulkPctInput, setBulkPctInput] = useState<number | ''>('');

  // Recipe Builder State in Menu & Recipe Master (Section 2: BOM & Stock Deduction)
  const [newItemRecipeIngredients, setNewItemRecipeIngredients] = useState<
    { inventoryItemId: string; ingredientName: string; quantity: number; unit: string }[]
  >([]);
  const [recipeSelectItemId, setRecipeSelectItemId] = useState('');
  const [recipeQtyInput, setRecipeQtyInput] = useState<number | ''>('');

  // Multi-Device Synchronization States & Channels (Module 3)
  const POS_SYNC_CHANNEL = 'pms_pos_multi_device_channel';
  const POS_SYNC_STORAGE = 'pms_pos_last_sync_event';
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  const broadcastPosEvent = (type: string, payload?: any) => {
    try {
      const msg = {
        type,
        payload,
        timestamp: Date.now(),
        sender: loggedInUser || 'POS Terminal',
      };
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(POS_SYNC_CHANNEL);
        bc.postMessage(msg);
        bc.close();
      }
      localStorage.setItem(POS_SYNC_STORAGE, JSON.stringify(msg));
    } catch {}
  };

  useEffect(() => {
    const handleSync = () => {
      setLastSyncTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(POS_SYNC_CHANNEL);
        bc.onmessage = handleSync;
      } catch {}
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === POS_SYNC_STORAGE) handleSync();
    };
    window.addEventListener('storage', onStorage);

    const interval = setInterval(handleSync, 6000);

    return () => {
      if (bc) bc.close();
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = () => {
    broadcastPosEvent('MANUAL_SYNC');
    setLastSyncTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    showToast('POS synchronized with multi-device network.', 'success');
  };

  // Dedicated Order Payment / Settle Modal (works for ALL orders: Dine-In, Takeaway, Room Service)
  const [orderPaymentModal, setOrderPaymentModal] = useState<PosOrderRecord | null>(null);
  const [orderPayAmtInput, setOrderPayAmtInput] = useState<number | ''>('');
  const [orderPayMethod, setOrderPayMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer'>('Cash');
  const [orderPayCashTendered, setOrderPayCashTendered] = useState<number | ''>('');
  const [orderPayUpiUtr, setOrderPayUpiUtr] = useState('');
  const [orderPayUpiVerified, setOrderPayUpiVerified] = useState(false);
  const [orderPayCardNetwork, setOrderPayCardNetwork] = useState<'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other'>('Visa');
  const [orderPayCardLast4, setOrderPayCardLast4] = useState('');
  const [orderPayCardTerminal, setOrderPayCardTerminal] = useState('');
  const [orderPayBankName, setOrderPayBankName] = useState('');
  const [orderPayBankRef, setOrderPayBankRef] = useState('');

  // Modal & Settlement States
  const [showAdditionalModal, setShowAdditionalModal] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [voidModalOrder, setVoidModalOrder] = useState<PosOrderRecord | null>(null);
  const [voidReasonInput, setVoidReasonInput] = useState('');
  const [refundAmountInput, setRefundAmountInput] = useState<number | ''>('');

  const inHouseBookings = bookings.filter((b) => b.isCheckedIn && !b.isCheckedOut);
  const activeBooking =
    inHouseBookings.find((b) => b.id === selectedBookingId) ||
    inHouseBookings[0];
  // Room chosen for this room-service order (multi-room stays); falls back to the stay's first room
  const [roomServiceRoomNumber, setRoomServiceRoomNumber] = useState<string>('');
  const activeRoomNumber =
    roomServiceRoomNumber && activeBooking?.roomNumbers?.includes(roomServiceRoomNumber)
      ? roomServiceRoomNumber
      : activeBooking?.roomNumbers?.[0];

  // Opened from a room's "Food" button: switch to Room Service for exactly that stay/room
  useEffect(() => {
    if (!roomServiceTarget?.bookingId) return;
    const target = inHouseBookings.find((b) => b.id === roomServiceTarget.bookingId);
    if (!target) {
      showToast('This guest is not checked in any more, so food cannot be posted to the room.', 'warning');
      return;
    }
    setOrderType('Room Service');
    setSelectedBookingId(target.id);
    setRoomServiceRoomNumber(
      roomServiceTarget.roomNumber && target.roomNumbers.includes(roomServiceTarget.roomNumber)
        ? roomServiceTarget.roomNumber
        : target.roomNumbers[0] || ''
    );
  }, [roomServiceTarget?.nonce]);

  useEffect(() => {
    if (!selectedBookingId && inHouseBookings[0]) {
      setSelectedBookingId(inHouseBookings[0].id);
    } else if (
      selectedBookingId &&
      inHouseBookings.length > 0 &&
      !inHouseBookings.some((b) => b.id === selectedBookingId)
    ) {
      setSelectedBookingId(inHouseBookings[0].id);
    }
  }, [inHouseBookings, selectedBookingId]);

  const getLineConfiguredInfo = (c: Pick<CartLine, 'item' | 'variant' | 'addons'>) =>
    getConfiguredMenuUnitPrice(c.item, c.variant, c.addons);

  const getEffectiveLineUnitPrice = (c: CartLine): number => {
    const { configuredUnitPrice } = getLineConfiguredInfo(c);
    return isManualPriceOverride(c.customUnitPrice, configuredUnitPrice)
      ? r2(c.customUnitPrice as number)
      : configuredUnitPrice;
  };

  const isCartLinePriceOverridden = (c: CartLine): boolean => {
    const { configuredUnitPrice } = getLineConfiguredInfo(c);
    return isManualPriceOverride(c.customUnitPrice, configuredUnitPrice);
  };

  const addToCart = (item: PosMenuItem, explicitVariantName?: string) => {
    if (item.available === false || item.isActive === false) {
      showToast(`"${item.name}" is currently marked Out of Stock / Unavailable.`, 'warning');
      return;
    }
    if (item.stockTracking && (Number(item.currentStock) || 0) <= 0) {
      showToast(`"${item.name}" is Out of Stock (0 remaining).`, 'error');
      return;
    }
    const totalDishQtyInCart = cart
      .filter((c) => c.item.id === item.id)
      .reduce((s, c) => s + c.qty, 0);

    // Check Recipe BOM raw ingredient stock from warehouse (4-decimal exact check)
    if (item.recipeIngredients && item.recipeIngredients.length > 0) {
      const nextDishQty = totalDishQtyInCart + 1;
      const shortageIng = item.recipeIngredients.find((ri) => {
        const inv = inventoryItems.find((i) => i.id === ri.inventoryItemId);
        return inv && r4(Number(inv.currentStock) || 0) < r4(ri.quantity * nextDishQty);
      });
      if (shortageIng) {
        showToast(
          `Cannot add "${item.name}": insufficient "${shortageIng.ingredientName}" in warehouse.`,
          'error'
        );
        return;
      }
    }

    const chosenVariantObj = resolveDefaultVariantForItem(item, explicitVariantName);
    const chosenVariant = chosenVariantObj?.name;
    const targetLineId = makeCartLineId(item.id, chosenVariant, []);

    setCart((prev) => {
      const totalCurrent = prev.filter((c) => c.item.id === item.id).reduce((s, c) => s + c.qty, 0);
      if (item.stockTracking && totalCurrent + 1 > (Number(item.currentStock) || 0)) {
        showToast(`Only ${item.currentStock} unit(s) of "${item.name}" available in stock.`, 'warning');
        return prev;
      }
      const existing = prev.find((c) => c.lineId === targetLineId && c.customUnitPrice === undefined);
      if (existing) {
        return prev.map((c) => (c.lineId === existing.lineId ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          lineId: `${targetLineId}::${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          item,
          qty: 1,
          variant: chosenVariant,
          customUnitPrice: undefined,
        },
      ];
    });
  };

  const updateQty = (lineId: string, delta: number) => {
    setCart((prev) => {
      const targetLine = prev.find((c) => c.lineId === lineId);
      if (!targetLine) return prev;
      const totalDishQty = prev
        .filter((c) => c.item.id === targetLine.item.id)
        .reduce((s, c) => s + c.qty, 0);
      if (delta > 0) {
        if (
          targetLine.item.stockTracking &&
          totalDishQty + delta > (Number(targetLine.item.currentStock) || 0)
        ) {
          showToast(
            `Only ${targetLine.item.currentStock} unit(s) of "${targetLine.item.name}" available in stock.`,
            'warning'
          );
          return prev;
        }
        if (targetLine.item.recipeIngredients && targetLine.item.recipeIngredients.length > 0) {
          const outOfStockIng = targetLine.item.recipeIngredients.find((ri) => {
            const inv = inventoryItems.find((i) => i.id === ri.inventoryItemId);
            return inv && r4(Number(inv.currentStock) || 0) < r4(ri.quantity * (totalDishQty + delta));
          });
          if (outOfStockIng) {
            showToast(
              `Cannot increase "${targetLine.item.name}": insufficient "${outOfStockIng.ingredientName}" in warehouse.`,
              'warning'
            );
            return prev;
          }
        }
      }
      return prev
        .map((c) => (c.lineId === lineId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0);
    });
  };


  return {
    activeSubTab,
    roomServiceTarget,
    onSubTabChange,
    menuItems,
    orders,
    bookings,
    hotelId,
    hotelName,
    loggedInUser,
    foodGstRate,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    posCategories,
    onUpdatePosCategories,
    posTables,
    onUpdatePosTables,
    currentRole,
    onAddAuditLog,
    onSettlePosOrders,
    onCreatePosOrder,
    onUpdateKotStatus,
    onUpdatePosOrder,
    onDeletePosOrder,
    onAddMenuItem,
    onUpdateMenuItem,
    onUpdateAllMenuItems,
    onDeleteMenuItem,
    inventoryItems,
    hotelSettings,
    onUpdateHotelSettings,
    onRecordStockMovement,
    facilityOverrides,
    setFacilityOverrides,
    posCapabilities,
    outletNameInput,
    setOutletNameInput,
    fnbGstRateInput,
    setFnbGstRateInput,
    handleSavePosFacilitySettings,
    historySearch,
    setHistorySearch,
    historyDateFilter,
    setHistoryDateFilter,
    historyModeFilter,
    setHistoryModeFilter,
    leftColTab,
    setLeftColTab,
    selectedCategory,
    setSelectedCategory,
    selectedSubCategory,
    setSelectedSubCategory,
    showQuickCatModal,
    setShowQuickCatModal,
    quickCatName,
    setQuickCatName,
    quickSubName,
    setQuickSubName,
    quickTargetCat,
    setQuickTargetCat,
    quickMode,
    setQuickMode,
    mealWindowFilter,
    setMealWindowFilter,
    vegFilter,
    setVegFilter,
    search,
    setSearch,
    leftOrderSearch,
    setLeftOrderSearch,
    orderType,
    setOrderType,
    selectedBookingId,
    setSelectedBookingId,
    tableNumber,
    setTableNumber,
    dineInPax,
    setDineInPax,
    waiterName,
    setWaiterName,
    customerNameInput,
    setCustomerNameInput,
    customerPhoneInput,
    setCustomerPhoneInput,
    packagingCharge,
    setPackagingCharge,
    pickupTime,
    setPickupTime,
    linkedAdvanceId,
    setLinkedAdvanceId,
    advanceDepositCredit,
    setAdvanceDepositCredit,
    cart,
    setCart,
    editingOrder,
    setEditingOrder,
    pendingEditAdvanceId,
    setPendingEditAdvanceId,
    printingFoodOrder,
    setPrintingFoodOrder,
    invoiceFormatTab,
    setInvoiceFormatTab,
    printingKotOrder,
    setPrintingKotOrder,
    tableConfigs,
    editingTableOriginalNo,
    setEditingTableOriginalNo,
    newTableNo,
    setNewTableNo,
    newTableFloor,
    setNewTableFloor,
    newTableCap,
    setNewTableCap,
    newTableStatus,
    setNewTableStatus,
    saveTableConfigs,
    editingMenuItemId,
    setEditingMenuItemId,
    newItemName,
    setNewItemName,
    newItemCode,
    setNewItemCode,
    newItemCategory,
    setNewItemCategory,
    newItemSubCategory,
    setNewItemSubCategory,
    newItemPrice,
    setNewItemPrice,
    newItemCostPrice,
    setNewItemCostPrice,
    newItemTaxRate,
    setNewItemTaxRate,
    newItemVeg,
    setNewItemVeg,
    newItemStation,
    setNewItemStation,
    newItemPrepTime,
    setNewItemPrepTime,
    newItemImage,
    setNewItemImage,
    newItemDesc,
    setNewItemDesc,
    newItemVariantsText,
    setNewItemVariantsText,
    newItemAddonsText,
    setNewItemAddonsText,
    newItemMeals,
    setNewItemMeals,
    newItemStockTrack,
    setNewItemStockTrack,
    newItemStockQty,
    setNewItemStockQty,
    newItemAvailable,
    setNewItemAvailable,
    newItemActive,
    setNewItemActive,
    catalogSearch,
    setCatalogSearch,
    catalogCatFilter,
    setCatalogCatFilter,
    bulkPctInput,
    setBulkPctInput,
    newItemRecipeIngredients,
    setNewItemRecipeIngredients,
    recipeSelectItemId,
    setRecipeSelectItemId,
    recipeQtyInput,
    setRecipeQtyInput,
    POS_SYNC_CHANNEL,
    POS_SYNC_STORAGE,
    lastSyncTime,
    setLastSyncTime,
    broadcastPosEvent,
    handleManualSync,
    orderPaymentModal,
    setOrderPaymentModal,
    orderPayAmtInput,
    setOrderPayAmtInput,
    orderPayMethod,
    setOrderPayMethod,
    orderPayCashTendered,
    setOrderPayCashTendered,
    orderPayUpiUtr,
    setOrderPayUpiUtr,
    orderPayUpiVerified,
    setOrderPayUpiVerified,
    orderPayCardNetwork,
    setOrderPayCardNetwork,
    orderPayCardLast4,
    setOrderPayCardLast4,
    orderPayCardTerminal,
    setOrderPayCardTerminal,
    orderPayBankName,
    setOrderPayBankName,
    orderPayBankRef,
    setOrderPayBankRef,
    showAdditionalModal,
    setShowAdditionalModal,
    instructions,
    setInstructions,
    voidModalOrder,
    setVoidModalOrder,
    voidReasonInput,
    setVoidReasonInput,
    refundAmountInput,
    setRefundAmountInput,
    inHouseBookings,
    activeBooking,
    roomServiceRoomNumber,
    setRoomServiceRoomNumber,
    activeRoomNumber,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    addToCart,
    updateQty,
  };
}
