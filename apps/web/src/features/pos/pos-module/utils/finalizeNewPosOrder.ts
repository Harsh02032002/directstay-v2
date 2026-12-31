import { PaymentMethod, PosMenuItem, PosOrderRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { resolvePayStatus, sumPayRows, dominantMethod, PayRow, r4 } from '@directstay/shared/billing/posBilling';
import { getIstTodayStr } from '../utils/posHelpers';

export function finalizeNewPosOrder(ctx: any) {
  const {
    overriddenLines,
    orders,
    loggedInUser,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    currentRole,
    onAddAuditLog,
    onCreatePosOrder,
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
    setPrintingFoodOrder,
    setPrintingKotOrder,
    broadcastPosEvent,
    setShowAdditionalModal,
    instructions,
    activeBooking,
    activeRoomNumber,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    discountEnabled,
    discountType,
    discountValue,
    discountReason,
    appliedCouponCode,
    settlementReason,
    gstEnabled,
    pricesIncludeGst,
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
    effectiveGstPct,
    itemLevelDiscountSum,
    extraPkg,
    bill,
    subtotal,
    taxAmount,
    grandTotal,
    discountAmount,
    openCheckForCurrentTable,
    resetBillingState,
    buildPayRows,
    actionLabel,
    isRoomService,
  } = ctx;
    const forceKeepOpen = actionLabel === 'KOT_OPEN';
    const isRoomPost = isRoomService && payMode === 'Room Charge' && !forceKeepOpen;
    const keepOpen = (orderType === 'Dine In' && (keepTableOpen || forceKeepOpen)) || (isRoomService && forceKeepOpen);

    // UPI manual verification safeguard: never mark paid unless explicitly verified!
    if (!isRoomPost && !keepOpen && payMode === 'UPI' && !upiVerified) {
      showToast('UPI payment requires manual verification by staff. Please confirm receipt on merchant soundbox/bank app and check "Verified", or keep the check open as Unpaid/Pending.', 'warning');
      return;
    }

    const rows: PayRow[] = isRoomPost || keepOpen ? [] : buildPayRows();
    if (!isRoomPost && !keepOpen && payMode === 'Hybrid') {
      if (rows.length < 2) {
        showToast('Hybrid payment needs at least two payment methods with amounts greater than ₹0.', 'warning');
        return;
      }
      const unverifiedUpiRow = rows.find((r) => r.method === 'UPI' && r.verificationStatus !== 'verified');
      if (unverifiedUpiRow) {
        showToast('UPI split payment entry is not verified. Please confirm receipt and check "Verified" before completing payment.', 'warning');
        return;
      }
    }
    const receivedNow = sumPayRows(rows);
    const totalReceivedWithDeposit = r2(receivedNow + advanceDepositCredit);
    if (totalReceivedWithDeposit > grandTotal + 0.5) {
      showToast(`Total received + deposit (₹${totalReceivedWithDeposit}) cannot exceed the payable bill (₹${grandTotal}).`, 'error');
      return;
    }

    isSubmittingRef.current = true;
    try {
      const nowIso = new Date().toISOString();
      const existingNums = new Set(orders.map((o) => o.orderNumber));
      let orderNum = `POS-${Math.floor(10000 + Math.random() * 90000)}`;
      while (existingNums.has(orderNum)) orderNum = `POS-${Math.floor(10000 + Math.random() * 90000)}`;
      const orderId = `pos-${Date.now()}`;

      const payStatus = isRoomPost ? 'Unpaid (Room Folio)' : resolvePayStatus(grandTotal, totalReceivedWithDeposit);
      const balanceDue = isRoomPost ? grandTotal : r2(Math.max(0, grandTotal - totalReceivedWithDeposit));
      const isOpenCheck = orderType === 'Dine In' && balanceDue > 0.5;
      const checkId = openCheckForCurrentTable
        ? openCheckForCurrentTable.orders[0].checkId || openCheckForCurrentTable.orders[0].id
        : `CHK-${Date.now()}`;
      const isSupplementary = Boolean(openCheckForCurrentTable);
      const kotNumber = `KOT-${(openCheckForCurrentTable ? openCheckForCurrentTable.orders.length + 1 : 1)}-${orderNum.replace('POS-', '')}`;

      const effectiveOrderDateTime = resolveOrderDateTimeStr();
      const effectivePayTimeIso =
        customOrderDate && customOrderDate !== getIstTodayStr()
          ? `${customOrderDate}T${customOrderTime || '12:00'}:00`
          : nowIso;
      const payments = [
        ...(advanceDepositCredit > 0
          ? [
              {
                id: `PAY-${orderId}-ADV`,
                method: 'Advance Deposit',
                amount: advanceDepositCredit,
                reference: linkedAdvanceId || 'Advance Booking Deposit',
                time: effectivePayTimeIso,
                staff: loggedInUser,
              },
            ]
          : []),
        ...rows.map((r, i) => ({
          id: `PAY-${orderId}-${i + 1}`,
          method: r.method,
          amount: r.amount,
          reference: r.reference,
          time: effectivePayTimeIso,
          staff: loggedInUser,
          upiUtr: r.upiUtr,
          verifiedBy: r.verifiedBy,
          verifiedAt: r.verifiedAt,
          verificationStatus: r.verificationStatus,
          cardNetwork: r.cardNetwork,
          cardLast4: r.cardLast4,
          cardTerminal: r.cardTerminal,
          bankName: r.bankName,
          bankRef: r.bankRef,
          cashTendered: r.cashTendered,
          changeReturned: r.changeReturned,
          notes: r.notes,
        })),
      ];
      const legacyMethod = (
        isRoomPost ? 'Room Charge' : rows.length > 0 ? dominantMethod(rows) : 'Cash'
      ) as PaymentMethod;
      const summary = isRoomPost
        ? 'Posted to Room Folio'
        : payments.length > 0
        ? payments.map((r) => `${r.method} ₹${r.amount}`).join(' + ')
        : 'Unpaid';

      const priceOverrides = overriddenLines.map((c) => {
        const { configuredUnitPrice } = getLineConfiguredInfo(c);
        return {
          itemId: c.item.id,
          name: c.variant ? `${c.item.name} (${c.variant})` : c.item.name,
          originalPrice: configuredUnitPrice,
          newPrice: getEffectiveLineUnitPrice(c),
          reason: String(c.overrideReason || '').trim(),
          by: loggedInUser,
          at: nowIso,
        };
      });

      // Build exact 4-decimal BOM deduction snapshot for confirmed order
      const bomSnapshotMap = new Map<
        string,
        { inventoryItemId: string; ingredientName: string; deductedQty: number; unit: string }
      >();
      cart.forEach((c) => {
        if (c.item.recipeIngredients && c.item.recipeIngredients.length > 0) {
          c.item.recipeIngredients.forEach((ing) => {
            const reqQty = r4(ing.quantity * c.qty);
            if (reqQty > 0) {
              const prev = bomSnapshotMap.get(ing.inventoryItemId);
              bomSnapshotMap.set(ing.inventoryItemId, {
                inventoryItemId: ing.inventoryItemId,
                ingredientName: ing.ingredientName,
                deductedQty: r4((prev?.deductedQty || 0) + reqQty),
                unit: ing.unit,
              });
            }
          });
        }
      });
      const bomDeductionSnapshot = Array.from(bomSnapshotMap.values());

      const newOrder: PosOrderRecord = {
        id: orderId,
        orderNumber: orderNum,
        orderType,
        roomNumber: isRoomService ? activeRoomNumber : undefined,
        roomName: isRoomService ? `Room ${activeRoomNumber}` : undefined,
        bookingId: isRoomPost ? activeBooking?.id : undefined,
        tableNumber: orderType === 'Dine In' ? tableNumber : undefined,
        pax: orderType === 'Dine In' ? dineInPax : undefined,
        waiterName: waiterName.trim() || undefined,
        customerName: isRoomService
          ? customerNameInput.trim() || activeBooking?.customerName || 'In-House Guest'
          : customerNameInput.trim() || companyName.trim() || (orderType === 'Takeaway' ? 'Takeaway Customer' : 'Walk-In Diner'),
        customerPhone: isRoomService
          ? customerPhoneInput.trim() || activeBooking?.mobile || ''
          : customerPhoneInput.trim(),
        items: cart.map((c) => {
          const { configuredUnitPrice, addonTotal } = getLineConfiguredInfo(c);
          const unit = getEffectiveLineUnitPrice(c);
          const overridden = isCartLinePriceOverridden(c);
          return {
            itemId: c.item.id,
            name: c.item.name,
            category: c.item.category || undefined,
            qty: c.qty,
            price: unit,
            total: r2(unit * c.qty),
            menuPrice: configuredUnitPrice,
            overrideReason: overridden ? String(c.overrideReason || '').trim() : undefined,
            variant: c.variant,
            addons: c.addons,
            addonPriceTotal: addonTotal > 0 ? addonTotal : undefined,
            kitchenStation: c.item.kitchenStation || 'Main Kitchen',
            itemNotes: c.itemNotes,
            itemDiscount: c.itemDiscount,
            itemStatus: 'KOT Sent',
          };
        }),
        subtotal,
        discount: discountAmount,
        packagingCharge: extraPkg > 0 ? extraPkg : undefined,
        taxAmount,
        grandTotal,
        paymentMethod: legacyMethod,
        paymentStatus: payStatus,
        kotStatus: 'KOT Sent',
        instructions,
        dateTime: effectiveOrderDateTime,
        payments,
        amountPaid: isRoomPost ? 0 : totalReceivedWithDeposit,
        balanceDue,
        paymentSummary: summary,
        isOpenCheck,
        checkId: orderType === 'Dine In' ? checkId : undefined,
        kotNumber,
        isSupplementaryKot: isSupplementary,
        pickupTime: orderType === 'Takeaway' ? pickupTime || undefined : undefined,
        pickupStatus: orderType === 'Takeaway' ? 'Preparing' : undefined,
        advanceBookingId: linkedAdvanceId || undefined,
        advanceDepositApplied: advanceDepositCredit > 0 ? advanceDepositCredit : undefined,
        isWithoutGst: !gstEnabled,
        pricesIncludeGst: gstEnabled && Boolean(pricesIncludeGst),
        gstRate: effectiveGstPct,
        customerGstin:
          customerGstin.trim() ||
          (isRoomService ? activeBooking?.companyGst || undefined : undefined),
        companyName:
          companyName.trim() ||
          (isRoomService ? activeBooking?.companyName || undefined : undefined),
        customerAddress:
          customerAddress.trim() ||
          (isRoomService ? activeBooking?.address || undefined : undefined),
        tourNo:
          tourNo.trim() ||
          (isRoomService ? activeBooking?.tourNo || activeBooking?.voucherNumber || undefined : undefined),
        nationality:
          nationality.trim() ||
          (isRoomService ? activeBooking?.nationality || undefined : undefined),
        discountMeta:
          (discountEnabled && bill.discountEntered > 0) || itemLevelDiscountSum > 0
            ? {
                type: discountType,
                value: Number(discountValue) || itemLevelDiscountSum,
                amount: bill.discountEntered,
                couponCode: appliedCouponCode || undefined,
                reason: discountReason.trim() || (appliedCouponCode ? `Coupon ${appliedCouponCode}` : 'Item Discount'),
                by: loggedInUser,
                at: nowIso,
              }
            : undefined,
        settlement: bill.settlementApplied
          ? {
              originalAmount: bill.grandBeforeSettlement,
              finalAmount: bill.payable,
              adjustment: bill.settlementAdjustment,
              reason: settlementReason.trim(),
              authorisedBy: loggedInUser,
              at: nowIso,
            }
          : undefined,
        priceOverrides: priceOverrides.length > 0 ? priceOverrides : undefined,
        bomDeducted: bomDeductionSnapshot.length > 0,
        bomDeductionSnapshot: bomDeductionSnapshot.length > 0 ? bomDeductionSnapshot : undefined,
      };

      onCreatePosOrder(newOrder, isRoomPost ? activeBooking?.id : undefined);

      // Deduct product stock if stockTracking is enabled on any ordered menu item
      if (onUpdateMenuItem) {
        const qtyByItem = new Map<string, { item: PosMenuItem; qty: number }>();
        cart.forEach((c) => {
          const prev = qtyByItem.get(c.item.id);
          qtyByItem.set(c.item.id, { item: c.item, qty: (prev?.qty || 0) + c.qty });
        });
        qtyByItem.forEach(({ item, qty }) => {
          if (item.stockTracking && item.currentStock !== undefined) {
            const nextStock = Math.max(0, Number(item.currentStock) - qty);
            onUpdateMenuItem({
              ...item,
              currentStock: nextStock,
              available: nextStock > 0,
            });
          }
        });
      }

      // Deduct warehouse inventory raw materials ONLY on confirmed order creation (4-decimal exact precision)
      if (onRecordStockMovement && bomDeductionSnapshot.length > 0) {
        bomDeductionSnapshot.forEach((snap) => {
          onRecordStockMovement(
            snap.inventoryItemId,
            'OUT',
            snap.deductedQty,
            'Restaurant Kitchen',
            `POS Order ${orderNum} (${snap.ingredientName} ${snap.deductedQty} ${snap.unit})`
          );
        });
      }

      // Multi-device sync broadcast
      broadcastPosEvent('ORDER_CREATED', { orderId: newOrder.id, orderNumber: newOrder.orderNumber });

      // Mark linked Advance Booking as Completed / Converted
      if (linkedAdvanceId && onUpdatePosAdvanceBookings) {
        onUpdatePosAdvanceBookings(
          posAdvanceBookings.map((b) =>
            b.id === linkedAdvanceId ? { ...b, convertedPosOrderId: orderId, status: 'Completed' } : b
          )
        );
      }

      if (onAddAuditLog) {
        priceOverrides.forEach((po) =>
          onAddAuditLog(
            'POS Item Price Override',
            `${po.name}: Original ₹${po.originalPrice} → Custom ₹${po.newPrice} on order ${orderNum} by ${po.by} (${currentRole}). Reason: ${po.reason}`
          )
        );
        if (newOrder.discountMeta) {
          onAddAuditLog(
            'POS Discount Applied',
            `Order ${orderNum}: ₹${newOrder.discountMeta.amount} by ${loggedInUser}. Reason: ${newOrder.discountMeta.reason}`
          );
        }
        if (newOrder.settlement) {
          onAddAuditLog(
            'POS Negotiated Settlement',
            `Order ${orderNum}: ₹${newOrder.settlement.originalAmount} → ₹${newOrder.settlement.finalAmount} (adjustment ₹${newOrder.settlement.adjustment}) authorised by ${loggedInUser}. Reason: ${newOrder.settlement.reason}`
          );
        }
        if (isSupplementary && posCapabilities.kotEnabled) {
          onAddAuditLog('POS Supplementary KOT', `Table ${tableNumber}: ${kotNumber} created for check ${checkId} (new items only).`);
        }
      }

      if ((actionLabel === 'KOT_OPEN' || actionLabel === 'KOT') && posCapabilities.kotEnabled) {
        setPrintingKotOrder({ order: newOrder, isReprint: false });
      } else if (actionLabel === 'Print' || actionLabel === 'KOT + Invoice') {
        setPrintingFoodOrder(newOrder);
      }

      showToast(
        isRoomPost
          ? `Order ${orderNum} posted to Room ${activeRoomNumber} folio.`
          : isOpenCheck
          ? `${isSupplementary ? 'Supplementary ' : ''}${kotNumber} sent to Kitchen! Table ${tableNumber} check stays open (due ₹${balanceDue}).`
          : payStatus === 'Partially Paid'
          ? `Order ${orderNum} saved — ₹${totalReceivedWithDeposit} received, balance ₹${balanceDue}.`
          : `Order ${orderNum} saved & paid (${summary}).`,
        'success'
      );
      setCart([]);
      resetBillingState();
      setShowAdditionalModal(false);
    } finally {
      isSubmittingRef.current = false;
    }
}
