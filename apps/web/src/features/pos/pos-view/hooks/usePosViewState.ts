import React, { useState, useEffect } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { PosItem, PosOrder, GuestCheckIn, PosTable, PosCategory, PosCoupon } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { getTodayIst, addDaysIst } from '@directstay/shared/dates/reportingDates';
import { DEFAULT_POS_TABLES, DEFAULT_POS_CATEGORIES, DEFAULT_POS_COUPONS } from '../../legacy-pos-view/posTypesAndData';
import { FALLBACK_DIGITAL_MENU_ITEMS } from '../../DigitalMenuView';
import { showToast } from '@directstay/shared/lib/toast';
import type { ExtendedCartItem, PosViewProps } from '../types';

export function usePosViewState({
  items,
  onUpdateItems,
  orders,
  onUpdateOrders,
  rooms,
  bookings = [],
  checkins,
  onUpdateCheckins,
  inventoryProducts = [],
  onUpdateInventoryProducts,
  inventoryStockMovements = [],
  onUpdateInventoryMovements,
  posAdvanceBookings = [],
  onUpdatePosAdvanceBookings,
  categories: propCategories,
  onUpdateCategories,
  selectedHotelId,
  hotelName,
  hotelSettings,
  currentSubTab,
  onSelectSubTab,
  staff = [],
  auditLogs = [],
  onAddAuditLog
}: PosViewProps): any {
  // Navigation Sub-tab
  const [internalTab, setInternalTab] = useState<
    'dashboard' | 'terminal' | 'tables' | 'kds' | 'orders' | 'catalog' | 'reports' | 'qr_menu' | 'advance_booking'
  >((currentSubTab as any) || 'terminal');

  useEffect(() => {
    if (currentSubTab) {
      setInternalTab(currentSubTab as any);
    }
  }, [currentSubTab]);

  const activeTab = internalTab;
  const setActiveTab = (
    nextTab: 'dashboard' | 'terminal' | 'tables' | 'kds' | 'orders' | 'catalog' | 'reports' | 'qr_menu' | 'advance_booking'
  ) => {
    setInternalTab(nextTab);
    onSelectSubTab?.(nextTab);
  };

  // State for Tables, Categories, Coupons (no localStorage)
  const [tables, setTables] = useState<PosTable[]>(DEFAULT_POS_TABLES);

  const [internalCategories, setInternalCategories] = useState<PosCategory[]>(
    propCategories && propCategories.length > 0 ? propCategories : DEFAULT_POS_CATEGORIES
  );

  useEffect(() => {
    if (propCategories && propCategories.length > 0) {
      setInternalCategories(propCategories);
    }
  }, [propCategories]);

  const categories = propCategories && propCategories.length > 0 ? propCategories : internalCategories;

  const setCategories = (catsOrUpdater: PosCategory[] | ((prev: PosCategory[]) => PosCategory[])) => {
    const nextCats = typeof catsOrUpdater === 'function' ? catsOrUpdater(categories) : catsOrUpdater;
    setInternalCategories(nextCats);
    onUpdateCategories?.(nextCats);
  };

  const [coupons, setCoupons] = useState<PosCoupon[]>(DEFAULT_POS_COUPONS);

  // Terminal Cart & Order State
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick Category & Sub-Category Modal state in Terminal
  const [showQuickCatModal, setShowQuickCatModal] = useState<boolean>(false);
  const [quickCatMode, setQuickCatMode] = useState<'new_category' | 'new_subcategory'>('new_category');
  const [quickCatName, setQuickCatName] = useState<string>('');
  const [quickCatSubInput, setQuickCatSubInput] = useState<string>('');
  const [quickTargetCatId, setQuickTargetCatId] = useState<string>('');
  const [cart, setCart] = useState<ExtendedCartItem[]>([]);

  const [orderType, setOrderType] = useState<
    'Dine In' | 'Room Service' | 'Takeaway' | 'Delivery' | 'Room Charge' | 'Walk In'
  >('Dine In');

  const [tableNo, setTableNo] = useState<string>('');
  const [assignedWaiter, setAssignedWaiter] = useState<string>('');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  const [guestName, setGuestName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');

  // Discount & Coupon State
  const [appliedCoupon, setAppliedCoupon] = useState<PosCoupon | null>(null);
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');
  const [manualDiscount, setManualDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'UPI' | 'Credit' | 'Room Charge'>('Cash');

  // Active loaded order state (for edit/add before settlement)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  // Customization Modal State
  const [customizingItem, setCustomizingItem] = useState<PosItem | null>(null);

  // KOT Ticket Modal State
  const [viewingKotOrder, setViewingKotOrder] = useState<PosOrder | null>(null);

  // Split Bill Modal State
  const [splitOrderModal, setSplitOrderModal] = useState<PosOrder | null>(null);

  // Settlement Modal State
  const [settlingOrder, setSettlingOrder] = useState<PosOrder | null>(null);
  const [settlementDiscount, setSettlementDiscount] = useState<number>(0);
  const [settlementPaymentMethod, setSettlementPaymentMethod] = useState<'Cash' | 'Card' | 'UPI' | 'Credit' | 'Room Charge' | 'Hybrid'>('Cash');
  const [settleHybridRows, setSettleHybridRows] = useState<HybridSplitRow[]>(() => createInitialHybridRows(0, ['Cash', 'UPI', 'Card']));

  // Receipt Modal State
  const [viewingReceiptOrder, setViewingReceiptOrder] = useState<PosOrder | null>(null);

  // Direct Edit Menu Item Modal State (Point 15)
  const [editingMenuItem, setEditingMenuItem] = useState<PosItem | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemPrice, setEditItemPrice] = useState<number>(0);
  const [editItemCategory, setEditItemCategory] = useState('');
  const [editItemSubCategory, setEditItemSubCategory] = useState('');
  const [editItemTaxRate, setEditItemTaxRate] = useState<number>(5);
  const [editItemAvailable, setEditItemAvailable] = useState(true);

  // POS Order GST Include / Exclude Toggle (Point 10)
  const [applyGstOnOrder, setApplyGstOnOrder] = useState<boolean>(true);

  // Back-Dated Food Order Date & Time State
  const [orderDateInput, setOrderDateInput] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [orderTimeInput, setOrderTimeInput] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // Toast Notification Message
  const [posNoticeMessage, setPosNoticeMessage] = useState<string | null>(null);

  // Held Orders drawer toggle
  const [showHeldOrdersDrawer, setShowHeldOrdersDrawer] = useState<boolean>(false);

  // Date-Wise Filter state for POS Order Register (Row 5: Today / All / Yesterday / Date / Range) - Defaults to Today IST
  const getTodayLocalIso = () => getTodayIst();
  const getOffsetLocalIso = (days: number) => addDaysIst(getTodayIst(), days);
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [orderDateFilterType, setOrderDateFilterType] = useState<
    'All' | 'Today' | 'Yesterday' | 'Date' | 'This Month' | 'Range'
  >('Today');
  const [orderFilterSingleDate, setOrderFilterSingleDate] = useState<string>(getTodayLocalIso());
  const [orderFilterStartDate, setOrderFilterStartDate] = useState<string>(getOffsetLocalIso(-7));
  const [orderFilterEndDate, setOrderFilterEndDate] = useState<string>(getTodayLocalIso());

  // Ensure every hotel always has an editable POS menu out-of-the-box (Row 16: POS menu editable)
  const effectiveItems: PosItem[] = React.useMemo(
    () =>
      items.length > 0
        ? items
        : FALLBACK_DIGITAL_MENU_ITEMS.map(it => ({
            ...it,
            hotelId: selectedHotelId || 'hotel-1'
          })),
    [items, selectedHotelId]
  );

  const effectiveCategories: PosCategory[] = React.useMemo(() => {
    const merged: PosCategory[] = [...categories];
    const seen = new Set(merged.map(c => c.name.toLowerCase()));
    for (const it of effectiveItems) {
      const cat = String(it.category || '').trim();
      if (cat && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        merged.push({
          id: `cat-auto-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: cat,
          description: `${cat} menu items`
        });
      }
    }
    return merged;
  }, [categories, effectiveItems]);

  // Filter Active Checked-In & Walk-In / Booked Guests for Room Charge, Room Service & POS Linking
  const checkedInGuests: GuestCheckIn[] = React.useMemo(() => {
    const activeStays = checkins.filter(
      c =>
        Boolean(c.roomNumber) &&
        !c.checkedOutBy &&
        !c.checkedOutDateTime &&
        (c as any).status !== 'Checked Out' &&
        (c as any).status !== 'Completed'
    );
    const seenIds = new Set(activeStays.map(c => c.id));
    const seenRooms = new Set(activeStays.map(c => String(c.roomNumber).trim()));

    const fromBookings: GuestCheckIn[] = bookings
      .filter(b => {
        const rawSt = String(b.status || '').toLowerCase();
        if (b.status === 'Cancelled' || rawSt === 'cancelled') return false;
        if (!b.roomNumber) return false;
        if (seenIds.has(b.id) || seenRooms.has(String(b.roomNumber).trim())) return false;
        return true;
      })
      .map(b => {
        seenIds.add(b.id);
        seenRooms.add(String(b.roomNumber).trim());
        return {
          id: b.id,
          hotelId: b.hotelId,
          bookingId: b.id,
          guestName: b.guestName,
          mobile: b.mobile,
          phone: b.mobile,
          emailAddress: b.emailAddress || b.email,
          address: b.address || '',
          nationality: b.nationality || 'Indian',
          idType: b.aadhaarNumber ? 'Aadhaar' : 'ID',
          idNumber: b.aadhaarNumber || b.passportNumber || '',
          aadhaarNumber: b.aadhaarNumber || '',
          passportNumber: b.passportNumber || '',
          depositBalance: 0,
          payments: [],
          extraCharges: [],
          checkInDate: b.checkInDate,
          checkOutDate: b.checkOutDate,
          numGuests: (b.adults || 1) + (b.children || 0),
          roomNumber: b.roomNumber,
          roomRate: Math.round((b.bookingAmount || 0) / Math.max(1, b.nights || 1)),
          totalAmount: b.bookingAmount || 0,
          advanceAmount: b.advanceAmount || 0,
          cashAmountPaid: 0,
          onlineAmountPaid: 0,
          pendingAmount: Math.max(0, (b.bookingAmount || 0) - (b.advanceAmount || 0)),
          dateTime: b.checkInDate || new Date().toISOString(),
          secondaryGuests: []
        } as unknown as GuestCheckIn;
      });

    const todayStr = new Date().toISOString().split('T')[0];
    const recentWalkIns = checkins.filter(c => {
      if (!c.roomNumber) return false;
      const rmKey = String(c.roomNumber).trim();
      if (seenIds.has(c.id) || seenRooms.has(rmKey)) return false;
      if (c.checkOutDate && c.checkOutDate >= todayStr) {
        seenIds.add(c.id);
        seenRooms.add(rmKey);
        return true;
      }
      return false;
    });

    return [...activeStays, ...fromBookings, ...recentWalkIns];
  }, [checkins, bookings]);

  // Held Orders List
  const heldOrders = orders.filter(o => o.isHeld || o.status === 'Held');

  // Categories list derived from categories state or items
  const allCategoryNames = [
    'All',
    ...Array.from(new Set([...effectiveCategories.map(c => c.name), ...effectiveItems.map(i => i.category)]))
  ];

  // Sub-Categories list derived from selected category or all items
  const availableSubCategories = React.useMemo(() => {
    if (selectedCategory === 'All') {
      const set = new Set<string>();
      effectiveCategories.forEach(c => (c.subcategories || []).forEach(s => set.add(s)));
      effectiveItems.forEach(i => {
        if (i.subCategory) set.add(i.subCategory);
      });
      return Array.from(set).filter(Boolean);
    }
    const matchedCat = effectiveCategories.find(c => c.name.toLowerCase() === selectedCategory.toLowerCase());
    const set = new Set<string>(matchedCat?.subcategories || []);
    effectiveItems
      .filter(i => i.category.toLowerCase() === selectedCategory.toLowerCase() && i.subCategory)
      .forEach(i => set.add(i.subCategory!));
    return Array.from(set).filter(Boolean);
  }, [selectedCategory, effectiveCategories, effectiveItems]);

  // Filtered Items for Terminal (filtering by Category, Sub-Category, and Search)
  const filteredItems = effectiveItems.filter(item => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSubCategory =
      selectedSubCategory === 'All' ||
      !selectedSubCategory ||
      (item.subCategory && item.subCategory.toLowerCase() === selectedSubCategory.toLowerCase());
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.subCategory && item.subCategory.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSubCategory && matchesSearch;
  });

  // Food / Restaurant GST rate from centralized settings (0% stays 0%, never fallback to 5% on 0)
  const [hubTaxSettings] = useHotelTaxSettings();
  const foodGstRate =
    hotelSettings?.isGstEnabled === false
      ? 0
      : r2(
          Number(
            hotelSettings?.foodGstRate ??
              +(Number(hubTaxSettings.fnbCgst || 0) + Number(hubTaxSettings.fnbSgst || 0)).toFixed(2)
          )
        );

  // Cart Financial Calculations (Discount applied BEFORE GST — fixes G3)
  const cartSubtotal = r2(cart.reduce((acc, curr) => acc + curr.totalPrice, 0));

  const couponDiscountAmount = appliedCoupon
    ? appliedCoupon.discountType === 'Percentage'
      ? r2((cartSubtotal * appliedCoupon.discountValue) / 100)
      : r2(appliedCoupon.discountValue)
    : 0;

  const totalDiscountAmount = r2(
    Math.min(cartSubtotal, Math.max(0, couponDiscountAmount + manualDiscount))
  );
  const cartDiscountFactor =
    cartSubtotal > 0 ? Math.max(0, cartSubtotal - totalDiscountAmount) / cartSubtotal : 0;

  const cartTax = applyGstOnOrder
    ? r2(
        cart.reduce((acc, curr) => {
          const itemTaxRate = curr.item.taxRate ?? foodGstRate;
          const discountedLineBase = curr.totalPrice * cartDiscountFactor;
          return acc + (discountedLineBase * itemTaxRate) / 100;
        }, 0)
      )
    : 0;

  const cartGrandTotal = r2(Math.max(0, cartSubtotal - totalDiscountAmount) + cartTax);

  const computeSettledOrderTotals = (order: PosOrder, discountVal: number) => {
    const sub = r2(Number(order.subtotal || 0));
    const clampedDisc = r2(Math.min(sub, Math.max(0, Number(discountVal || 0))));
    const factor = sub > 0 ? Math.max(0, sub - clampedDisc) / sub : 0;
    const tax = order.isWithoutGst
      ? 0
      : Array.isArray(order.items) && order.items.length > 0
      ? r2(
          order.items.reduce((sum, oi) => {
            const rate = oi.taxRate ?? foodGstRate;
            const lineBase = Number(oi.total || 0) * factor;
            return sum + (lineBase * rate) / 100;
          }, 0)
        )
      : r2(Number(order.taxAmount || 0) * factor);
    const grandTotal = r2(Math.max(0, sub - clampedDisc) + tax);
    return { subtotal: sub, discount: clampedDisc, taxAmount: tax, grandTotal };
  };

  // Show Toast Notice
  const showNotice = (msg: string) => {
    showToast(msg, 'success');
    setPosNoticeMessage(msg);
    setTimeout(() => {
      setPosNoticeMessage(null);
    }, 4000);
  };

  return {
    items,
    onUpdateItems,
    orders,
    onUpdateOrders,
    rooms,
    bookings,
    checkins,
    onUpdateCheckins,
    inventoryProducts,
    onUpdateInventoryProducts,
    inventoryStockMovements,
    onUpdateInventoryMovements,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    propCategories,
    onUpdateCategories,
    selectedHotelId,
    hotelName,
    hotelSettings,
    currentSubTab,
    onSelectSubTab,
    staff,
    auditLogs,
    onAddAuditLog,
    internalTab,
    setInternalTab,
    activeTab,
    setActiveTab,
    tables,
    setTables,
    internalCategories,
    setInternalCategories,
    categories,
    setCategories,
    coupons,
    setCoupons,
    selectedCategory,
    setSelectedCategory,
    selectedSubCategory,
    setSelectedSubCategory,
    searchQuery,
    setSearchQuery,
    showQuickCatModal,
    setShowQuickCatModal,
    quickCatMode,
    setQuickCatMode,
    quickCatName,
    setQuickCatName,
    quickCatSubInput,
    setQuickCatSubInput,
    quickTargetCatId,
    setQuickTargetCatId,
    cart,
    setCart,
    orderType,
    setOrderType,
    tableNo,
    setTableNo,
    assignedWaiter,
    setAssignedWaiter,
    selectedRoomNumber,
    setSelectedRoomNumber,
    guestName,
    setGuestName,
    customerPhone,
    setCustomerPhone,
    deliveryAddress,
    setDeliveryAddress,
    orderNotes,
    setOrderNotes,
    appliedCoupon,
    setAppliedCoupon,
    couponCodeInput,
    setCouponCodeInput,
    manualDiscount,
    setManualDiscount,
    paymentMethod,
    setPaymentMethod,
    activeOrderId,
    setActiveOrderId,
    customizingItem,
    setCustomizingItem,
    viewingKotOrder,
    setViewingKotOrder,
    splitOrderModal,
    setSplitOrderModal,
    settlingOrder,
    setSettlingOrder,
    settlementDiscount,
    setSettlementDiscount,
    settlementPaymentMethod,
    setSettlementPaymentMethod,
    settleHybridRows,
    setSettleHybridRows,
    viewingReceiptOrder,
    setViewingReceiptOrder,
    editingMenuItem,
    setEditingMenuItem,
    editItemName,
    setEditItemName,
    editItemPrice,
    setEditItemPrice,
    editItemCategory,
    setEditItemCategory,
    editItemSubCategory,
    setEditItemSubCategory,
    editItemTaxRate,
    setEditItemTaxRate,
    editItemAvailable,
    setEditItemAvailable,
    applyGstOnOrder,
    setApplyGstOnOrder,
    orderDateInput,
    setOrderDateInput,
    orderTimeInput,
    setOrderTimeInput,
    posNoticeMessage,
    setPosNoticeMessage,
    showHeldOrdersDrawer,
    setShowHeldOrdersDrawer,
    getTodayLocalIso,
    getOffsetLocalIso,
    orderSearchQuery,
    setOrderSearchQuery,
    orderDateFilterType,
    setOrderDateFilterType,
    orderFilterSingleDate,
    setOrderFilterSingleDate,
    orderFilterStartDate,
    setOrderFilterStartDate,
    orderFilterEndDate,
    setOrderFilterEndDate,
    effectiveItems,
    effectiveCategories,
    checkedInGuests,
    heldOrders,
    allCategoryNames,
    availableSubCategories,
    filteredItems,
    hubTaxSettings,
    foodGstRate,
    cartSubtotal,
    couponDiscountAmount,
    totalDiscountAmount,
    cartDiscountFactor,
    cartTax,
    cartGrandTotal,
    computeSettledOrderTotals,
    showNotice,
  };
}
