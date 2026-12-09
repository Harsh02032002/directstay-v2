import React from 'react';
import { PosItem, PosOrder, PosOrderItem, GuestCheckIn, ExtraCharge, InventoryProduct, InventoryStockMovement, PosCategory } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import type { ExtendedCartItem } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function usePosViewInventoryAndCart(state: any): any {
  const {
    onUpdateItems,
    checkins,
    onUpdateCheckins,
    inventoryProducts,
    onUpdateInventoryProducts,
    inventoryStockMovements,
    onUpdateInventoryMovements,
    selectedHotelId,
    onAddAuditLog,
    categories,
    setCategories,
    coupons,
    setSelectedCategory,
    setSelectedSubCategory,
    setShowQuickCatModal,
    quickCatMode,
    quickCatName,
    setQuickCatName,
    quickCatSubInput,
    setQuickCatSubInput,
    quickTargetCatId,
    setCart,
    setSelectedRoomNumber,
    setGuestName,
    setCustomerPhone,
    setDeliveryAddress,
    setOrderNotes,
    setAppliedCoupon,
    couponCodeInput,
    setCouponCodeInput,
    setManualDiscount,
    setActiveOrderId,
    setCustomizingItem,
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
    setOrderDateInput,
    setOrderTimeInput,
    effectiveItems,
    checkedInGuests,
    foodGstRate,
    cartSubtotal,
    showNotice,
  } = state;

  // Validate available inventory stock before order save / settlement
  const validateInventoryStockForOrderItems = (orderItems: PosOrderItem[]): string | null => {
    if (!inventoryProducts || inventoryProducts.length === 0) return null;
    const requiredByProdId = new Map<string, { qty: number; itemName: string }>();
    for (const oi of orderItems) {
      const menuItem = effectiveItems.find(i => i.id === oi.itemId);
      if (menuItem && menuItem.inventoryProductId) {
        const prev = requiredByProdId.get(menuItem.inventoryProductId);
        requiredByProdId.set(menuItem.inventoryProductId, {
          qty: (prev?.qty || 0) + Number(oi.quantity || 0),
          itemName: oi.itemName || menuItem.name
        });
      }
    }
    for (const [prodId, reqInfo] of requiredByProdId.entries()) {
      const prod = inventoryProducts.find(p => p.id === prodId);
      if (prod && prod.currentStock < reqInfo.qty) {
        return `Insufficient stock for "${prod.name}" (Menu: ${reqInfo.itemName}). Available: ${prod.currentStock} ${prod.unit || 'units'}, Required: ${reqInfo.qty}.`;
      }
    }
    return null;
  };

  // Deduct inventory stock, recalculate status & lastUpdated, and append OUT StockMovement entries
  const deductInventoryStockForOrder = (orderObj: PosOrder) => {
    if (orderObj.inventoryUpdated || !onUpdateInventoryProducts || inventoryProducts.length === 0) {
      return;
    }
    const updatedProds = [...inventoryProducts];
    const newMovements: InventoryStockMovement[] = [];
    const todayStr = getTodayIst();
    let stockDeductedCount = 0;

    for (const orderItem of orderObj.items) {
      const menuItem = effectiveItems.find(i => i.id === orderItem.itemId);
      if (menuItem && menuItem.inventoryProductId) {
        const invIndex = updatedProds.findIndex(p => p.id === menuItem.inventoryProductId);
        if (invIndex !== -1) {
          const prod = updatedProds[invIndex];
          const deductQty = Math.max(0, Number(orderItem.quantity || 0));
          if (deductQty <= 0) continue;
          const nextStock = Math.max(0, prod.currentStock - deductQty);
          const nextStatus: InventoryProduct['status'] =
            nextStock <= 0
              ? 'Out of Stock'
              : nextStock <= (Number((prod as any).minStockLevel ?? (prod as any).reorderLevel) || 0)
              ? 'Low Stock'
              : 'In Stock';

          updatedProds[invIndex] = {
            ...prod,
            currentStock: nextStock,
            status: nextStatus,
            lastUpdated: todayStr
          };
          stockDeductedCount++;

          newMovements.push({
            id: `MOV-POS-${orderObj.id}-${prod.id}-${stockDeductedCount}`,
            hotelId: selectedHotelId,
            productId: prod.id,
            productName: prod.name,
            type: 'OUT',
            quantity: deductQty,
            date: orderObj.date || todayStr,
            reference: `POS Order #${orderObj.orderNumber}`,
            notes: `POS consumption (${orderObj.orderType}${orderObj.roomNumber ? `, Room ${orderObj.roomNumber}` : ''}) — ${orderItem.itemName}`,
            performedBy: 'POS Terminal'
          } as unknown as InventoryStockMovement);
        }
      }
    }

    if (stockDeductedCount > 0) {
      onUpdateInventoryProducts(updatedProds);
      if (onUpdateInventoryMovements && newMovements.length > 0) {
        onUpdateInventoryMovements([...newMovements, ...inventoryStockMovements]);
      }
    }
  };

  // Post or update POS Room Charge on the active guest folio (idempotent by EC-POS-<order.id>)
  const syncPosOrderToGuestFolio = (
    orderObj: PosOrder,
    activeStay: GuestCheckIn
  ): { folioChargeId: string } => {
    const folioChargeId = `EC-POS-${orderObj.id}`;
    if (!onUpdateCheckins) return { folioChargeId };

    const itemsSummary = orderObj.items
      .map(i => `${i.itemName} x${i.quantity}`)
      .join(', ');
    const newCharge: ExtraCharge = {
      id: folioChargeId,
      category: 'Food',
      sourceType: 'pos_order',
      sourceId: orderObj.id,
      amount: Number(orderObj.grandTotal || 0),
      description: `POS Room Charge #${orderObj.orderNumber} (${itemsSummary})${orderObj.isWithoutGst ? ' [GST Exempt]' : ''}`,
      dateTime: orderObj.date
        ? `${String(orderObj.date).slice(0, 10)}T${/^\d{2}:\d{2}/.test(String(orderObj.time || '')) ? String(orderObj.time).slice(0, 5) : '12:00'}:00`
        : new Date().toISOString(),
      ...(orderObj.isWithoutGst ? { isWithoutGst: true, gstExempt: true, taxAmount: 0 } : { isWithoutGst: false, gstExempt: false, taxAmount: Number(orderObj.taxAmount || 0) })
    } as ExtraCharge;

    const existsInCheckins = checkins.some(c => c.id === activeStay.id);
    const updatedCheckins = existsInCheckins
      ? checkins.map(c => {
          if (c.id !== activeStay.id) return c;
          const existingCharges = Array.isArray(c.extraCharges) ? c.extraCharges : [];
          const prevCharge = existingCharges.find(
            ec =>
              ec.id === folioChargeId ||
              (ec.sourceType === 'pos_order' && ec.sourceId === orderObj.id)
          );
          const nextCharges = prevCharge
            ? existingCharges.map(ec =>
                ec.id === prevCharge.id ? newCharge : ec
              )
            : [...existingCharges, newCharge];
          const deltaAmount = newCharge.amount - (prevCharge ? Number(prevCharge.amount || 0) : 0);
          return {
            ...c,
            extraCharges: nextCharges,
            pendingAmount: Math.max(0, Number(c.pendingAmount || 0) + deltaAmount)
          };
        })
      : [
          ...checkins,
          {
            ...activeStay,
            extraCharges: [newCharge],
            pendingAmount: Math.max(0, Number(activeStay.pendingAmount || 0) + newCharge.amount)
          }
        ];

    onUpdateCheckins(updatedCheckins);
    return { folioChargeId };
  };

  // Remove POS Room Charge from linked guest folio if order is cancelled or voided
  const removePosOrderFromGuestFolio = (orderObj: PosOrder) => {
    if (!onUpdateCheckins || !checkins || checkins.length === 0) return;
    const folioChargeId = orderObj.folioChargeId || `EC-POS-${orderObj.id}`;
    let modified = false;
    const updatedCheckins = checkins.map(c => {
      const existingCharges = Array.isArray(c.extraCharges) ? c.extraCharges : [];
      const matchCharge = existingCharges.find(
        ec =>
          ec.id === folioChargeId ||
          (ec.sourceType === 'pos_order' && ec.sourceId === orderObj.id) ||
          ec.id === `EC-POS-${orderObj.id}`
      );
      if (!matchCharge) return c;
      modified = true;
      const nextCharges = existingCharges.filter(ec => ec !== matchCharge);
      const chargeAmt = Number(matchCharge.amount || 0);
      return {
        ...c,
        extraCharges: nextCharges,
        pendingAmount: Math.max(0, Number(c.pendingAmount || 0) - chargeAmt)
      };
    });
    if (modified) {
      onUpdateCheckins(updatedCheckins);
    }
  };

  // Click Menu Item Handlers
  const handleItemClick = (item: PosItem) => {
    if (!item.available) return;
    if (
      (item.variants && item.variants.length > 0) ||
      (item.addons && item.addons.length > 0) ||
      (item.modifiers && item.modifiers.length > 0)
    ) {
      setCustomizingItem(item);
    } else {
      // Direct Add to Cart
      const cartEntry: ExtendedCartItem = {
        cartId: `cart-${Date.now()}-${Math.random()}`,
        item,
        quantity: 1,
        unitPrice: item.price,
        totalPrice: item.price
      };
      setCart(prev => [...prev, cartEntry]);
    }
  };

  const handleCustomizedAddToCart = (configuredItem: {
    item: PosItem;
    quantity: number;
    selectedVariant?: string;
    selectedAddons?: string[];
    selectedModifiers?: string[];
    itemNotes?: string;
    finalUnitPrice: number;
  }) => {
    const cartEntry: ExtendedCartItem = {
      cartId: `cart-${Date.now()}-${Math.random()}`,
      item: configuredItem.item,
      quantity: configuredItem.quantity,
      selectedVariant: configuredItem.selectedVariant,
      selectedAddons: configuredItem.selectedAddons,
      selectedModifiers: configuredItem.selectedModifiers,
      itemNotes: configuredItem.itemNotes,
      unitPrice: configuredItem.finalUnitPrice,
      totalPrice: configuredItem.finalUnitPrice * configuredItem.quantity
    };
    setCart(prev => [...prev, cartEntry]);
  };

  const handleUpdateCartItemQuantity = (cartId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(c => {
          if (c.cartId === cartId) {
            const newQty = c.quantity + delta;
            if (newQty > 0) {
              return { ...c, quantity: newQty, totalPrice: c.unitPrice * newQty };
            }
            return null;
          }
          return c;
        })
        .filter(Boolean) as ExtendedCartItem[]
    );
  };

  const handleRemoveFromCart = (cartId: string) => {
    setCart(prev => prev.filter(c => c.cartId !== cartId));
  };

  // Editable Unit Price in Cart (Points 9 & 14 — e.g. change Dal from ₹100 to ₹200 directly)
  const handleUpdateCartItemPrice = (cartId: string, newUnitPrice: number) => {
    setCart(prev =>
      prev.map(c => {
        if (c.cartId === cartId) {
          const unitPrice = Math.max(0, r2(newUnitPrice));
          return {
            ...c,
            unitPrice,
            totalPrice: r2(unitPrice * c.quantity)
          };
        }
        return c;
      })
    );
  };

  // Direct Edit Menu Item Modal Handlers (Point 15)
  const handleOpenEditMenuItem = (item: PosItem) => {
    setEditingMenuItem(item);
    setEditItemName(item.name);
    setEditItemPrice(item.price);
    setEditItemCategory(item.category || '');
    setEditItemSubCategory(item.subCategory || '');
    setEditItemTaxRate(item.taxRate ?? foodGstRate);
    setEditItemAvailable(item.available !== false);
  };

  const handleSaveEditedMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMenuItem) return;
    const priceNum = Math.max(0, r2(editItemPrice));
    const taxNum = Math.max(0, r2(editItemTaxRate));
    const chosenCat = editItemCategory.trim() || editingMenuItem.category;
    const chosenSub = editItemSubCategory.trim() || undefined;

    // Register subcategory in categories list if not present
    if (chosenSub) {
      setCategories(
        categories.map(c => {
          if (c.name.toLowerCase() === chosenCat.toLowerCase()) {
            const subs = c.subcategories || [];
            if (!subs.some(s => s.toLowerCase() === chosenSub.toLowerCase())) {
              return { ...c, subcategories: [...subs, chosenSub] };
            }
          }
          return c;
        })
      );
    }

    const updated = effectiveItems.map(it =>
      it.id === editingMenuItem.id
        ? {
            ...it,
            name: editItemName.trim() || it.name,
            price: priceNum,
            category: chosenCat,
            subCategory: chosenSub,
            taxRate: taxNum,
            available: editItemAvailable,
          }
        : it
    );
    onUpdateItems(updated);
    if (onAddAuditLog) {
      onAddAuditLog(
        'POS Menu Item Updated',
        `Updated item "${editItemName}" (Code: ${editingMenuItem.code}) price from ₹${editingMenuItem.price} to ₹${priceNum}.`
      );
    }
    showNotice(`Menu item "${editItemName}" updated to ₹${priceNum}!`);
    setEditingMenuItem(null);
  };

  const handleSaveQuickCategoryOrSub = () => {
    if (quickCatMode === 'new_category') {
      const name = quickCatName.trim();
      if (!name) {
        showToast('Please enter a category name.', 'warning');
        return;
      }
      const subs = quickCatSubInput
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const existing = categories.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        const mergedSubs = Array.from(new Set([...(existing.subcategories || []), ...subs]));
        setCategories(
          categories.map(c => (c.id === existing.id ? { ...c, subcategories: mergedSubs } : c))
        );
      } else {
        const newCat: PosCategory = {
          id: `cat-${Date.now()}`,
          name,
          description: `${name} items`,
          subcategories: subs
        };
        setCategories([...categories, newCat]);
      }
      setSelectedCategory(name);
      setSelectedSubCategory('All');
      showToast(`Food category "${name}" saved!`, 'success');
      setShowQuickCatModal(false);
      setQuickCatName('');
      setQuickCatSubInput('');
    } else {
      const targetCat = categories.find(c => c.id === quickTargetCatId) || categories[0];
      const sub = quickCatSubInput.trim();
      if (!targetCat) {
        showToast('Please select or create a category first.', 'warning');
        return;
      }
      if (!sub) {
        showToast('Please enter sub-category name.', 'warning');
        return;
      }
      const existingSubs = targetCat.subcategories || [];
      if (!existingSubs.some(s => s.toLowerCase() === sub.toLowerCase())) {
        setCategories(
          categories.map(c =>
            c.id === targetCat.id ? { ...c, subcategories: [...existingSubs, sub] } : c
          )
        );
      }
      setSelectedCategory(targetCat.name);
      setSelectedSubCategory(sub);
      showToast(`Sub-category "${sub}" added under "${targetCat.name}"!`, 'success');
      setShowQuickCatModal(false);
      setQuickCatSubInput('');
    }
  };

  const handleClearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    setCouponCodeInput('');
    setManualDiscount(0);
    setActiveOrderId(null);
    setSelectedRoomNumber('');
    setGuestName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setOrderNotes('');
    setOrderDateInput(getTodayIst());
    const d = new Date();
    setOrderTimeInput(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
  };

  // Sync Room Guest Name & Mobile when Room selected
  const handleRoomSelect = (roomNum: string) => {
    setSelectedRoomNumber(roomNum);
    const guest = checkedInGuests.find(c => c.roomNumber === roomNum);
    if (guest) {
      setGuestName(guest.guestName);
      if (guest.mobile) setCustomerPhone(guest.mobile);
    }
  };

  // Coupon Application
  const handleApplyCoupon = () => {
    if (!couponCodeInput) return;
    const found = coupons.find(c => c.code.toUpperCase() === couponCodeInput.trim().toUpperCase() && c.active);
    if (!found) {
      showToast('Invalid or inactive coupon code!', 'error');
      return;
    }
    if (cartSubtotal < found.minOrderValue) {
      showToast(`Minimum order value for code ${found.code} is ₹${found.minOrderValue}`, 'warning');
      return;
    }
    setAppliedCoupon(found);
    showNotice(`Coupon ${found.code} applied successfully!`);
  };

  return {
    validateInventoryStockForOrderItems,
    deductInventoryStockForOrder,
    syncPosOrderToGuestFolio,
    removePosOrderFromGuestFolio,
    handleItemClick,
    handleCustomizedAddToCart,
    handleUpdateCartItemQuantity,
    handleRemoveFromCart,
    handleUpdateCartItemPrice,
    handleOpenEditMenuItem,
    handleSaveEditedMenuItem,
    handleSaveQuickCategoryOrSub,
    handleClearCart,
    handleRoomSelect,
    handleApplyCoupon,
  };
}
