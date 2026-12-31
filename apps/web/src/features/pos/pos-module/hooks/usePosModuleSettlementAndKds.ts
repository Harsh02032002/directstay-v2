import { useState } from 'react';
import { PaymentMethod, PosOrderRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { resolvePayStatus, sumPayRows, dominantMethod, allocatePayRows, PayRow, r4 } from '@directstay/shared/billing/posBilling';
import { finalizeEditPosOrder } from '../utils/finalizeEditPosOrder';
import { finalizeNewPosOrder } from '../utils/finalizeNewPosOrder';

export function usePosModuleSettlementAndKds(ctx: any): any {
  const {
    menuItems,
    orders,
    loggedInUser,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    currentRole,
    onAddAuditLog,
    onSettlePosOrders,
    onCreatePosOrder,
    onUpdateKotStatus,
    onUpdatePosOrder,
    onUpdateMenuItem,
    onRecordStockMovement,
    posCapabilities,
    orderType,
    tableNumber,
    dineInPax,
    waiterName,
    customerNameInput,
    customerPhoneInput,
    pickupTime,
    linkedAdvanceId,
    advanceDepositCredit,
    cart,
    setCart,
    editingOrder,
    setPrintingFoodOrder,
    setPrintingKotOrder,
    broadcastPosEvent,
    orderPaymentModal,
    setOrderPaymentModal,
    orderPayAmtInput,
    setOrderPayAmtInput,
    orderPayMethod,
    orderPayCashTendered,
    setOrderPayCashTendered,
    orderPayUpiUtr,
    setOrderPayUpiUtr,
    orderPayUpiVerified,
    setOrderPayUpiVerified,
    orderPayCardNetwork,
    orderPayCardLast4,
    setOrderPayCardLast4,
    orderPayCardTerminal,
    setOrderPayCardTerminal,
    orderPayBankName,
    setOrderPayBankName,
    orderPayBankRef,
    setOrderPayBankRef,
    setShowAdditionalModal,
    instructions,
    voidModalOrder,
    setVoidModalOrder,
    voidReasonInput,
    setVoidReasonInput,
    refundAmountInput,
    setRefundAmountInput,
    activeBooking,
    activeRoomNumber,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    canApprove,
    canOverrideItemPrice,
    discountEnabled,
    discountType,
    discountValue,
    discountReason,
    appliedCouponCode,
    settlementEnabled,
    settlementFinal,
    settlementReason,
    gstEnabled,
    customerGstin,
    companyName,
    customerAddress,
    tourNo,
    nationality,
    customOrderDate,
    customOrderTime,
    resolveOrderDateTimeStr,
    payMode,
    upiVerified,
    keepTableOpen,
    isSubmittingRef,
    settleTable,
    setSettleTable,
    settleMode,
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
    pricesIncludeGst,
    subtotal,
    taxAmount,
    grandTotal,
    discountAmount,
    alreadyPaidOnEditingOrder,
    netPayableAfterDeposit,
    openChecks,
    openCheckForCurrentTable,
    resetBillingState,
    buildPayRows,
  } = ctx;

  const handleFinalizeOrder = (
    actionLabel: 'Print' | 'KOT' | 'KOT + Invoice' | 'Save' | 'KOT_OPEN' | 'UPDATE_ONLY'
  ) => {
    if (cart.length === 0 || isSubmittingRef.current) return;
    const isRoomService = orderType === 'Room Service';
    const roomOk = Boolean(activeBooking && activeBooking.isCheckedIn && !activeBooking.isCheckedOut);
    if (isRoomService && !roomOk) {
      showToast('Room Service can only be posted to an occupied room with a checked-in guest. Please select a valid in-house room.', 'error');
      return;
    }
    if (orderType === 'Takeaway' && !customerNameInput.trim()) {
      showToast('Please enter Customer Name for the Takeaway order.', 'warning');
      return;
    }

    // Price overrides: ONLY when customUnitPrice manually differs from configured portion + add-on price!
    const overriddenLines = cart.filter((c) => isCartLinePriceOverridden(c));
    if (overriddenLines.length > 0) {
      if (!canOverrideItemPrice) {
        showToast('Authorised staff permission is required to change an item selling price.', 'error');
        return;
      }
      const missing = overriddenLines.find((c) => !String(c.overrideReason || '').trim());
      if (missing) {
        showToast(`Please enter a reason for the custom price on "${missing.item.name}".`, 'warning');
        return;
      }
    }
    if ((discountEnabled && bill.discountEntered > 0) || itemLevelDiscountSum > 0) {
      if (!canApprove && !appliedCouponCode) {
        showToast('Manager approval is required to apply a discount.', 'error');
        return;
      }
      if (discountEnabled && !discountReason.trim() && !appliedCouponCode) {
        showToast('Please enter a reason for the discount.', 'warning');
        return;
      }
    }
    if (settlementEnabled && bill.settlementApplied) {
      if (!canApprove) {
        showToast('Manager approval is required for a negotiated settlement.', 'error');
        return;
      }
      if (!settlementReason.trim()) {
        showToast('Please enter a reason for the negotiated settlement.', 'warning');
        return;
      }
    }
    if (settlementEnabled && settlementFinal !== '' && !bill.settlementApplied) {
      showToast('Negotiated settlement must be lower than the bill total and not negative.', 'warning');
      return;
    }

    // =========================================================================
    // UPDATE EXISTING ORDER IN-PLACE WHEN editingOrder IS ACTIVE
    // =========================================================================
    if (editingOrder) {
      finalizeEditPosOrder({ overriddenLines, menuItems, loggedInUser, currentRole, onAddAuditLog, onUpdatePosOrder, onRecordStockMovement, posCapabilities, orderType, tableNumber, dineInPax, waiterName, customerNameInput, customerPhoneInput, pickupTime, advanceDepositCredit, cart, setCart, editingOrder, setPrintingFoodOrder, setPrintingKotOrder, broadcastPosEvent, setShowAdditionalModal, instructions, activeBooking, activeRoomNumber, getLineConfiguredInfo, getEffectiveLineUnitPrice, isCartLinePriceOverridden, discountEnabled, discountType, discountValue, discountReason, appliedCouponCode, settlementReason, gstEnabled, pricesIncludeGst, customerGstin, companyName, customerAddress, tourNo, nationality, customOrderTime, resolveOrderDateTimeStr, payMode, upiVerified, keepTableOpen, isSubmittingRef, effectiveGstPct, itemLevelDiscountSum, extraPkg, bill, subtotal, taxAmount, grandTotal, discountAmount, alreadyPaidOnEditingOrder, netPayableAfterDeposit, resetBillingState, buildPayRows, actionLabel, isRoomService });
      return;
    }
    finalizeNewPosOrder({ overriddenLines, orders, loggedInUser, posAdvanceBookings, onUpdatePosAdvanceBookings, currentRole, onAddAuditLog, onCreatePosOrder, onUpdateMenuItem, onRecordStockMovement, posCapabilities, orderType, tableNumber, dineInPax, waiterName, customerNameInput, customerPhoneInput, pickupTime, linkedAdvanceId, advanceDepositCredit, cart, setCart, setPrintingFoodOrder, setPrintingKotOrder, broadcastPosEvent, setShowAdditionalModal, instructions, activeBooking, activeRoomNumber, getLineConfiguredInfo, getEffectiveLineUnitPrice, isCartLinePriceOverridden, discountEnabled, discountType, discountValue, discountReason, appliedCouponCode, settlementReason, gstEnabled, pricesIncludeGst, customerGstin, companyName, customerAddress, tourNo, nationality, customOrderDate, customOrderTime, resolveOrderDateTimeStr, payMode, upiVerified, keepTableOpen, isSubmittingRef, effectiveGstPct, itemLevelDiscountSum, extraPkg, bill, subtotal, taxAmount, grandTotal, discountAmount, openCheckForCurrentTable, resetBillingState, buildPayRows, actionLabel, isRoomService });
  };

  const settleGroup = openChecks.find((g) => g.table === settleTable);
  const buildSettleRows = (due: number): PayRow[] => {
    if (settleMode === 'Hybrid') {
      return settleRows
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
    const amt = settleAmount === '' ? due : r2(Number(settleAmount) || 0);
    if (amt <= 0) return [];
    if (settleMode === 'Cash') {
      const tender = Number(settleCashTendered) || 0;
      const change = tender > amt ? r2(tender - amt) : 0;
      return [
        {
          method: 'Cash',
          amount: amt,
          cashTendered: tender > 0 ? tender : undefined,
          changeReturned: change > 0 ? change : undefined,
          notes: change > 0 ? `Tendered: ₹${tender}, Change: ₹${change}` : undefined,
        },
      ];
    }
    if (settleMode === 'UPI') {
      return [
        {
          method: 'UPI',
          amount: amt,
          reference: settleUpiUtr.trim() || undefined,
          upiUtr: settleUpiUtr.trim() || undefined,
          verifiedBy: settleUpiVerified ? loggedInUser : undefined,
          verifiedAt: settleUpiVerified ? new Date().toISOString() : undefined,
          verificationStatus: settleUpiVerified ? 'verified' : 'unverified',
        },
      ];
    }
    if (settleMode === 'Card') {
      return [
        {
          method: 'Card',
          amount: amt,
          reference: settleCardTerminal.trim() ? `Slip: ${settleCardTerminal.trim()}` : settleCardLast4 ? `Card ...${settleCardLast4}` : undefined,
          cardNetwork: settleCardNetwork,
          cardLast4: settleCardLast4.trim() || undefined,
          cardTerminal: settleCardTerminal.trim() || undefined,
        },
      ];
    }
    if (settleMode === 'Bank Transfer') {
      return [
        {
          method: 'Bank Transfer',
          amount: amt,
          reference: settleBankRef.trim() || undefined,
          bankName: settleBankName.trim() || undefined,
          bankRef: settleBankRef.trim() || undefined,
        },
      ];
    }
    return [{ method: settleMode, amount: amt, reference: settleRef.trim() || undefined }];
  };

  const handleSettleTable = () => {
    if (!settleGroup || isSubmittingRef.current) return;
    const rows = buildSettleRows(settleGroup.due);
    if (settleMode === 'Hybrid' && rows.length < 2) {
      showToast('Hybrid payment needs at least two payment methods with amounts greater than ₹0.', 'warning');
      return;
    }
    if (settleMode === 'UPI' && !settleUpiVerified) {
      showToast('UPI payments require authorised staff verification. Please verify receipt on merchant soundbox/bank app.', 'warning');
      return;
    }
    const received = sumPayRows(rows);
    if (received <= 0) {
      showToast('Enter the amount received to settle this table.', 'warning');
      return;
    }
    if (received > settleGroup.due + 0.5) {
      showToast(`Received amount (₹${received}) cannot exceed the outstanding bill (₹${settleGroup.due}).`, 'error');
      return;
    }
    isSubmittingRef.current = true;
    try {
      const nowIso = new Date().toISOString();
      const { byOrder } = allocatePayRows(
        settleGroup.orders.map((o) => ({ id: o.id, due: Number(o.balanceDue ?? o.grandTotal) || 0 })),
        rows
      );
      const updates = settleGroup.orders.map((o) => {
        const slices = byOrder[o.id] || [];
        const newPays = slices.map((sl, i) => ({
          id: `PAY-${o.id}-${Date.now()}-${i + 1}`,
          method: sl.method,
          amount: sl.amount,
          reference: sl.reference,
          time: nowIso,
          staff: loggedInUser,
          upiUtr: sl.upiUtr,
          verifiedBy: sl.verifiedBy,
          verifiedAt: sl.verifiedAt,
          verificationStatus: sl.verificationStatus,
          cardNetwork: sl.cardNetwork,
          cardLast4: sl.cardLast4,
          cardTerminal: sl.cardTerminal,
          bankName: sl.bankName,
          bankRef: sl.bankRef,
          cashTendered: sl.cashTendered,
          changeReturned: sl.changeReturned,
          notes: sl.notes,
        }));
        const allPays = [...(o.payments || []), ...newPays];
        const paidTotal = r2(allPays.reduce((s, p) => s + (Number(p.amount) || 0), 0));
        const balance = r2(Math.max(0, (Number(o.grandTotal) || 0) - paidTotal));
        return {
          id: o.id,
          payments: allPays,
          amountPaid: paidTotal,
          balanceDue: balance,
          paymentStatus: resolvePayStatus(Number(o.grandTotal) || 0, paidTotal),
          paymentMethod: (allPays.length > 0 ? dominantMethod(allPays.map((p) => ({ method: p.method, amount: p.amount }))) : 'Cash') as PaymentMethod,
          paymentSummary: allPays.map((p) => `${p.method} ₹${p.amount}`).join(' + '),
        };
      });
      if (onSettlePosOrders) onSettlePosOrders(updates);

      const first = settleGroup.orders[0];
      const consolidated: PosOrderRecord = {
        ...first,
        orderNumber: settleGroup.orders.length > 1 ? `${first.orderNumber} (+${settleGroup.orders.length - 1} KOT)` : first.orderNumber,
        items: settleGroup.orders.flatMap((o) => o.items),
        subtotal: r2(settleGroup.orders.reduce((s, o) => s + (Number(o.subtotal) || 0), 0)),
        discount: r2(settleGroup.orders.reduce((s, o) => s + (Number(o.discount) || 0), 0)),
        taxAmount: r2(settleGroup.orders.reduce((s, o) => s + (Number(o.taxAmount) || 0), 0)),
        grandTotal: settleGroup.total,
        paymentMethod: updates[0].paymentMethod,
        paymentStatus: updates.every((u) => u.paymentStatus === 'Paid') ? 'Paid' : 'Partially Paid',
      };
      if (onAddAuditLog) {
        onAddAuditLog(
          'POS Table Settled',
          `Table ${settleGroup.table}: ₹${received} received (${rows.map((r) => `${r.method} ₹${r.amount}`).join(' + ')}) against ${settleGroup.orders.length} KOT(s); balance ₹${r2(settleGroup.due - received)}.`
        );
      }
      showToast(
        received >= settleGroup.due - 0.5
          ? `Table ${settleGroup.table} bill settled (₹${received}). Table released.`
          : `Part payment ₹${received} recorded. Balance ₹${r2(settleGroup.due - received)} remains on Table ${settleGroup.table}.`,
        'success'
      );
      setPrintingFoodOrder(consolidated);
      broadcastPosEvent('TABLE_SETTLED', { table: settleGroup.table });
      setSettleTable(null);
      setSettleAmount('');
      setSettleRef('');
      setSettleCashTendered('');
      setSettleUpiUtr('');
      setSettleUpiVerified(false);
      setSettleCardLast4('');
      setSettleCardTerminal('');
      setSettleBankName('');
      setSettleBankRef('');
      setSettleRows([
        { id: 'sh1', method: 'Cash', amount: '', reference: '' },
        { id: 'sh2', method: 'UPI', amount: '', reference: '' },
      ]);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // Dedicated Order Payment / Settle Handler (Module 1: Hybrid / Partial / Manual Verification)
  const handleRecordAdditionalPayment = () => {
    if (!orderPaymentModal || isSubmittingRef.current) return;
    const due = orderPaymentModal.balanceDue ?? Math.max(0, orderPaymentModal.grandTotal - (orderPaymentModal.amountPaid || 0));
    const amt = orderPayAmtInput === '' ? due : r2(Number(orderPayAmtInput) || 0);
    if (amt <= 0) {
      showToast('Please enter an amount to pay.', 'warning');
      return;
    }
    if (amt > due + 0.5) {
      showToast(`Payment amount (₹${amt}) cannot exceed balance due (₹${due}).`, 'error');
      return;
    }
    if (orderPayMethod === 'UPI' && !orderPayUpiVerified) {
      showToast('UPI payments require authorised staff verification. Please verify receipt on merchant soundbox/bank app.', 'warning');
      return;
    }

    isSubmittingRef.current = true;
    try {
      const nowIso = new Date().toISOString();
      const tender = Number(orderPayCashTendered) || 0;
      const change = tender > amt ? r2(tender - amt) : 0;
      const newPayRecord = {
        id: `PAY-${orderPaymentModal.id}-${Date.now()}`,
        method: orderPayMethod,
        amount: amt,
        reference: orderPayMethod === 'UPI' ? orderPayUpiUtr.trim() || undefined : orderPayMethod === 'Bank Transfer' ? orderPayBankRef.trim() || undefined : orderPayMethod === 'Card' ? (orderPayCardTerminal.trim() ? `Slip: ${orderPayCardTerminal.trim()}` : orderPayCardLast4 ? `Card ...${orderPayCardLast4}` : undefined) : undefined,
        time: nowIso,
        staff: loggedInUser,
        upiUtr: orderPayMethod === 'UPI' ? orderPayUpiUtr.trim() || undefined : undefined,
        verifiedBy: orderPayMethod === 'UPI' && orderPayUpiVerified ? loggedInUser : undefined,
        verifiedAt: orderPayMethod === 'UPI' && orderPayUpiVerified ? nowIso : undefined,
        verificationStatus: orderPayMethod === 'UPI' ? (orderPayUpiVerified ? ('verified' as const) : ('unverified' as const)) : undefined,
        cardNetwork: orderPayMethod === 'Card' ? orderPayCardNetwork : undefined,
        cardLast4: orderPayMethod === 'Card' ? orderPayCardLast4.trim() || undefined : undefined,
        cardTerminal: orderPayMethod === 'Card' ? orderPayCardTerminal.trim() || undefined : undefined,
        bankName: orderPayMethod === 'Bank Transfer' ? orderPayBankName.trim() || undefined : undefined,
        bankRef: orderPayMethod === 'Bank Transfer' ? orderPayBankRef.trim() || undefined : undefined,
        cashTendered: orderPayMethod === 'Cash' && tender > 0 ? tender : undefined,
        changeReturned: orderPayMethod === 'Cash' && change > 0 ? change : undefined,
        notes: orderPayMethod === 'Cash' && change > 0 ? `Cash Tendered: ₹${tender}, Change Returned: ₹${change}` : undefined,
      };

      const updatedPayments = [...(orderPaymentModal.payments || []), newPayRecord];
      const newPaidTotal = r2(updatedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
      const newBalanceDue = r2(Math.max(0, orderPaymentModal.grandTotal - newPaidTotal));
      const newStatus = resolvePayStatus(orderPaymentModal.grandTotal, newPaidTotal);
      const newSummary = updatedPayments.map((p) => `${p.method} ₹${p.amount}`).join(' + ');

      const updatedOrder: PosOrderRecord = {
        ...orderPaymentModal,
        payments: updatedPayments,
        amountPaid: newPaidTotal,
        balanceDue: newBalanceDue,
        paymentStatus: newStatus,
        paymentSummary: newSummary,
        isOpenCheck: orderPaymentModal.orderType === 'Dine In' && newBalanceDue > 0.5,
      };

      if (onUpdatePosOrder) {
        onUpdatePosOrder(updatedOrder);
      }
      if (onAddAuditLog) {
        onAddAuditLog(
          'POS Payment Recorded',
          `Order ${orderPaymentModal.orderNumber}: ₹${amt} received via ${orderPayMethod} by ${loggedInUser}. Remaining balance: ₹${newBalanceDue}.`
        );
      }
      broadcastPosEvent('ORDER_UPDATED', { orderId: updatedOrder.id });
      showToast(
        newBalanceDue <= 0.01
          ? `Order ${orderPaymentModal.orderNumber} is now fully PAID!`
          : `Payment of ₹${amt} recorded. Balance due: ₹${newBalanceDue}.`,
        'success'
      );
      setOrderPaymentModal(updatedOrder);
      setOrderPayAmtInput('');
      setOrderPayCashTendered('');
      setOrderPayUpiUtr('');
      setOrderPayUpiVerified(false);
      setOrderPayCardLast4('');
      setOrderPayCardTerminal('');
      setOrderPayBankName('');
      setOrderPayBankRef('');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleVoidPayment = (order: PosOrderRecord, payId: string, payAmt: number) => {
    if (!canApprove) {
      showToast('Only Manager or Admin can void/refund payments.', 'error');
      return;
    }
    const reason = window.prompt(`Enter mandatory reason for voiding/refunding payment ₹${payAmt}:`);
    if (!reason || !reason.trim()) {
      showToast('Void cancelled: reason is mandatory.', 'warning');
      return;
    }

    const updatedPayments = (order.payments || []).filter((p) => p.id !== payId);
    const newPaidTotal = r2(updatedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const newBalanceDue = r2(Math.max(0, order.grandTotal - newPaidTotal));
    const newStatus = resolvePayStatus(order.grandTotal, newPaidTotal);
    const newSummary = updatedPayments.length > 0 ? updatedPayments.map((p) => `${p.method} ₹${p.amount}`).join(' + ') : 'Unpaid';

    const updatedOrder: PosOrderRecord = {
      ...order,
      payments: updatedPayments,
      amountPaid: newPaidTotal,
      balanceDue: newBalanceDue,
      paymentStatus: newStatus,
      paymentSummary: newSummary,
      isOpenCheck: order.orderType === 'Dine In' && newBalanceDue > 0.5,
    };

    if (onUpdatePosOrder) {
      onUpdatePosOrder(updatedOrder);
    }
    if (onAddAuditLog) {
      onAddAuditLog(
        'POS Payment Voided / Refunded',
        `Order ${order.orderNumber}: Payment of ₹${payAmt} voided by ${loggedInUser}. Reason: ${reason.trim()}. New balance: ₹${newBalanceDue}.`
      );
    }
    broadcastPosEvent('ORDER_UPDATED', { orderId: updatedOrder.id });
    showToast(`Payment of ₹${payAmt} voided. Audit log created.`, 'info');
    setOrderPaymentModal(updatedOrder);
  };

  // KDS Order & Item-level status updates + Takeaway Pickup status + Reprint + Void/Refund
  const handleAdvanceKotStage = (ord: PosOrderRecord, nextStage: PosOrderRecord['kotStatus']) => {
    onUpdateKotStatus(ord.id, nextStage);
    broadcastPosEvent('KOT_STATUS_UPDATED', { orderId: ord.id, nextStage });
    if (onUpdatePosOrder) {
      const mappedItemSt: any =
        nextStage === 'Kitchen Accepted'
          ? 'Accepted'
          : nextStage === 'Preparing'
          ? 'Preparing'
          : nextStage === 'Ready'
          ? 'Ready'
          : nextStage === 'Served'
          ? 'Served'
          : 'KOT Sent';
      onUpdatePosOrder({
        ...ord,
        kotStatus: nextStage,
        items: ord.items.map((it) => ({ ...it, itemStatus: mappedItemSt })),
        ...(ord.orderType === 'Takeaway' && nextStage === 'Ready' ? { pickupStatus: 'Ready for Pickup' } : {}),
        ...(ord.orderType === 'Takeaway' && nextStage === 'Served' ? { pickupStatus: 'Picked Up / Delivered' } : {}),
      });
    }
    if (nextStage === 'Ready') {
      showToast(`Food READY for ${ord.roomName || (ord.tableNumber ? `Table ${ord.tableNumber}` : ord.orderNumber)}!`, 'success');
    } else if (nextStage === 'Served') {
      showToast(`${ord.orderNumber} marked Served / Delivered.`, 'success');
    }
  };

  const handleToggleSingleItemStatus = (ord: PosOrderRecord, itemIdx: number) => {
    if (!onUpdatePosOrder) return;
    const stages: ('KOT Sent' | 'Accepted' | 'Preparing' | 'Ready' | 'Served')[] = [
      'KOT Sent',
      'Accepted',
      'Preparing',
      'Ready',
      'Served',
    ];
    const nextItems = ord.items.map((it, idx) => {
      if (idx !== itemIdx) return it;
      const curIdx = stages.indexOf(it.itemStatus || 'KOT Sent');
      const nextSt = stages[Math.min(stages.length - 1, curIdx + 1)];
      return { ...it, itemStatus: nextSt };
    });
    const allServed = nextItems.every((i) => i.itemStatus === 'Served');
    const allReady = nextItems.every((i) => i.itemStatus === 'Ready' || i.itemStatus === 'Served');
    const anyPrep = nextItems.some((i) => i.itemStatus === 'Preparing' || i.itemStatus === 'Ready' || i.itemStatus === 'Served');
    const derivedKot: PosOrderRecord['kotStatus'] = allServed
      ? 'Served'
      : allReady
      ? 'Ready'
      : anyPrep
      ? 'Preparing'
      : ord.kotStatus;
    onUpdatePosOrder({ ...ord, items: nextItems, kotStatus: derivedKot });
  };

  const handleReprintKot = (ord: PosOrderRecord) => {
    const nextCount = (Number(ord.reprintCount) || 0) + 1;
    if (onUpdatePosOrder) {
      onUpdatePosOrder({ ...ord, reprintCount: nextCount });
    }
    if (onAddAuditLog) {
      onAddAuditLog('POS KOT Reprinted', `Reprinted ${ord.kotNumber || ord.orderNumber} (Reprint #${nextCount}) by ${loggedInUser}.`);
    }
    setPrintingKotOrder({ order: { ...ord, reprintCount: nextCount }, isReprint: true });
  };

  const [reverseStockOnVoid, setReverseStockOnVoid] = useState<boolean>(true);

  const handleConfirmVoidOrRefund = () => {
    if (!voidModalOrder) return;
    if (!canApprove) {
      showToast('Manager / Admin permission is required to cancel, void, or refund an order.', 'error');
      return;
    }
    if (!voidReasonInput.trim()) {
      showToast('Please enter a reason for voiding / cancelling this order (required for audit trail).', 'warning');
      return;
    }

    const canReverseBom =
      !voidModalOrder.isHeld &&
      voidModalOrder.kotStatus !== 'Cancelled' &&
      !voidModalOrder.bomReversed &&
      reverseStockOnVoid;

    let reversedBomFlag = Boolean(voidModalOrder.bomReversed);

    if (canReverseBom) {
      // 1. Reverse BOM raw materials (from exact snapshot if present, else compute from menuItems)
      if (onRecordStockMovement) {
        const toReverse =
          voidModalOrder.bomDeductionSnapshot && voidModalOrder.bomDeductionSnapshot.length > 0
            ? voidModalOrder.bomDeductionSnapshot
            : (() => {
                const map = new Map<
                  string,
                  { inventoryItemId: string; ingredientName: string; deductedQty: number; unit: string }
                >();
                voidModalOrder.items.forEach((oi) => {
                  const foundMenu = menuItems.find((m) => m.id === oi.itemId);
                  foundMenu?.recipeIngredients?.forEach((ing) => {
                    const q = r4(ing.quantity * oi.qty);
                    if (q > 0) {
                      const prev = map.get(ing.inventoryItemId);
                      map.set(ing.inventoryItemId, {
                        inventoryItemId: ing.inventoryItemId,
                        ingredientName: ing.ingredientName,
                        deductedQty: r4((prev?.deductedQty || 0) + q),
                        unit: ing.unit,
                      });
                    }
                  });
                });
                return Array.from(map.values());
              })();

        if (toReverse.length > 0) {
          toReverse.forEach((snap) => {
            onRecordStockMovement(
              snap.inventoryItemId,
              'IN',
              snap.deductedQty,
              'Restaurant Kitchen',
              `Void Stock Reversal ${voidModalOrder.orderNumber} (${snap.ingredientName} +${snap.deductedQty} ${snap.unit})`
            );
          });
          reversedBomFlag = true;
        }
      }

      // 2. Reverse tracked product stock if stockTracking was enabled
      if (onUpdateMenuItem) {
        voidModalOrder.items.forEach((oi) => {
          const foundMenu = menuItems.find((m) => m.id === oi.itemId);
          if (foundMenu && foundMenu.stockTracking && foundMenu.currentStock !== undefined) {
            const nextStock = Number(foundMenu.currentStock) + oi.qty;
            onUpdateMenuItem({
              ...foundMenu,
              currentStock: nextStock,
              available: nextStock > 0,
            });
          }
        });
      }
    }

    const refAmt = Math.min(Number(voidModalOrder.amountPaid) || 0, Math.max(0, Number(refundAmountInput) || 0));
    const updated: PosOrderRecord = {
      ...voidModalOrder,
      kotStatus: 'Cancelled',
      isOpenCheck: false,
      isHeld: false,
      balanceDue: 0,
      voidedAt: new Date().toISOString(),
      voidReason: voidReasonInput.trim(),
      voidedBy: loggedInUser,
      refundAmount: refAmt > 0 ? refAmt : undefined,
      bomReversed: reversedBomFlag,
    };
    if (onUpdatePosOrder) {
      onUpdatePosOrder(updated);
    } else {
      onUpdateKotStatus(voidModalOrder.id, 'Cancelled');
    }
    broadcastPosEvent('ORDER_VOIDED', { orderId: voidModalOrder.id });
    if (onAddAuditLog) {
      onAddAuditLog(
        'POS Order Voided / Cancelled',
        `Order ${voidModalOrder.orderNumber} (${voidModalOrder.kotStatus}) voided by ${loggedInUser}. Reason: ${voidReasonInput.trim()}${
          reversedBomFlag ? ' | BOM Stock Reversed to Inventory' : ''
        }${refAmt > 0 ? ` | Refund: ₹${refAmt}` : ''}`
      );
    }
    showToast(
      `Order ${voidModalOrder.orderNumber} cancelled${reversedBomFlag ? ' & raw stock reversed' : ''}.`,
      'success'
    );
    setVoidModalOrder(null);
    setVoidReasonInput('');
    setRefundAmountInput('');
  };

  // derive 9-stage live order progress label
  const getLiveOrderStageLabel = (ord: PosOrderRecord): { label: string; color: string } => {
    if (ord.kotStatus === 'Cancelled') return { label: 'Cancelled / Void', color: 'bg-rose-100 text-rose-800' };
    if (ord.isHeld) return { label: 'Held Bill', color: 'bg-purple-100 text-purple-800' };
    const servedCount = ord.items.filter((i) => i.itemStatus === 'Served').length;
    if (ord.kotStatus === 'Served') {
      if (ord.paymentStatus === 'Paid') return { label: '9. Paid / Closed', color: 'bg-emerald-100 text-emerald-800' };
      if (ord.paymentStatus === 'Partially Paid') return { label: '8. Partially Paid', color: 'bg-amber-100 text-amber-800' };
      return { label: '7. Billing Pending', color: 'bg-blue-100 text-blue-800' };
    }
    if (servedCount > 0 && servedCount < ord.items.length) {
      return { label: `5. Partially Served (${servedCount}/${ord.items.length})`, color: 'bg-teal-100 text-teal-800' };
    }
    if (ord.kotStatus === 'Ready') return { label: '4. Food Ready', color: 'bg-emerald-100 text-emerald-900' };
    if (ord.kotStatus === 'Preparing') return { label: '3. Preparing', color: 'bg-amber-100 text-amber-900' };
    if (ord.kotStatus === 'Kitchen Accepted') return { label: '2b. Kitchen Accepted', color: 'bg-indigo-100 text-indigo-800' };
    return { label: '2. KOT Sent', color: 'bg-slate-200 text-slate-800' };
  };

  const [kdsStationFilter, setKdsStationFilter] = useState<string>('ALL');

  return {
    handleFinalizeOrder,
    settleGroup,
    buildSettleRows,
    handleSettleTable,
    handleRecordAdditionalPayment,
    handleVoidPayment,
    handleAdvanceKotStage,
    handleToggleSingleItemStatus,
    handleReprintKot,
    reverseStockOnVoid,
    setReverseStockOnVoid,
    handleConfirmVoidOrRefund,
    getLiveOrderStageLabel,
    kdsStationFilter,
    setKdsStationFilter,
  };
}
