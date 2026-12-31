import { PosMenuItem, PosOrderRecord } from '@directstay/shared/types/hub';
import { type FoodAdvanceBooking } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { PayRow, getConfiguredMenuUnitPrice, cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { getIstTodayStr, makeCartLineId } from '../utils/posHelpers';

export function usePosModuleTicketActions(ctx: any): any {
  const {
    activeSubTab,
    onSubTabChange,
    menuItems,
    bookings,
    loggedInUser,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    onCreatePosOrder,
    onUpdatePosOrder,
    setLeftColTab,
    orderType,
    setOrderType,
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
    setPackagingCharge,
    setPickupTime,
    setLinkedAdvanceId,
    setAdvanceDepositCredit,
    cart,
    setCart,
    setEditingOrder,
    tableConfigs,
    instructions,
    setInstructions,
    activeBooking,
    activeRoomNumber,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    configuredFnbGst,
    setDiscountEnabled,
    setDiscountType,
    setDiscountValue,
    setDiscountReason,
    setCouponInput,
    setAppliedCouponCode,
    setSettlementEnabled,
    setSettlementFinal,
    setSettlementReason,
    setGstEnabled,
    setGstInclusiveChoice,
    setCustomerGstin,
    setCompanyName,
    setCustomerAddress,
    setTourNo,
    setNationality,
    operationalDateRef,
    setCustomOrderDate,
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
    setKeepTableOpen,
    extraPkg,
    subtotal,
    taxAmount,
    grandTotal,
    discountAmount,
    netPayableAfterDeposit,
  } = ctx;

  const resetBillingState = () => {
    setDiscountEnabled(false);
    setDiscountValue('');
    setDiscountReason('');
    setCouponInput('');
    setAppliedCouponCode('');
    setSettlementEnabled(false);
    setSettlementFinal('');
    setSettlementReason('');
    setGstEnabled(true);
    setGstInclusiveChoice(null);
    setCustomerGstin('');
    setCompanyName('');
    setCustomerAddress('');
    setTourNo('');
    setNationality('');
    setCustomOrderDate(operationalDateRef.current || getIstTodayStr());
    const _now = new Date();
    setCustomOrderTime(`${String(_now.getHours()).padStart(2, '0')}:${String(_now.getMinutes()).padStart(2, '0')}`);
    setPayMode('Cash');
    setAmountReceived('');
    setPayReference('');
    setCashTendered('');
    setUpiUtr('');
    setUpiVerified(false);
    setCardLast4('');
    setCardTerminal('');
    setBankName('');
    setBankRef('');
    setHybridRows([
      { id: 'hy1', method: 'Cash', amount: '', reference: '' },
      { id: 'hy2', method: 'UPI', amount: '', reference: '' },
    ]);
    setKeepTableOpen(false);
    setInstructions('');
    setPackagingCharge('');
    setPickupTime('');
    setLinkedAdvanceId('');
    setAdvanceDepositCredit(0);
    setEditingOrder(null);
  };

  const handleLoadOrderIntoTicket = (ord: PosOrderRecord, silentToast?: boolean) => {
    if (ord.kotStatus === 'Cancelled') {
      showToast(`Order ${ord.orderNumber} is cancelled and cannot be edited.`, 'warning');
      return;
    }
    setEditingOrder(ord);
    setOrderType((ord.orderType) as any);
    if (ord.orderType === 'Dine In') {
      setTableNumber(ord.tableNumber || 'T-01');
      setDineInPax(Math.max(1, Number(ord.pax) || 2));
      setWaiterName(ord.waiterName || '');
    } else if (ord.orderType === 'Room Service') {
      const matched =
        bookings.find((b) => b.id === ord.bookingId) ||
        bookings.find((b) => ord.roomNumber && b.roomNumbers.includes(String(ord.roomNumber)));
      if (matched) setSelectedBookingId(matched.id);
    }
    const genericNames = new Set(['Walk-In Diner', 'Takeaway Customer', 'In-House Guest']);
    setCustomerNameInput(ord.customerName && !genericNames.has(ord.customerName) ? ord.customerName : '');
    setCustomerPhoneInput(ord.customerPhone || '');
    setInstructions(ord.instructions || '');
    setPackagingCharge(ord.packagingCharge ?? '');
    setPickupTime(ord.pickupTime || '');
    setLinkedAdvanceId(ord.advanceBookingId || '');
    setAdvanceDepositCredit(Math.max(0, Number(ord.advanceDepositApplied) || 0));
    setGstEnabled(!ord.isWithoutGst);
    setGstInclusiveChoice(Boolean((ord as any).pricesIncludeGst));
    setCustomerGstin(ord.customerGstin || '');
    setCompanyName(ord.companyName || '');
    setCustomerAddress(ord.customerAddress || '');
    setTourNo(ord.tourNo || '');
    setNationality(ord.nationality || '');
    hydrateOrderDateTimeFromStr(ord.dateTime);

    if (ord.discountMeta && ord.discountMeta.amount > 0) {
      setDiscountEnabled(true);
      setDiscountType(ord.discountMeta.type);
      setDiscountValue(ord.discountMeta.value);
      setDiscountReason(ord.discountMeta.reason || '');
      setAppliedCouponCode(ord.discountMeta.couponCode || '');
    } else {
      setDiscountEnabled(false);
      setDiscountValue('');
      setDiscountReason('');
      setAppliedCouponCode('');
    }

    if (ord.settlement) {
      setSettlementEnabled(true);
      setSettlementFinal(ord.settlement.finalAmount);
      setSettlementReason(ord.settlement.reason || '');
    } else {
      setSettlementEnabled(false);
      setSettlementFinal('');
      setSettlementReason('');
    }

    setPayMode(ord.orderType === 'Room Service' ? 'Room Charge' : 'Cash');
    setAmountReceived('');
    setPayReference('');
    setCashTendered('');
    setUpiUtr('');
    setUpiVerified(false);
    setCardLast4('');
    setCardTerminal('');
    setBankName('');
    setBankRef('');

    setCart(
      ord.items.map((it, idx) => {
        const foundMenu = menuItems.find((m) => m.id === it.itemId);
        const cleanBaseName = cleanOrderItemBaseName(it.name, it.variant);
        const baseMenu: PosMenuItem = foundMenu || {
          id: it.itemId,
          code: it.itemId.slice(-4).toUpperCase(),
          name: cleanBaseName,
          category: 'North Indian',
          price: it.menuPrice ?? it.price,
          taxRate: configuredFnbGst,
          isVeg: true,
          available: true,
          kitchenStation: (it.kitchenStation as any) || 'Main Kitchen',
        };
        const { configuredUnitPrice } = getConfiguredMenuUnitPrice(baseMenu, it.variant, it.addons);
        const manuallyOverridden = Math.abs(it.price - configuredUnitPrice) >= 0.005;
        return {
          lineId: `${makeCartLineId(baseMenu.id, it.variant, it.addons)}::edit-${idx}`,
          item: baseMenu,
          qty: it.qty,
          customUnitPrice: manuallyOverridden ? it.price : undefined,
          overrideReason: manuallyOverridden ? it.overrideReason || 'Edited order rate' : undefined,
          variant: it.variant,
          addons: it.addons,
          itemNotes: it.itemNotes,
          itemDiscount: it.itemDiscount,
        };
      })
    );

    if (
      activeSubTab !== 'terminal' &&
      activeSubTab !== 'take_order' &&
      activeSubTab !== 'dashboard'
    ) {
      onSubTabChange('terminal');
    }
    if (!silentToast) {
      showToast(
        `Loaded ${ord.orderNumber}${ord.tableNumber ? ` (Table ${ord.tableNumber})` : ''} into Current POS Order Ticket for editing.`,
        'info'
      );
    }
  };

  const handleCancelEditOrder = (startSupplementaryKot?: boolean) => {
    const prevTbl = tableNumber;
    setCart([]);
    resetBillingState();
    if (startSupplementaryKot) {
      setOrderType('Dine In');
      setTableNumber(prevTbl);
      showToast(`Ready to add Supplementary KOT items on Table ${prevTbl}.`, 'info');
    }
  };

  const buildPayRows = (): PayRow[] => {
    if (payMode === 'Hybrid') {
      return hybridRows
        .filter((r) => (Number(r.amount) || 0) > 0)
        .map((r) => ({
          method: r.method,
          amount: r2(Number(r.amount) || 0),
          reference: r.reference.trim() || r.upiUtr?.trim() || undefined,
          upiUtr: r.method === 'UPI' ? r.upiUtr?.trim() || undefined : undefined,
          verifiedBy: r.method === 'UPI' && r.upiVerified ? loggedInUser : undefined,
          verifiedAt: r.method === 'UPI' && r.upiVerified ? new Date().toISOString() : undefined,
          verificationStatus: r.method === 'UPI' ? (r.upiVerified ? 'verified' : 'unverified') : undefined,
          cardNetwork: r.method === 'Card' ? r.cardNetwork || undefined : undefined,
          cardLast4: r.method === 'Card' ? r.cardLast4?.trim() || undefined : undefined,
          cardTerminal: r.method === 'Card' ? r.cardTerminal?.trim() || undefined : undefined,
          bankName: r.method === 'Bank Transfer' ? r.bankName?.trim() || undefined : undefined,
          bankRef: r.method === 'Bank Transfer' ? r.reference.trim() || undefined : undefined,
        }));
    }
    const amt = amountReceived === '' ? netPayableAfterDeposit : r2(Number(amountReceived) || 0);
    if (amt <= 0) return [];
    if (payMode === 'Cash') {
      const tender = Number(cashTendered) || 0;
      const change = tender > amt ? r2(tender - amt) : 0;
      return [
        {
          method: 'Cash',
          amount: amt,
          cashTendered: tender > 0 ? tender : undefined,
          changeReturned: change > 0 ? change : undefined,
          notes: change > 0 ? `Cash Tendered: ₹${tender}, Change: ₹${change}` : undefined,
        },
      ];
    }
    if (payMode === 'UPI') {
      return [
        {
          method: 'UPI',
          amount: amt,
          reference: upiUtr.trim() || undefined,
          upiUtr: upiUtr.trim() || undefined,
          verifiedBy: upiVerified ? loggedInUser : undefined,
          verifiedAt: upiVerified ? new Date().toISOString() : undefined,
          verificationStatus: upiVerified ? 'verified' : 'unverified',
        },
      ];
    }
    if (payMode === 'Card') {
      return [
        {
          method: 'Card',
          amount: amt,
          reference: cardTerminal.trim() ? `Slip: ${cardTerminal.trim()}` : cardLast4 ? `Card ...${cardLast4}` : undefined,
          cardNetwork,
          cardLast4: cardLast4.trim() || undefined,
          cardTerminal: cardTerminal.trim() || undefined,
        },
      ];
    }
    if (payMode === 'Bank Transfer') {
      return [
        {
          method: 'Bank Transfer',
          amount: amt,
          reference: bankRef.trim() || undefined,
          bankName: bankName.trim() || undefined,
          bankRef: bankRef.trim() || undefined,
        },
      ];
    }
    return [{ method: payMode, amount: amt, reference: payReference.trim() || undefined }];
  };

  // Hold current cart without sending KOT to kitchen (NEVER deducts BOM stock until confirmed)
  const handleHoldCurrentOrder = () => {
    if (cart.length === 0) {
      showToast('Add at least one item before holding the order.', 'warning');
      return;
    }
    const orderNum = `HOLD-${Math.floor(10000 + Math.random() * 90000)}`;
    const heldOrd: PosOrderRecord = {
      id: `pos-hold-${Date.now()}`,
      orderNumber: orderNum,
      orderType,
      tableNumber: orderType === 'Dine In' ? tableNumber : undefined,
      roomNumber: orderType === 'Room Service' ? activeRoomNumber : undefined,
      pax: orderType === 'Dine In' ? dineInPax : undefined,
      waiterName: waiterName.trim() || undefined,
      customerName:
        orderType === 'Room Service'
          ? activeBooking?.customerName || 'In-House Guest'
          : customerNameInput.trim() || 'Walk-In Guest',
      customerPhone:
        orderType === 'Room Service' ? activeBooking?.mobile || '' : customerPhoneInput.trim(),
      items: cart.map((c) => {
        const { configuredUnitPrice, addonTotal } = getLineConfiguredInfo(c);
        const unit = getEffectiveLineUnitPrice(c);
        const overridden = isCartLinePriceOverridden(c);
        return {
          itemId: c.item.id,
          name: c.item.name,
          qty: c.qty,
          price: unit,
          total: r2(unit * c.qty),
          menuPrice: configuredUnitPrice,
          overrideReason: overridden ? c.overrideReason : undefined,
          variant: c.variant,
          addons: c.addons,
          addonPriceTotal: addonTotal > 0 ? addonTotal : undefined,
          kitchenStation: c.item.kitchenStation || 'Main Kitchen',
          itemNotes: c.itemNotes,
          itemDiscount: c.itemDiscount,
        };
      }),
      subtotal,
      discount: discountAmount,
      packagingCharge: extraPkg > 0 ? extraPkg : undefined,
      taxAmount,
      grandTotal,
      paymentMethod: 'Cash',
      paymentStatus: 'Unpaid',
      kotStatus: 'KOT Sent',
      isHeld: true,
      bomDeducted: false,
      holdNote: instructions.trim() || `Held on ${orderType === 'Dine In' ? `Table ${tableNumber}` : orderType}`,
      dateTime: resolveOrderDateTimeStr(),
    };
    onCreatePosOrder(heldOrd);
    setCart([]);
    resetBillingState();
    setLeftColTab('orders');
    showToast(`Order ${orderNum} placed on Hold. Resume it anytime from the Left Orders & Held panel.`, 'success');
  };

  const handleResumeHeldOrder = (held: PosOrderRecord) => {
    setEditingOrder(null);
    setOrderType((held.orderType as any) || 'Dine In');
    if (held.tableNumber) setTableNumber(held.tableNumber);
    if (held.pax) setDineInPax(held.pax);
    if (held.waiterName) setWaiterName(held.waiterName);
    setCustomerNameInput(held.customerName || '');
    setCustomerPhoneInput(held.customerPhone || '');
    hydrateOrderDateTimeFromStr(held.dateTime);
    setCart(
      held.items.map((it, idx) => {
        const cleanBaseName = cleanOrderItemBaseName(it.name, it.variant);
        const foundMenu = menuItems.find((m) => m.id === it.itemId) || {
          id: it.itemId,
          code: it.itemId.slice(-4).toUpperCase(),
          name: cleanBaseName,
          category: 'North Indian',
          price: it.menuPrice ?? it.price,
          taxRate: configuredFnbGst,
          isVeg: true,
          available: true,
          kitchenStation: (it.kitchenStation as any) || 'Main Kitchen',
        };
        const { configuredUnitPrice } = getConfiguredMenuUnitPrice(foundMenu, it.variant, it.addons);
        const manuallyOverridden = Math.abs(it.price - configuredUnitPrice) >= 0.005;
        return {
          lineId: `${makeCartLineId(foundMenu.id, it.variant, it.addons)}::resume-${idx}`,
          item: foundMenu,
          qty: it.qty,
          customUnitPrice: manuallyOverridden ? it.price : undefined,
          overrideReason: manuallyOverridden ? it.overrideReason : undefined,
          variant: it.variant,
          addons: it.addons,
          itemNotes: it.itemNotes,
          itemDiscount: it.itemDiscount,
        };
      })
    );
    if (onUpdatePosOrder) {
      onUpdatePosOrder({ ...held, isHeld: false, kotStatus: 'Cancelled', voidReason: 'Resumed into active cart' });
    }
    showToast(`Resumed Held Order ${held.orderNumber} into active cart.`, 'success');
  };

  // Convert Advance Restaurant Booking into live order (carries forward deposit & table without double-taxing!)
  const handleConvertAdvanceToLive = (adv: FoodAdvanceBooking) => {
    if (adv.convertedPosOrderId) {
      showToast(`Advance booking ${adv.bookingNumber} was already converted to POS order ${adv.convertedPosOrderId}.`, 'warning');
      return;
    }
    setEditingOrder(null);
    const tbl = (adv as any).tableNumber || tableConfigs[0]?.tableNumber || '';
    setOrderType('Dine In');
    setTableNumber(tbl);
    setDineInPax(Math.max(1, Number(adv.pax) || 2));
    setCustomerNameInput(adv.guestOrGroupName || '');
    setCustomerPhoneInput(adv.mobile || '');
    setLinkedAdvanceId(adv.id);
    setAdvanceDepositCredit(Math.max(0, Number(adv.advanceAmount) || 0));
    setInstructions(adv.specialRequest || '');
    const billablePax = Math.max(1, (Number(adv.pax) || 1) - (Number(adv.focPax) || 0));
    const rate = Number(adv.ratePerPax) || 0;
    // Respect advance booking GST configuration so GST is never double-charged
    if (adv.gstEnabled === false) {
      setGstEnabled(false);
    } else if (adv.gstEnabled === true) {
      setGstEnabled(true);
    }
    if (rate > 0) {
      const synthItem: PosMenuItem = {
        id: `adv-pkg-${adv.id}`,
        code: 'ADV-PKG',
        name: `${(adv.meals || ['Meal']).join('/')} — ${adv.menuCuisine || 'Advance Package'}`,
        category: 'Buffet / Package',
        price: rate,
        taxRate: adv.gstEnabled === false ? 0 : (adv.gstRate ?? configuredFnbGst),
        isVeg: !(adv.mealTypes || []).includes('Non-Veg'),
        available: true,
        kitchenStation: 'Main Kitchen',
      };
      setCart([{ lineId: `${makeCartLineId(synthItem.id)}::adv`, item: synthItem, qty: billablePax }]);
    }
    if (onUpdatePosAdvanceBookings) {
      onUpdatePosAdvanceBookings(
        posAdvanceBookings.map((b) => (b.id === adv.id ? { ...b, status: 'In Process' } : b))
      );
    }
    showToast(
      `Seated ${adv.guestOrGroupName}${tbl ? ` at Table ${tbl}` : ''} (${adv.pax} Pax). Advance deposit ₹${adv.advanceAmount || 0} carried forward! Review items and click Send KOT when ready.`,
      'success'
    );
  };

  return {
    resetBillingState,
    handleLoadOrderIntoTicket,
    handleCancelEditOrder,
    buildPayRows,
    handleHoldCurrentOrder,
    handleResumeHeldOrder,
    handleConvertAdvanceToLive,
  };
}
