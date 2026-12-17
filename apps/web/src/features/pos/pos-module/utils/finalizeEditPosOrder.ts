import { PaymentMethod, PosOrderRecord } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { resolvePayStatus, sumPayRows, dominantMethod, PayRow, r4 } from '@directstay/shared/billing/posBilling';
import { getIstTodayStr } from '../utils/posHelpers';

export function finalizeEditPosOrder(ctx: any) {
  const {
    overriddenLines,
    menuItems,
    loggedInUser,
    currentRole,
    onAddAuditLog,
    onUpdatePosOrder,
    onRecordStockMovement,
    posCapabilities,
    orderType,
    tableNumber,
    dineInPax,
    waiterName,
    customerNameInput,
    customerPhoneInput,
    pickupTime,
    advanceDepositCredit,
    cart,
    setCart,
    editingOrder,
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
    customerGstin,
    companyName,
    customerAddress,
    tourNo,
    nationality,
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
    alreadyPaidOnEditingOrder,
    netPayableAfterDeposit,
    resetBillingState,
    buildPayRows,
    actionLabel,
    isRoomService,
  } = ctx;
      const noNewPaymentNow = actionLabel === 'UPDATE_ONLY' || actionLabel === 'KOT_OPEN';
      const isRoomPostEdit =
        isRoomService &&
        (noNewPaymentNow
          ? editingOrder.paymentStatus === 'Unpaid (Room Folio)' || editingOrder.paymentMethod === 'Room Charge'
          : payMode === 'Room Charge');
      const keepOpenEdit =
        noNewPaymentNow ||
        (orderType === 'Dine In' && keepTableOpen) ||
        netPayableAfterDeposit <= 0.005;

      if (!isRoomPostEdit && !keepOpenEdit && payMode === 'UPI' && !upiVerified) {
        showToast(
          'UPI payment requires manual verification by staff. Please confirm receipt and check "Verified", or click "Update Order" to save without recording payment.',
          'warning'
        );
        return;
      }

      const newRows: PayRow[] = isRoomPostEdit || keepOpenEdit ? [] : buildPayRows();
      if (!isRoomPostEdit && !keepOpenEdit && payMode === 'Hybrid') {
        if (newRows.length < 2) {
          showToast('Hybrid payment needs at least two payment methods with amounts greater than ₹0.', 'warning');
          return;
        }
        const unverifiedUpiRow = newRows.find((r) => r.method === 'UPI' && r.verificationStatus !== 'verified');
        if (unverifiedUpiRow) {
          showToast('UPI split payment entry is not verified. Please confirm receipt and check "Verified".', 'warning');
          return;
        }
      }

      const receivedNowEdit = sumPayRows(newRows);
      const totalPaidAfterEdit = r2(alreadyPaidOnEditingOrder + advanceDepositCredit + receivedNowEdit);
      if (!noNewPaymentNow && receivedNowEdit > 0 && totalPaidAfterEdit > grandTotal + 0.5) {
        showToast(
          `Total paid (₹${totalPaidAfterEdit}) cannot exceed updated bill total (₹${grandTotal}).`,
          'error'
        );
        return;
      }

      isSubmittingRef.current = true;
      try {
        const nowIso = new Date().toISOString();
        const prevOrderDateStr = String(editingOrder.dateTime || '').slice(0, 10);
        const nextOrderDateTimeStr = resolveOrderDateTimeStr(editingOrder.dateTime);
        const nextOrderDateStr = nextOrderDateTimeStr.slice(0, 10);
        const effectiveEditPayTimeIso =
          nextOrderDateStr && nextOrderDateStr !== getIstTodayStr()
            ? `${nextOrderDateStr}T${customOrderTime || '12:00'}:00`
            : nowIso;
        const prevPayments = (editingOrder.payments || []).map((p) => {
          if (
            prevOrderDateStr &&
            nextOrderDateStr &&
            prevOrderDateStr !== nextOrderDateStr &&
            String(p.time || '').startsWith(prevOrderDateStr)
          ) {
            return { ...p, time: `${nextOrderDateStr}${String(p.time).slice(10)}` };
          }
          return p;
        });
        const appendedPayments = [
          ...prevPayments,
          ...newRows.map((r, i) => ({
            id: `PAY-${editingOrder.id}-${prevPayments.length + i + 1}`,
            method: r.method,
            amount: r.amount,
            reference: r.reference,
            time: effectiveEditPayTimeIso,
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

        const payStatusEdit = isRoomPostEdit
          ? 'Unpaid (Room Folio)'
          : resolvePayStatus(grandTotal, totalPaidAfterEdit);
        const balanceDueEdit = isRoomPostEdit
          ? grandTotal
          : r2(Math.max(0, grandTotal - totalPaidAfterEdit));
        const isOpenCheckEdit = orderType === 'Dine In' && balanceDueEdit > 0.5;
        const legacyMethodEdit = (
          isRoomPostEdit
            ? 'Room Charge'
            : newRows.length > 0
            ? dominantMethod(newRows)
            : editingOrder.paymentMethod || 'Cash'
        ) as PaymentMethod;
        const summaryEdit = isRoomPostEdit
          ? 'Posted to Room Folio'
          : appendedPayments.length > 0
          ? appendedPayments.map((p) => `${p.method} ₹${p.amount}`).join(' + ')
          : 'Unpaid';

        const priceOverridesEdit = overriddenLines.map((c) => {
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

        const updatedItems = cart.map((c) => {
          const { configuredUnitPrice, addonTotal } = getLineConfiguredInfo(c);
          const unit = getEffectiveLineUnitPrice(c);
          const overridden = isCartLinePriceOverridden(c);
          const prevLine = editingOrder.items.find(
            (oldIt) => oldIt.itemId === c.item.id && (oldIt.variant || '') === (c.variant || '')
          );
          return {
            itemId: c.item.id,
            name: c.item.name,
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
            itemStatus:
              prevLine && c.qty <= prevLine.qty
                ? prevLine.itemStatus || 'KOT Sent'
                : 'KOT Sent',
          };
        });

        const hasUnservedAfterEdit = updatedItems.some((i) => i.itemStatus !== 'Served');
        const nextKotStatus =
          editingOrder.kotStatus === 'Served' && hasUnservedAfterEdit
            ? 'Preparing'
            : editingOrder.kotStatus;

        // Recompute BOM snapshot for updated cart (4-decimal precision)
        const updatedBomMap = new Map<
          string,
          { inventoryItemId: string; ingredientName: string; deductedQty: number; unit: string }
        >();
        cart.forEach((ci) => {
          if (ci.item.recipeIngredients && ci.item.recipeIngredients.length > 0) {
            ci.item.recipeIngredients.forEach((ing) => {
              const reqQty = r4(ing.quantity * ci.qty);
              if (reqQty > 0) {
                const prev = updatedBomMap.get(ing.inventoryItemId);
                updatedBomMap.set(ing.inventoryItemId, {
                  inventoryItemId: ing.inventoryItemId,
                  ingredientName: ing.ingredientName,
                  deductedQty: r4((prev?.deductedQty || 0) + reqQty),
                  unit: ing.unit,
                });
              }
            });
          }
        });
        const updatedBomSnapshot = Array.from(updatedBomMap.values());

        const updatedOrder: PosOrderRecord = {
          ...editingOrder,
          orderType,
          roomNumber: isRoomService ? activeRoomNumber : undefined,
          roomName: isRoomService ? `Room ${activeRoomNumber}` : undefined,
          bookingId: isRoomPostEdit ? activeBooking?.id : undefined,
          tableNumber: orderType === 'Dine In' ? tableNumber : undefined,
          pax: orderType === 'Dine In' ? dineInPax : undefined,
          waiterName: waiterName.trim() || undefined,
          customerName: isRoomService
            ? customerNameInput.trim() || activeBooking?.customerName || 'In-House Guest'
            : customerNameInput.trim() ||
              companyName.trim() ||
              (orderType === 'Takeaway' ? 'Takeaway Customer' : 'Walk-In Diner'),
          customerPhone: isRoomService
            ? customerPhoneInput.trim() || activeBooking?.mobile || ''
            : customerPhoneInput.trim(),
          items: updatedItems,
          subtotal,
          discount: discountAmount,
          packagingCharge: extraPkg > 0 ? extraPkg : undefined,
          taxAmount,
          grandTotal,
          paymentMethod: legacyMethodEdit,
          paymentStatus: payStatusEdit,
          kotStatus: nextKotStatus,
          instructions,
          dateTime: resolveOrderDateTimeStr(editingOrder.dateTime),
          payments: appendedPayments,
          amountPaid: isRoomPostEdit ? 0 : Math.min(grandTotal, totalPaidAfterEdit),
          balanceDue: balanceDueEdit,
          paymentSummary: summaryEdit,
          isOpenCheck: isOpenCheckEdit,
          pickupTime: orderType === 'Takeaway' ? pickupTime || undefined : undefined,
          isWithoutGst: !gstEnabled,
          pricesIncludeGst: gstEnabled && Boolean((editingOrder as any).pricesIncludeGst),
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
                  reason:
                    discountReason.trim() ||
                    (appliedCouponCode ? `Coupon ${appliedCouponCode}` : 'Item Discount'),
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
          priceOverrides: priceOverridesEdit.length > 0 ? priceOverridesEdit : undefined,
          bomDeducted: updatedBomSnapshot.length > 0 || Boolean(editingOrder.bomDeducted),
          bomDeductionSnapshot: updatedBomSnapshot.length > 0 ? updatedBomSnapshot : undefined,
        };

        // Adjust Recipe BOM raw ingredient delta (newQty - oldQty, 4-decimal precision)
        if (onRecordStockMovement) {
          const oldQtyByItem = new Map<string, number>();
          editingOrder.items.forEach((oi) => {
            oldQtyByItem.set(oi.itemId, (oldQtyByItem.get(oi.itemId) || 0) + oi.qty);
          });
          const newQtyByItem = new Map<string, number>();
          cart.forEach((ci) => {
            newQtyByItem.set(ci.item.id, (newQtyByItem.get(ci.item.id) || 0) + ci.qty);
          });
          const allIds = new Set([...oldQtyByItem.keys(), ...newQtyByItem.keys()]);
          allIds.forEach((mId) => {
            const delta = (newQtyByItem.get(mId) || 0) - (oldQtyByItem.get(mId) || 0);
            if (delta === 0) return;
            const mObj = menuItems.find((m) => m.id === mId);
            if (mObj?.recipeIngredients && mObj.recipeIngredients.length > 0) {
              mObj.recipeIngredients.forEach((ing) => {
                const diffAmt = r4(Math.abs(delta) * ing.quantity);
                if (diffAmt > 0) {
                  onRecordStockMovement(
                    ing.inventoryItemId,
                    delta > 0 ? 'OUT' : 'IN',
                    diffAmt,
                    'Restaurant Kitchen',
                    `POS Order Edited ${editingOrder.orderNumber} (${mObj.name} ${delta > 0 ? `+${delta}` : delta})`
                  );
                }
              });
            }
          });
        }

        if (onUpdatePosOrder) onUpdatePosOrder(updatedOrder);
        broadcastPosEvent('ORDER_UPDATED', {
          orderId: updatedOrder.id,
          orderNumber: updatedOrder.orderNumber,
        });

        if (onAddAuditLog) {
          priceOverridesEdit.forEach((po) =>
            onAddAuditLog(
              'POS Item Price Override',
              `${po.name}: Original ₹${po.originalPrice} → Custom ₹${po.newPrice} on order ${updatedOrder.orderNumber} by ${po.by} (${currentRole}). Reason: ${po.reason}`
            )
          );
          onAddAuditLog(
            'POS Order Edited',
            `Order ${updatedOrder.orderNumber} (${updatedOrder.tableNumber ? `Table ${updatedOrder.tableNumber}` : updatedOrder.orderType}) updated by ${loggedInUser} — Total ₹${updatedOrder.grandTotal}, Due ₹${updatedOrder.balanceDue}.`
          );
        }

        if ((actionLabel === 'KOT_OPEN' || actionLabel === 'KOT') && posCapabilities.kotEnabled) {
          setPrintingKotOrder({ order: updatedOrder, isReprint: false });
        } else if (actionLabel === 'Print' || actionLabel === 'KOT + Invoice') {
          setPrintingFoodOrder(updatedOrder);
        }

        showToast(
          `Order ${updatedOrder.orderNumber} updated! Total: ${formatCurrency(updatedOrder.grandTotal)}${
            updatedOrder.balanceDue ? ` (Due: ${formatCurrency(updatedOrder.balanceDue)})` : ' (Paid)'
          }`,
          'success'
        );
        setCart([]);
        resetBillingState();
        setShowAdditionalModal(false);
      } finally {
        isSubmittingRef.current = false;
      }
      return;
}
