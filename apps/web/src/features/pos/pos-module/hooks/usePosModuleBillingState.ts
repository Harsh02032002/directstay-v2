/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef, useState } from 'react';
import { PosOrderRecord } from '@directstay/shared/types/hub';
import { type FoodAdvanceBooking } from '@directstay/shared/types/pms';
import { useHotelTaxSettings } from '../../../../shared/lib/taxSettings';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { computePosBill } from '@directstay/shared/billing/posBilling';
import type { HybridPaymentRow } from '../types';
import { BUILTIN_COUPONS, getIstTodayStr, getIstDateTimeStr } from '../utils/posHelpers';

export function usePosModuleBillingState(ctx: any): any {
  const {
    orders,
    foodGstRate,
    posAdvanceBookings,
    currentRole,
    posCapabilities,
    setHistorySearch,
    setHistoryDateFilter,
    leftColTab,
    setLeftColTab,
    setSearch,
    orderType,
    setOrderType,
    tableNumber,
    setCustomerNameInput,
    setCustomerPhoneInput,
    packagingCharge,
    advanceDepositCredit,
    cart,
    setCart,
    editingOrder,
    setEditingOrder,
    activeBooking,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
  } = ctx;

  const [taxSettings] = useHotelTaxSettings();
  const configuredFnbGst =
    foodGstRate !== undefined ? foodGstRate : r2(taxSettings.fnbCgst + taxSettings.fnbSgst);

  // ---------------- Billing state (discount / coupon / negotiated settlement / GST / payments / open checks) ----------------
  const canApprove = ['Admin', 'Owner', 'Manager', 'SuperAdmin'].includes(String(currentRole));
  const canOverrideItemPrice = [
    'Admin',
    'Owner',
    'Manager',
    'SuperAdmin',
    'Reception',
    'Receptionist',
    'Accounts',
  ].includes(String(currentRole));

  // Enforce In-House Café / Restaurant setting: when NO, switch POS interface to Room Service Only
  useEffect(() => {
    if (!posCapabilities.inHouseRestaurantAvailable) {
      setOrderType('Room Service');
      if (leftColTab !== 'orders') {
        setLeftColTab('orders');
      }
    }
  }, [posCapabilities.inHouseRestaurantAvailable]);

  // Listen to Standalone POS Top Header events (New Order, Search, Operational Date)
  useEffect(() => {
    const onNewOrderEvt = () => {
      setCart([]);
      setEditingOrder(null);
      setOrderType(posCapabilities.defaultOrderType);
    };
    const onGlobalSearchEvt = (e: Event) => {
      const q = String((e as CustomEvent)?.detail?.query ?? '');
      setSearch(q);
      setHistorySearch(q);
    };
    const onDateFilterEvt = (e: Event) => {
      const dt = String((e as CustomEvent)?.detail?.date ?? '');
      if (dt) {
        operationalDateRef.current = dt;
        setHistoryDateFilter(dt);
        setCustomOrderDate(dt);
      }
    };
    window.addEventListener('directstay:pos-new-order', onNewOrderEvt);
    window.addEventListener('directstay:pos-global-search', onGlobalSearchEvt);
    window.addEventListener('directstay:pos-date-filter', onDateFilterEvt);
    return () => {
      window.removeEventListener('directstay:pos-new-order', onNewOrderEvt);
      window.removeEventListener('directstay:pos-global-search', onGlobalSearchEvt);
      window.removeEventListener('directstay:pos-date-filter', onDateFilterEvt);
    };
  }, [posCapabilities.defaultOrderType]);
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState<number | ''>('');
  const [discountReason, setDiscountReason] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [settlementEnabled, setSettlementEnabled] = useState(false);
  const [settlementFinal, setSettlementFinal] = useState<number | ''>('');
  const [settlementReason, setSettlementReason] = useState('');
  const [gstEnabled, setGstEnabled] = useState(true);
  // Per-bill GST mode: null = follow the order (when editing) or the POS 'prices include GST' setting.
  const [gstInclusiveChoice, setGstInclusiveChoice] = useState<boolean | null>(null);
  const [customerGstin, setCustomerGstin] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [tourNo, setTourNo] = useState('');
  const [nationality, setNationality] = useState('');
  const lastAutoFetchedBookingRef = useRef<string | null>(null);

  // Auto-fetch available guest details from PMS when connected to an in-house room booking (never overrides when editing an existing order)
  useEffect(() => {
    if (editingOrder) return;
    if (orderType === 'Room Service' && activeBooking) {
      lastAutoFetchedBookingRef.current = activeBooking.id;
      setCustomerNameInput(activeBooking.customerName || '');
      setCustomerPhoneInput(activeBooking.mobile || '');
      setCustomerAddress(activeBooking.address || '');
      setCompanyName(activeBooking.companyName || '');
      setCustomerGstin(activeBooking.companyGst || '');
      setTourNo(activeBooking.tourNo || activeBooking.voucherNumber || '');
      setNationality(activeBooking.nationality || '');
    } else if (orderType !== 'Room Service' && lastAutoFetchedBookingRef.current) {
      lastAutoFetchedBookingRef.current = null;
      setCustomerNameInput('');
      setCustomerPhoneInput('');
      setCustomerAddress('');
      setCompanyName('');
      setCustomerGstin('');
      setTourNo('');
      setNationality('');
    }
  }, [orderType, activeBooking?.id, editingOrder]);
  // Back-Dated Food Billing Date & Time (syncs with Standalone POS top-bar operational date too!)
  const operationalDateRef = useRef<string>(
    (typeof window !== 'undefined' && (window as any).__directstayPosOperationalDate) || getIstTodayStr()
  );
  const [customOrderDate, setCustomOrderDate] = useState<string>(() => operationalDateRef.current || getIstTodayStr());
  const [customOrderTime, setCustomOrderTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const resolveOrderDateTimeStr = (fallbackDt?: string): string => {
    const cleanDate = String(customOrderDate || '').trim();
    const fallbackTime =
      fallbackDt && /\d{2}:\d{2}/.test(fallbackDt)
        ? (fallbackDt.match(/(\d{2}:\d{2})/)?.[1] || getIstDateTimeStr().slice(11, 16))
        : getIstDateTimeStr().slice(11, 16);
    const cleanTime = String(customOrderTime || '').trim() || fallbackTime;
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return `${cleanDate} ${cleanTime}`;
    }
    return fallbackDt || getIstDateTimeStr();
  };
  const hydrateOrderDateTimeFromStr = (rawDt?: string) => {
    const s = String(rawDt || '').trim();
    const dateMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
    const timeMatch = s.match(/[T ](\d{2}:\d{2})/);
    if (dateMatch) setCustomOrderDate(dateMatch[1]);
    if (timeMatch) setCustomOrderTime(timeMatch[1]);
  };
  const [payMode, setPayMode] = useState<
    'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Room Charge' | 'Hybrid'
  >('Cash');
  const [amountReceived, setAmountReceived] = useState<number | ''>('');
  const [payReference, setPayReference] = useState('');

  // Cash manual verification
  const [cashTendered, setCashTendered] = useState<number | ''>('');

  // UPI manual verification
  const [upiUtr, setUpiUtr] = useState('');
  const [upiVerified, setUpiVerified] = useState(false);

  // Card manual entry
  const [cardNetwork, setCardNetwork] = useState<'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other'>('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardTerminal, setCardTerminal] = useState('');

  // Bank Transfer manual entry
  const [bankName, setBankName] = useState('');
  const [bankRef, setBankRef] = useState('');

  // Hybrid Split Rows
  const [hybridRows, setHybridRows] = useState<HybridPaymentRow[]>([
    { id: 'hy1', method: 'Cash', amount: '', reference: '' },
    { id: 'hy2', method: 'UPI', amount: '', reference: '' },
  ]);
  const [keepTableOpen, setKeepTableOpen] = useState(false);
  const isSubmittingRef = useRef(false);

  // Open table checks settlement (consolidated bill)
  const [settleTable, setSettleTable] = useState<string | null>(null);
  const [settleMode, setSettleMode] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Hybrid'>('Cash');
  const [settleAmount, setSettleAmount] = useState<number | ''>('');
  const [settleRef, setSettleRef] = useState('');
  const [settleCashTendered, setSettleCashTendered] = useState<number | ''>('');
  const [settleUpiUtr, setSettleUpiUtr] = useState('');
  const [settleUpiVerified, setSettleUpiVerified] = useState(false);
  const [settleCardNetwork, setSettleCardNetwork] = useState<'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other'>('Visa');
  const [settleCardLast4, setSettleCardLast4] = useState('');
  const [settleCardTerminal, setSettleCardTerminal] = useState('');
  const [settleBankName, setSettleBankName] = useState('');
  const [settleBankRef, setSettleBankRef] = useState('');
  const [settleRows, setSettleRows] = useState<HybridPaymentRow[]>([
    { id: 'sh1', method: 'Cash', amount: '', reference: '' },
    { id: 'sh2', method: 'UPI', amount: '', reference: '' },
  ]);

  const effectiveGstPct = gstEnabled ? configuredFnbGst : 0;
  const itemLevelDiscountSum = r2(
    cart.reduce(
      (s, c) =>
        s +
        Math.min(
          getEffectiveLineUnitPrice(c) * c.qty,
          Math.max(0, Number(c.itemDiscount) || 0)
        ),
      0
    )
  );
  const extraPkg = orderType === 'Takeaway' ? Math.max(0, r2(Number(packagingCharge) || 0)) : 0;

  // Existing orders keep the pricing mode they were billed with; new orders follow the POS setting.
  const pricesIncludeGst =
    gstInclusiveChoice !== null
      ? gstInclusiveChoice
      : editingOrder
      ? Boolean((editingOrder as any).pricesIncludeGst)
      : Boolean(posCapabilities.posPricesIncludeGst);
  // 3 GST modes, like room check-in: Non-GST, Extra GST (added on top), Including GST (back-calculated).
  const gstMode: 'none' | 'extra' | 'inclusive' = !gstEnabled ? 'none' : pricesIncludeGst ? 'inclusive' : 'extra';
  const setGstMode = (mode: 'none' | 'extra' | 'inclusive') => {
    setGstEnabled(mode !== 'none');
    if (mode !== 'none') setGstInclusiveChoice(mode === 'inclusive');
  };
  const bill = computePosBill({
    lines: [
      ...cart.map((c) => ({ unitPrice: getEffectiveLineUnitPrice(c), qty: c.qty })),
      ...(extraPkg > 0 ? [{ unitPrice: extraPkg, qty: 1 }] : []),
    ],
    itemLevelDiscount: itemLevelDiscountSum,
    discountEnabled: Boolean(discountEnabled),
    discountType: discountEnabled ? discountType : 'fixed',
    discountValue: discountEnabled ? Number(discountValue) || 0 : 0,
    gstPct: effectiveGstPct,
    settlementEnabled,
    settlementFinal,
    pricesIncludeGst,
  });
  const subtotal = bill.subtotal;
  const taxAmount = bill.tax;
  const grandTotal = bill.payable;
  const discountAmount = bill.discount;
  const alreadyPaidOnEditingOrder = editingOrder
    ? r2(Math.max(0, (Number(editingOrder.amountPaid) || 0) - (Number(editingOrder.advanceDepositApplied) || 0)))
    : 0;
  const netPayableAfterDeposit = r2(
    Math.max(0, grandTotal - advanceDepositCredit - alreadyPaidOnEditingOrder)
  );

  const setLinePrice = (lineId: string, raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    setCart((prev) =>
      prev.map((c) => {
        if (c.lineId !== lineId) return c;
        const { configuredUnitPrice } = getLineConfiguredInfo(c);
        if (cleaned === '') {
          // Keep the input blank while user backspaces/clears so it does NOT snap back to master price mid-typing
          return { ...c, priceDraft: '', customUnitPrice: 0 };
        }
        const parsed = Math.max(0, Number(cleaned));
        if (!Number.isFinite(parsed)) return c;
        if (Math.abs(parsed - configuredUnitPrice) < 0.005) {
          return { ...c, priceDraft: cleaned, customUnitPrice: undefined, overrideReason: '' };
        }
        return { ...c, priceDraft: cleaned, customUnitPrice: parsed };
      })
    );
  };
  const commitLinePriceBlur = (lineId: string) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.lineId !== lineId) return c;
        if (c.priceDraft === '') {
          // If user cleared the field and clicked away without typing a new price, restore configured master price
          return { ...c, priceDraft: undefined, customUnitPrice: undefined, overrideReason: '' };
        }
        return { ...c, priceDraft: undefined };
      })
    );
  };
  const setLineReason = (lineId: string, reason: string) => {
    setCart((prev) => prev.map((c) => (c.lineId === lineId ? { ...c, overrideReason: reason } : c)));
  };
  const setLineNotes = (lineId: string, notes: string) => {
    setCart((prev) => prev.map((c) => (c.lineId === lineId ? { ...c, itemNotes: notes } : c)));
  };
  const setLineItemDiscount = (lineId: string, disc: string) => {
    setCart((prev) =>
      prev.map((c) =>
        c.lineId === lineId ? { ...c, itemDiscount: disc === '' ? 0 : Math.max(0, Number(disc) || 0) } : c
      )
    );
  };
  const setLineVariant = (lineId: string, varName: string) => {
    const cleanVar = String(varName || '').trim();
    setCart((prev) =>
      prev.map((c) => {
        if (c.lineId !== lineId) return c;
        // Changing to a predefined portion or Base Price resets any accidental price override so configured price is used cleanly
        return {
          ...c,
          variant: cleanVar || undefined,
          customUnitPrice: undefined,
          priceDraft: undefined,
          overrideReason: '',
        };
      })
    );
  };
  const toggleLineAddon = (lineId: string, addonName: string) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.lineId !== lineId) return c;
        const current = c.addons || [];
        const nextAddons = current.includes(addonName)
          ? current.filter((a) => a !== addonName)
          : [...current, addonName];
        return {
          ...c,
          addons: nextAddons.length > 0 ? nextAddons : undefined,
        };
      })
    );
  };
  const resetLinePrice = (lineId: string) => {
    setCart((prev) =>
      prev.map((c) =>
        c.lineId === lineId ? { ...c, customUnitPrice: undefined, priceDraft: undefined, overrideReason: '' } : c
      )
    );
  };

  const handleApplyCouponCode = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = BUILTIN_COUPONS.find((c) => c.code === code);
    if (!found) {
      showToast(`Invalid or expired coupon code "${code}". Try WELCOME10, FESTIVE15, FLAT100, or VIP20.`, 'error');
      return;
    }
    if (subtotal < found.minSubtotal) {
      showToast(`Coupon ${found.code} requires a minimum order of ₹${found.minSubtotal}.`, 'warning');
      return;
    }
    setDiscountEnabled(true);
    setDiscountType(found.type);
    setDiscountValue(found.value);
    setDiscountReason(`Coupon ${found.code}`);
    setAppliedCouponCode(found.code);
    showToast(`Coupon ${found.code} applied!`, 'success');
  };

  // Running open table checks & Held Orders
  const openChecks = useMemo(() => {
    const groups = new Map<string, PosOrderRecord[]>();
    orders
      .filter(
        (o) =>
          o.orderType === 'Dine In' &&
          !o.isHeld &&
          o.kotStatus !== 'Cancelled' &&
          o.isOpenCheck &&
          (o.balanceDue ?? 0) > 0.5
      )
      .forEach((o) => {
        const key = o.tableNumber || '—';
        groups.set(key, [...(groups.get(key) || []), o]);
      });
    return Array.from(groups.entries()).map(([table, list]) => {
      const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id));
      const allServed = sorted.every((o) => o.kotStatus === 'Served');
      return {
        table,
        orders: sorted,
        total: r2(sorted.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0)),
        paid: r2(sorted.reduce((s, o) => s + (Number(o.amountPaid) || 0), 0)),
        due: r2(sorted.reduce((s, o) => s + (Number(o.balanceDue ?? o.grandTotal) || 0), 0)),
        allServed,
      };
    });
  }, [orders]);

  const heldOrdersList = useMemo(
    () => orders.filter((o) => o.isHeld && o.kotStatus !== 'Cancelled'),
    [orders]
  );

  const rawOpenCheckForCurrentTable =
    orderType === 'Dine In' ? openChecks.find((g) => g.table === tableNumber) : undefined;

  const openCheckForCurrentTable = useMemo(() => {
    if (!rawOpenCheckForCurrentTable) return undefined;
    if (!editingOrder) return rawOpenCheckForCurrentTable;
    const otherOrders = rawOpenCheckForCurrentTable.orders.filter((o) => o.id !== editingOrder.id);
    if (otherOrders.length === 0) return undefined;
    return {
      ...rawOpenCheckForCurrentTable,
      orders: otherOrders,
      total: r2(otherOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0)),
      paid: r2(otherOrders.reduce((s, o) => s + (Number(o.amountPaid) || 0), 0)),
      due: r2(otherOrders.reduce((s, o) => s + (Number(o.balanceDue ?? o.grandTotal) || 0), 0)),
      allServed: otherOrders.every((o) => o.kotStatus === 'Served'),
    };
  }, [rawOpenCheckForCurrentTable, editingOrder]);

  // Compute live table status: Available -> Reserved (only when real advance booking exists!) -> Occupied -> Billing -> Available
  const todayIst = getIstTodayStr();
  const getTableLiveStatus = (
    tblNo: string
  ): { status: 'Available' | 'Reserved' | 'Occupied' | 'Billing'; openCheck?: (typeof openChecks)[number]; reservation?: FoodAdvanceBooking } => {
    const openCk = openChecks.find((g) => g.table === tblNo);
    if (openCk) {
      return {
        status: openCk.allServed ? 'Billing' : 'Occupied',
        openCheck: openCk,
      };
    }
    const activeRes = posAdvanceBookings.find(
      (b) =>
        b.status !== 'Cancelled' &&
        b.status !== 'Completed' &&
        !b.convertedPosOrderId &&
        b.eventDate === todayIst &&
        (String((b as any).tableNumber || '').toUpperCase() === tblNo.toUpperCase() ||
          String(b.specialRequest || '').toUpperCase().includes(tblNo.toUpperCase()))
    );
    if (activeRes) {
      return { status: 'Reserved', reservation: activeRes };
    }
    return { status: 'Available' };
  };

  useEffect(() => {
    if (orderType === 'Room Service') {
      setPayMode((m) => (m === 'Room Charge' ? m : 'Room Charge'));
    } else {
      setPayMode((m) => (m === 'Room Charge' ? 'Cash' : m));
    }
    if (orderType !== 'Dine In') setKeepTableOpen(false);
  }, [orderType]);


  return {
    taxSettings,
    configuredFnbGst,
    canApprove,
    canOverrideItemPrice,
    discountEnabled,
    setDiscountEnabled,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    discountReason,
    setDiscountReason,
    couponInput,
    setCouponInput,
    appliedCouponCode,
    setAppliedCouponCode,
    settlementEnabled,
    setSettlementEnabled,
    settlementFinal,
    setSettlementFinal,
    settlementReason,
    setSettlementReason,
    gstEnabled,
    setGstEnabled,
    gstMode,
    setGstMode,
    setGstInclusiveChoice,
    pricesIncludeGst,
    customerGstin,
    setCustomerGstin,
    companyName,
    setCompanyName,
    customerAddress,
    setCustomerAddress,
    tourNo,
    setTourNo,
    nationality,
    setNationality,
    lastAutoFetchedBookingRef,
    operationalDateRef,
    customOrderDate,
    setCustomOrderDate,
    customOrderTime,
    setCustomOrderTime,
    resolveOrderDateTimeStr,
    hydrateOrderDateTimeFromStr,
    payMode,
    setPayMode,
    amountReceived,
    setAmountReceived,
    payReference,
    setPayReference,
    cashTendered,
    setCashTendered,
    upiUtr,
    setUpiUtr,
    upiVerified,
    setUpiVerified,
    cardNetwork,
    setCardNetwork,
    cardLast4,
    setCardLast4,
    cardTerminal,
    setCardTerminal,
    bankName,
    setBankName,
    bankRef,
    setBankRef,
    hybridRows,
    setHybridRows,
    keepTableOpen,
    setKeepTableOpen,
    isSubmittingRef,
    settleTable,
    setSettleTable,
    settleMode,
    setSettleMode,
    settleAmount,
    setSettleAmount,
    settleRef,
    setSettleRef,
    settleCashTendered,
    setSettleCashTendered,
    settleUpiUtr,
    setSettleUpiUtr,
    settleUpiVerified,
    setSettleUpiVerified,
    settleCardNetwork,
    setSettleCardNetwork,
    settleCardLast4,
    setSettleCardLast4,
    settleCardTerminal,
    setSettleCardTerminal,
    settleBankName,
    setSettleBankName,
    settleBankRef,
    setSettleBankRef,
    settleRows,
    setSettleRows,
    effectiveGstPct,
    itemLevelDiscountSum,
    extraPkg,
    bill,
    subtotal,
    taxAmount,
    grandTotal,
    discountAmount,
    alreadyPaidOnEditingOrder,
    netPayableAfterDeposit,
    setLinePrice,
    commitLinePriceBlur,
    setLineReason,
    setLineNotes,
    setLineItemDiscount,
    setLineVariant,
    toggleLineAddon,
    resetLinePrice,
    handleApplyCouponCode,
    openChecks,
    heldOrdersList,
    rawOpenCheckForCurrentTable,
    openCheckForCurrentTable,
    todayIst,
    getTableLiveStatus,
  };
}
