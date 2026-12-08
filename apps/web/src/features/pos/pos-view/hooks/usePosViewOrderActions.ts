import { getValidHybridSplits, formatHybridLabel } from '../../../billing/HybridSplitPaymentBox';
import { PosOrder, PosOrderItem } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { createPrintKotTicket } from '../utils/printKotTicket';
import type { ExtendedCartItem } from '../types';

export function usePosViewOrderActions(ctx: any): any {
  const {
    items,
    orders,
    onUpdateOrders,
    checkins,
    selectedHotelId,
    hotelName,
    hotelSettings,
    onAddAuditLog,
    setActiveTab,
    setTables,
    cart,
    setCart,
    orderType,
    setOrderType,
    tableNo,
    setTableNo,
    assignedWaiter,
    setAssignedWaiter,
    selectedRoomNumber,
    guestName,
    customerPhone,
    deliveryAddress,
    orderNotes,
    appliedCoupon,
    paymentMethod,
    activeOrderId,
    setActiveOrderId,
    setViewingKotOrder,
    settlingOrder,
    setSettlingOrder,
    settlementDiscount,
    setSettlementDiscount,
    settlementPaymentMethod,
    setSettlementPaymentMethod,
    settleHybridRows,
    setViewingReceiptOrder,
    applyGstOnOrder,
    orderDateInput,
    setOrderDateInput,
    orderTimeInput,
    setOrderTimeInput,
    setShowHeldOrdersDrawer,
    checkedInGuests,
    foodGstRate,
    cartSubtotal,
    couponDiscountAmount,
    totalDiscountAmount,
    cartTax,
    cartGrandTotal,
    computeSettledOrderTotals,
    showNotice,
    validateInventoryStockForOrderItems,
    deductInventoryStockForOrder,
    syncPosOrderToGuestFolio,
    handleClearCart,
  } = ctx;

  // -------------------------------------------------------------
  // POS WORKFLOW IMPLEMENTATION:
  // Create Order -> Save Order -> Send KOT -> Kitchen Status -> Settlement -> Generate Invoice -> Payment -> Close Order
  // -------------------------------------------------------------

  // STEP 1 & 2: Save Order (returns saved order so Send KOT works in a single click!)
  const handleSaveOrder = (): PosOrder | null => {
    if (cart.length === 0) {
      showToast('Cart is empty. Please add menu items first.', 'warning');
      return null;
    }

    const isRoomBilled = orderType === 'Room Charge' || paymentMethod === 'Room Charge';
    if ((isRoomBilled || orderType === 'Room Service') && !selectedRoomNumber) {
      showToast('Please select a Room Number for Room Charge/Room Service!', 'warning');
      return null;
    }

    const activeStayForRoom = selectedRoomNumber
      ? checkedInGuests.find(c => String(c.roomNumber) === String(selectedRoomNumber))
      : undefined;

    if (isRoomBilled && !activeStayForRoom) {
      showToast(
        `Cannot post Room Charge: Room ${selectedRoomNumber} does not have an active checked-in guest stay.`,
        'error'
      );
      return null;
    }

    const resolveCatalogPrice = (c: ExtendedCartItem): number => {
      if (c.selectedVariant && c.item.variants?.length) {
        const v = c.item.variants.find(vr => vr.name === c.selectedVariant);
        if (v) return Number(v.price) || Number(c.item.price) || 0;
      }
      return Number(c.item.price) || 0;
    };

    const orderItems: PosOrderItem[] = cart.map(c => ({
      itemId: c.item.id,
      itemName: c.item.name,
      itemCode: c.item.code,
      price: c.unitPrice,
      menuPrice: resolveCatalogPrice(c),
      taxRate: c.item.taxRate ?? foodGstRate,
      quantity: c.quantity,
      total: c.totalPrice,
      selectedVariant: c.selectedVariant,
      selectedAddons: c.selectedAddons,
      selectedModifiers: c.selectedModifiers,
      itemNotes: c.itemNotes
    }));

    // Validate inventory stock before saving
    const stockError = validateInventoryStockForOrderItems(orderItems);
    if (stockError) {
      showToast(stockError, 'error');
      return null;
    }

    const resolvedGuestName =
      activeStayForRoom?.guestName ||
      guestName.trim() ||
      (selectedRoomNumber ? `Room ${selectedRoomNumber} Guest` : 'Walk-in Guest');

    let savedOrderObj: PosOrder;

    if (activeOrderId) {
      // Update existing saved order (Allow edit before settlement)
      const existing = orders.find(o => o.id === activeOrderId);
      if (existing?.isSettled) {
        showToast('This order is already settled and locked!', 'warning');
        return null;
      }

      savedOrderObj = {
        ...existing!,
        orderType,
        tableNo: orderType === 'Dine In' ? tableNo : undefined,
        roomNumber: selectedRoomNumber || undefined,
        checkinId: activeStayForRoom?.id || existing?.checkinId,
        folioChargeId: isRoomBilled ? `EC-POS-${existing!.id}` : existing?.folioChargeId,
        guestName: resolvedGuestName,
        customerPhone: customerPhone.trim() || undefined,
        deliveryAddress: orderType === 'Delivery' ? deliveryAddress : undefined,
        waiterName: orderType === 'Dine In' ? assignedWaiter : undefined,
        items: orderItems,
        subtotal: cartSubtotal,
        isWithoutGst: !applyGstOnOrder,
        taxAmount: applyGstOnOrder ? cartTax : 0,
        discount: totalDiscountAmount,
        couponCode: appliedCoupon?.code,
        couponDiscount: couponDiscountAmount,
        grandTotal: cartGrandTotal,
        paymentMethod: isRoomBilled ? 'Room Charge' : paymentMethod,
        paymentStatus: (isRoomBilled ? 'Posted to Room' : existing?.paymentStatus || 'Unpaid') as any,
        isSaved: true,
        isHeld: false,
        status: existing?.kotSent ? existing.status : 'Saved',
        kitchenStatus: existing?.kitchenStatus || 'Pending',
        date: orderDateInput || existing?.date || new Date().toISOString().split('T')[0],
        time: orderTimeInput || existing?.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        notes: orderNotes
      };

      if (isRoomBilled && activeStayForRoom) {
        syncPosOrderToGuestFolio(savedOrderObj, activeStayForRoom);
      } else if (!isRoomBilled && typeof ctx.onUpdateCheckins === 'function' && Array.isArray(checkins)) {
        // Remove stale EC-POS-${activeOrderId} folio charge when switching a saved Room Charge order to counter payment
        const staleChargeId = existing?.folioChargeId || `EC-POS-${activeOrderId}`;
        const hasStale = checkins.some(
          (c: any) =>
            Array.isArray(c.extraCharges) &&
            c.extraCharges.some((ec: any) => ec && (ec.id === staleChargeId || ec.id === `EC-POS-${activeOrderId}`))
        );
        if (hasStale) {
          ctx.onUpdateCheckins(
            checkins.map((c: any) =>
              Array.isArray(c.extraCharges)
                ? {
                    ...c,
                    extraCharges: c.extraCharges.filter(
                      (ec: any) => ec && ec.id !== staleChargeId && ec.id !== `EC-POS-${activeOrderId}`
                    ),
                  }
                : c
            )
          );
        }
      }

      const updatedOrders = orders.map(o => (o.id === activeOrderId ? savedOrderObj : o));
      onUpdateOrders(updatedOrders);
      onAddAuditLog?.(
        'POS Order Updated',
        `Updated POS Order #${savedOrderObj.orderNumber} (${savedOrderObj.orderType}) for ${resolvedGuestName} — Total: ₹${savedOrderObj.grandTotal.toFixed(2)}.`
      );
      showNotice(`Order #${savedOrderObj.orderNumber} (${resolvedGuestName}) saved. Send KOT when ready!`);
    } else {
      // Create new order
      const newOrderId = `order-${Date.now()}`;
      const newOrderNum = `POS-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      savedOrderObj = {
        id: newOrderId,
        orderNumber: newOrderNum,
        orderType,
        tableNo: orderType === 'Dine In' ? tableNo : undefined,
        roomNumber: selectedRoomNumber || undefined,
        checkinId: activeStayForRoom?.id,
        folioChargeId: isRoomBilled ? `EC-POS-${newOrderId}` : undefined,
        guestName: resolvedGuestName,
        customerPhone: customerPhone.trim() || undefined,
        deliveryAddress: orderType === 'Delivery' ? deliveryAddress : undefined,
        waiterName: orderType === 'Dine In' ? assignedWaiter : undefined,
        items: orderItems,
        subtotal: cartSubtotal,
        isWithoutGst: !applyGstOnOrder,
        taxAmount: applyGstOnOrder ? cartTax : 0,
        discount: totalDiscountAmount,
        couponCode: appliedCoupon?.code,
        couponDiscount: couponDiscountAmount,
        grandTotal: cartGrandTotal,
        paymentMethod: isRoomBilled ? 'Room Charge' : paymentMethod,
        paymentStatus: (isRoomBilled ? 'Posted to Room' : 'Unpaid') as any,
        status: 'Saved',
        date: orderDateInput || new Date().toISOString().split('T')[0],
        time: orderTimeInput || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        hotelId: selectedHotelId,
        isSaved: true,
        kotSent: false,
        kitchenStatus: 'Pending',
        isSettled: false,
        inventoryUpdated: true,
        notes: orderNotes
      };

      // Deduct inventory stock & record OUT stock movement immediately on order creation
      deductInventoryStockForOrder({ ...savedOrderObj, inventoryUpdated: false });

      // If Room Charge, immediately post to active guest folio (idempotent EC-POS-<id>)
      if (isRoomBilled && activeStayForRoom) {
        syncPosOrderToGuestFolio(savedOrderObj, activeStayForRoom);
      }

      onUpdateOrders([savedOrderObj, ...orders]);
      setActiveOrderId(savedOrderObj.id);
      onAddAuditLog?.(
        'POS Order Created',
        `Created POS Order #${savedOrderObj.orderNumber} (${savedOrderObj.orderType}${savedOrderObj.roomNumber ? `, Room ${savedOrderObj.roomNumber}` : ''}) for ${resolvedGuestName} — Total: ₹${savedOrderObj.grandTotal.toFixed(2)}.`
      );

      // Update table status if Dine-In
      if (orderType === 'Dine In' && tableNo) {
        setTables(prev =>
          prev.map(t =>
            t.tableNumber === tableNo ? { ...t, status: 'Occupied', currentOrderId: savedOrderObj.id } : t
          )
        );
      }

      showNotice(
        isRoomBilled
          ? `Order #${savedOrderObj.orderNumber} saved & ₹${savedOrderObj.grandTotal.toFixed(2)} posted to Room ${selectedRoomNumber} Folio!`
          : `Order #${savedOrderObj.orderNumber} created & saved successfully!`
      );
    }
    return savedOrderObj;
  };


  const printKotTicket = createPrintKotTicket({ items, hotelName, hotelSettings, foodGstRate });


  // Sync updated KOT back to orders + linked guest Room Folio (if Room Charge)
  const commitUpdatedKotOrder = (updatedKot: PosOrder, baseList?: PosOrder[]) => {
    setViewingKotOrder(updatedKot);
    const sourceOrders = baseList || orders;
    const exists = sourceOrders.some(o => o.id === updatedKot.id);
    const nextOrders = exists
      ? sourceOrders.map(o => (o.id === updatedKot.id ? updatedKot : o))
      : [updatedKot, ...sourceOrders];
    onUpdateOrders(nextOrders);
    if (updatedKot.orderType === 'Room Charge' || updatedKot.paymentMethod === 'Room Charge') {
      const stay =
        (updatedKot.checkinId && checkins.find(c => c.id === updatedKot.checkinId && !c.checkedOutDateTime)) ||
        (updatedKot.roomNumber && checkedInGuests.find(c => String(c.roomNumber) === String(updatedKot.roomNumber)));
      if (stay) {
        syncPosOrderToGuestFolio(updatedKot, stay);
      }
    }
  };

  // STEP 3: Send KOT (auto-saves if needed and opens KOT Price & GST Print Modal in 1 click!)
  const handleSendKot = () => {
    let orderToSendKot: PosOrder | undefined = activeOrderId
      ? orders.find(o => o.id === activeOrderId)
      : undefined;

    let latestOrdersList = orders;
    if (!orderToSendKot || !orderToSendKot.isSaved || cart.length > 0) {
      const freshlySaved = handleSaveOrder();
      if (!freshlySaved) return;
      orderToSendKot = freshlySaved;
      const alreadyIn = orders.some(o => o.id === freshlySaved.id);
      latestOrdersList = alreadyIn
        ? orders.map(o => (o.id === freshlySaved.id ? freshlySaved : o))
        : [freshlySaved, ...orders];
    }

    const updatedOrder: PosOrder = {
      ...orderToSendKot,
      kotSent: true,
      kotSentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'KOT Sent',
      kitchenStatus: orderToSendKot.kitchenStatus || 'Pending'
    };

    commitUpdatedKotOrder(updatedOrder, latestOrdersList);
    onAddAuditLog?.(
      'POS KOT Sent',
      `Sent Kitchen Order Ticket (KOT) for Order #${updatedOrder.orderNumber} (${updatedOrder.items.length} item(s), ${updatedOrder.isWithoutGst ? 'GST Excluded' : 'GST Included'}).`
    );

    showNotice(`KOT Ticket #${updatedOrder.orderNumber} ready — review/edit item prices or GST & Print KOT!`);
  };

  // STEP: Hold Order
  const handleHoldOrder = () => {
    if (cart.length === 0) return;
    const holdNoteInput = prompt('Enter hold note (e.g., Guest stepped out):') || 'Order Held';

    const newOrderNum = `POS-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const heldOrderObj: PosOrder = {
      id: `order-held-${Date.now()}`,
      orderNumber: newOrderNum,
      orderType,
      tableNo: orderType === 'Dine In' ? tableNo : undefined,
      items: cart.map(c => ({
        itemId: c.item.id,
        itemName: c.item.name,
        itemCode: c.item.code,
        price: c.unitPrice,
        taxRate: c.item.taxRate ?? foodGstRate,
        quantity: c.quantity,
        total: c.totalPrice,
        selectedVariant: c.selectedVariant,
        selectedAddons: c.selectedAddons,
        selectedModifiers: c.selectedModifiers,
        itemNotes: c.itemNotes
      })),
      subtotal: cartSubtotal,
      taxAmount: cartTax,
      discount: totalDiscountAmount,
      grandTotal: cartGrandTotal,
      paymentMethod,
      paymentStatus: 'Unpaid',
      status: 'Held',
      date: orderDateInput || new Date().toISOString().split('T')[0],
      time: orderTimeInput || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hotelId: selectedHotelId,
      isHeld: true,
      heldAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      holdNote: holdNoteInput
    };

    onUpdateOrders([heldOrderObj, ...orders]);
    onAddAuditLog?.(
      'POS Order Held',
      `Placed POS Order #${heldOrderObj.orderNumber} (₹${heldOrderObj.grandTotal.toFixed(2)}) on hold — Note: "${holdNoteInput}".`
    );
    handleClearCart();
    showNotice(`Order #${heldOrderObj.orderNumber} placed on Hold.`);
  };

  // STEP: Resume Held Order
  const handleResumeHeldOrder = (heldOrder: PosOrder) => {
    setActiveOrderId(heldOrder.id);
    setOrderType(heldOrder.orderType);
    if (heldOrder.tableNo) setTableNo(heldOrder.tableNo);
    if (heldOrder.date) setOrderDateInput(String(heldOrder.date).slice(0, 10));
    if (heldOrder.time && /^\d{2}:\d{2}/.test(String(heldOrder.time))) setOrderTimeInput(String(heldOrder.time).slice(0, 5));

    // Reconstruct cart
    const reconstructedCart: ExtendedCartItem[] = heldOrder.items.map((it, idx) => {
      const origItem = items.find(i => i.id === it.itemId) || {
        id: it.itemId,
        name: it.itemName,
        code: it.itemCode,
        category: 'Food',
        price: it.price,
        taxRate: it.taxRate,
        available: true
      };

      return {
        cartId: `cart-res-${idx}-${Date.now()}`,
        item: origItem,
        quantity: it.quantity,
        selectedVariant: it.selectedVariant,
        selectedAddons: it.selectedAddons,
        selectedModifiers: it.selectedModifiers,
        itemNotes: it.itemNotes,
        unitPrice: it.price,
        totalPrice: it.total
      };
    });

    setCart(reconstructedCart);

    // Un-hold order
    const updated = orders.map(o => (o.id === heldOrder.id ? { ...o, isHeld: false, status: 'Saved' as const } : o));
    onUpdateOrders(updated);
    onAddAuditLog?.(
      'POS Order Resumed',
      `Resumed held POS Order #${heldOrder.orderNumber} (₹${heldOrder.grandTotal.toFixed(2)}).`
    );
    setShowHeldOrdersDrawer(false);
    showNotice(`Resumed held order #${heldOrder.orderNumber}`);
  };

  // STEP 4 & 5: Settlement & Invoice Generation
  const handleOpenSettlementModal = (orderToSettle?: PosOrder) => {
    let target = orderToSettle;

    if (!target && activeOrderId) {
      target = orders.find(o => o.id === activeOrderId);
    }

    if (!target) {
      if (cart.length === 0) {
        showToast('Please add items to cart and save order before settlement.', 'warning');
        return;
      }
      handleSaveOrder();
      const newlySaved = orders.find(o => o.id === activeOrderId);
      if (newlySaved) target = newlySaved;
    }

    if (!target) return;

    if (target.isSettled) {
      showToast('This order is already settled and locked!', 'warning');
      return;
    }

    setSettlingOrder(target);
    setSettlementDiscount(target.discount);
    setSettlementPaymentMethod(target.paymentMethod);
  };

  const handleConfirmSettlement = () => {
    if (!settlingOrder) return;

    // If inventory was not yet deducted on save, validate stock before settling
    if (!settlingOrder.inventoryUpdated) {
      const stockError = validateInventoryStockForOrderItems(settlingOrder.items);
      if (stockError) {
        showToast(stockError, 'error');
        return;
      }
    }

    const isRoomChargeSettlement =
      settlementPaymentMethod === 'Room Charge' || settlingOrder.orderType === 'Room Charge';
    const roomNumForFolio = settlingOrder.roomNumber || selectedRoomNumber;
    const activeStay = roomNumForFolio
      ? checkedInGuests.find(c => String(c.roomNumber) === String(roomNumForFolio))
      : settlingOrder.checkinId
      ? checkins.find(c => c.id === settlingOrder.checkinId && !c.checkedOutBy)
      : undefined;

    if (isRoomChargeSettlement && !activeStay) {
      showToast(
        `Cannot settle via Room Charge: Room ${roomNumForFolio || 'N/A'} has no active checked-in guest stay.`,
        'error'
      );
      return;
    }

    const settledTotals = computeSettledOrderTotals(settlingOrder, settlementDiscount);

    const generatedInvNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const finalSettledOrder: PosOrder = {
      ...settlingOrder,
      roomNumber: roomNumForFolio || settlingOrder.roomNumber,
      checkinId: activeStay?.id || settlingOrder.checkinId,
      folioChargeId: isRoomChargeSettlement ? `EC-POS-${settlingOrder.id}` : settlingOrder.folioChargeId,
      discount: settledTotals.discount,
      taxAmount: settledTotals.taxAmount,
      grandTotal: settledTotals.grandTotal,
      paymentMethod:
        settlementPaymentMethod === 'Hybrid'
          ? (formatHybridLabel(settleHybridRows) as any)
          : settlementPaymentMethod,
      ...(settlementPaymentMethod === 'Hybrid' && getValidHybridSplits(settleHybridRows).length > 0
        ? { splitPayments: getValidHybridSplits(settleHybridRows) as any }
        : {}),
      paymentStatus: isRoomChargeSettlement ? 'Posted to Room' : 'Paid',
      status: 'Settled',
      isSettled: true,
      settledAt: new Date().toISOString(),
      invoiceGenerated: true,
      invoiceNumber: generatedInvNo,
      invoiceDate: settlingOrder.date || orderDateInput || new Date().toISOString().split('T')[0],
      isClosed: true,
      inventoryUpdated: true
    };

    // Deduct inventory stock & record OUT movement if not already deducted on save
    if (!settlingOrder.inventoryUpdated) {
      deductInventoryStockForOrder({ ...finalSettledOrder, inventoryUpdated: false });
    }

    // If settled via Room Charge, ensure guest folio extraCharge is up-to-date
    if (isRoomChargeSettlement && activeStay) {
      syncPosOrderToGuestFolio(finalSettledOrder, activeStay);
    }

    // Update Order list
    const updatedOrders = orders.map(o => (o.id === settlingOrder.id ? finalSettledOrder : o));
    onUpdateOrders(updatedOrders);

    // Free table if Dine In
    if (finalSettledOrder.tableNo) {
      setTables(prev =>
        prev.map(t =>
          t.tableNumber === finalSettledOrder.tableNo
            ? { ...t, status: 'Cleaning', currentOrderId: undefined }
            : t
        )
      );
    }

    // PMS Audit Log
    if (onAddAuditLog) {
      onAddAuditLog(
        'POS_ORDER_SETTLED',
        `Settled Order #${finalSettledOrder.orderNumber} via ${finalSettledOrder.paymentMethod} for ₹${finalSettledOrder.grandTotal.toFixed(2)}. Invoice #${generatedInvNo}`
      );
    }

    setSettlingOrder(null);
    setViewingReceiptOrder(finalSettledOrder);
    handleClearCart();
    showNotice(
      isRoomChargeSettlement
        ? `Order #${finalSettledOrder.orderNumber} posted to Room ${finalSettledOrder.roomNumber} Folio (₹${finalSettledOrder.grandTotal.toFixed(2)})!`
        : `Order #${finalSettledOrder.orderNumber} settled & Invoice #${generatedInvNo} generated!`
    );
  };

  // Handle Start Order for specific Table from Table Manager
  const handleStartOrderForTable = (tblNo: string, flr: string, waiter?: string) => {
    setActiveTab('terminal');
    setOrderType('Dine In');
    setTableNo(tblNo);
    if (waiter) setAssignedWaiter(waiter);

    // Check if table has an active unsettled order
    const existingActive = orders.find(
      o => o.tableNo === tblNo && !o.isSettled && o.status !== 'Cancelled'
    );

    if (existingActive) {
      setActiveOrderId(existingActive.id);
      if (existingActive.date) setOrderDateInput(String(existingActive.date).slice(0, 10));
      if (existingActive.time && /^\d{2}:\d{2}/.test(String(existingActive.time))) setOrderTimeInput(String(existingActive.time).slice(0, 5));
      // Reconstruct cart
      const reconstructedCart: ExtendedCartItem[] = existingActive.items.map((it, idx) => {
        const origItem = items.find(i => i.id === it.itemId) || {
          id: it.itemId,
          name: it.itemName,
          code: it.itemCode,
          category: 'Food',
          price: it.price,
          taxRate: it.taxRate,
          available: true
        };

        return {
          cartId: `cart-tbl-${idx}-${Date.now()}`,
          item: origItem,
          quantity: it.quantity,
          selectedVariant: it.selectedVariant,
          selectedAddons: it.selectedAddons,
          selectedModifiers: it.selectedModifiers,
          itemNotes: it.itemNotes,
          unitPrice: it.price,
          totalPrice: it.total
        };
      });
      setCart(reconstructedCart);
      showNotice(`Opened active order #${existingActive.orderNumber} for Table ${tblNo}`);
    } else {
      handleClearCart();
      setTableNo(tblNo);
      showNotice(`Started new order for Table ${tblNo}`);
    }
  };

  return {
    handleSaveOrder,
    printKotTicket,
    commitUpdatedKotOrder,
    handleSendKot,
    handleHoldOrder,
    handleResumeHeldOrder,
    handleOpenSettlementModal,
    handleConfirmSettlement,
    handleStartOrderForTable,
  };
}
