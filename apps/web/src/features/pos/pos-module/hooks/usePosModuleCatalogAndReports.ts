/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useMemo } from 'react';
import { PosMenuItem } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { parseMenuPairText } from '@directstay/shared/billing/posBilling';
import type { RestaurantTableConfig } from '../types';

export function usePosModuleCatalogAndReports(ctx: any): any {
  const {
    menuItems,
    orders,
    hotelId,
    loggedInUser,
    posAdvanceBookings,
    posCategories,
    onAddAuditLog,
    onUpdatePosOrder,
    onAddMenuItem,
    onUpdateMenuItem,
    onUpdateAllMenuItems,
    posCapabilities,
    selectedCategory,
    selectedSubCategory,
    mealWindowFilter,
    vegFilter,
    search,
    tableNumber,
    setTableNumber,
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
    catalogCatFilter,
    bulkPctInput,
    setBulkPctInput,
    newItemRecipeIngredients,
    setNewItemRecipeIngredients,
    setRecipeSelectItemId,
    setRecipeQtyInput,
    broadcastPosEvent,
    configuredFnbGst,
    canApprove,
    openChecks,
    todayIst,
  } = ctx;

  const parsePairText = parseMenuPairText;

  const resetCatalogForm = () => {
    setEditingMenuItemId(null);
    setNewItemName('');
    setNewItemCode('');
    setNewItemCategory(mergedCategoryList[0] || '');
    setNewItemSubCategory('');
    setNewItemPrice(180);
    setNewItemCostPrice('');
    setNewItemTaxRate(configuredFnbGst || 5);
    setNewItemVeg(true);
    setNewItemStation('Main Kitchen');
    setNewItemPrepTime(15);
    setNewItemImage('');
    setNewItemDesc('');
    setNewItemVariantsText('');
    setNewItemAddonsText('');
    setNewItemMeals(['All Day']);
    setNewItemStockTrack(false);
    setNewItemStockQty('');
    setNewItemAvailable(true);
    setNewItemActive(true);
    setNewItemRecipeIngredients([]);
    setRecipeSelectItemId('');
    setRecipeQtyInput('');
  };

  const handleSaveMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) {
      showToast('Please enter a Dish / Product Name.', 'warning');
      return;
    }
    const priceNum = Math.max(0, Number(newItemPrice) || 0);
    if (priceNum <= 0) {
      showToast('Selling price must be greater than ₹0.', 'warning');
      return;
    }
    const variantsParsed = newItemVariantsText.trim() ? parsePairText(newItemVariantsText) : undefined;
    const addonsParsed = newItemAddonsText.trim() ? parsePairText(newItemAddonsText) : undefined;
    const itemRecord: PosMenuItem = {
      id: editingMenuItemId || `pos-item-${Date.now()}`,
      code: newItemCode.trim() || `FNB-${Math.floor(100 + Math.random() * 900)}`,
      name: newItemName.trim(),
      category: newItemCategory || 'North Indian',
      subCategory: newItemSubCategory.trim() || undefined,
      price: priceNum,
      costPrice: newItemCostPrice === '' ? undefined : Math.max(0, Number(newItemCostPrice) || 0),
      taxRate: Math.max(0, Number(newItemTaxRate) || 0),
      isVeg: newItemVeg,
      available: newItemAvailable,
      isActive: newItemActive,
      kitchenStation: (newItemStation as PosMenuItem['kitchenStation']) || 'Main Kitchen',
      prepTime: newItemPrepTime === '' ? undefined : Math.max(1, Number(newItemPrepTime) || 15),
      image: newItemImage.trim() || undefined,
      description: newItemDesc.trim() || undefined,
      variants: variantsParsed,
      addons: addonsParsed,
      mealWindows: newItemMeals.length > 0 ? newItemMeals : ['All Day'],
      stockTracking: newItemStockTrack,
      currentStock: newItemStockTrack ? Math.max(0, Number(newItemStockQty) || 0) : undefined,
      recipeIngredients: newItemRecipeIngredients.length > 0 ? newItemRecipeIngredients : undefined,
    };
    if (editingMenuItemId && onUpdateMenuItem) {
      onUpdateMenuItem(itemRecord);
      if (onAddAuditLog) {
        onAddAuditLog('POS Product Updated', `Updated menu product "${itemRecord.name}" (${itemRecord.code}) at ₹${itemRecord.price}.`);
      }
      showToast(`Updated product "${itemRecord.name}" (historical orders unchanged).`, 'success');
    } else if (onAddMenuItem) {
      onAddMenuItem(itemRecord);
      if (onAddAuditLog) {
        onAddAuditLog('POS Product Added', `Added menu product "${itemRecord.name}" (${itemRecord.code}) at ₹${itemRecord.price}.`);
      }
      showToast(`Added "${itemRecord.name}" to POS menu catalog.`, 'success');
    }
    broadcastPosEvent('MENU_UPDATED', { itemId: itemRecord.id });
    resetCatalogForm();
  };

  const handleStartEditMenuItem = (item: PosMenuItem) => {
    setEditingMenuItemId(item.id);
    setNewItemName(item.name);
    setNewItemCode(item.code || '');
    setNewItemCategory(item.category);
    setNewItemSubCategory(item.subCategory || '');
    setNewItemPrice(item.price);
    setNewItemCostPrice(item.costPrice ?? '');
    setNewItemTaxRate(item.taxRate ?? configuredFnbGst);
    setNewItemVeg(item.isVeg);
    setNewItemStation(item.kitchenStation || 'Main Kitchen');
    setNewItemPrepTime(item.prepTime ?? 15);
    setNewItemImage(item.image || '');
    setNewItemDesc(item.description || '');
    setNewItemVariantsText(item.variants?.map((v) => `${v.name}:${v.price}`).join(', ') || '');
    setNewItemAddonsText(item.addons?.map((a) => `${a.name}:${a.price}`).join(', ') || '');
    setNewItemMeals(item.mealWindows && item.mealWindows.length > 0 ? item.mealWindows : ['All Day']);
    setNewItemStockTrack(Boolean(item.stockTracking));
    setNewItemStockQty(item.currentStock ?? '');
    setNewItemAvailable(item.available !== false);
    setNewItemActive(item.isActive !== false);
    setNewItemRecipeIngredients(item.recipeIngredients ? [...item.recipeIngredients] : []);
    setRecipeSelectItemId('');
    setRecipeQtyInput('');
  };

  const handleBulkPriceUpdate = () => {
    if (!canApprove) {
      showToast('Manager / Admin permission is required for bulk price updates.', 'error');
      return;
    }
    const pct = Number(bulkPctInput);
    if (!pct || isNaN(pct)) {
      showToast('Enter a non-zero percentage (e.g. 10 for +10% or -5 for -5%).', 'warning');
      return;
    }
    if (!onUpdateAllMenuItems && !onUpdateMenuItem) return;
    const targets = menuItems.filter((m) => catalogCatFilter === 'ALL' || m.category === catalogCatFilter);
    const updatedMap = new Map<string, PosMenuItem>();
    targets.forEach((m) => {
      const nextPrice = Math.max(1, Math.round(m.price * (1 + pct / 100)));
      const nextVars = m.variants?.map((v) => ({
        ...v,
        price: v.price > 0 ? Math.max(1, Math.round(v.price * (1 + pct / 100))) : 0,
      }));
      updatedMap.set(m.id, { ...m, price: nextPrice, variants: nextVars });
    });
    if (onUpdateAllMenuItems) {
      onUpdateAllMenuItems(menuItems.map((m) => updatedMap.get(m.id) || m));
    } else if (onUpdateMenuItem) {
      updatedMap.forEach((updated) => onUpdateMenuItem(updated));
    }
    if (onAddAuditLog) {
      onAddAuditLog(
        'POS Bulk Price Update',
        `Adjusted ${targets.length} item(s) in "${catalogCatFilter}" by ${pct > 0 ? `+${pct}%` : `${pct}%`} by ${loggedInUser}.`
      );
    }
    showToast(`Updated prices for ${targets.length} product(s) by ${pct > 0 ? `+${pct}%` : `${pct}%`}.`, 'success');
    setBulkPctInput('');
  };

  const handleStartEditTable = (tbl: RestaurantTableConfig) => {
    setEditingTableOriginalNo(tbl.tableNumber);
    setNewTableNo(tbl.tableNumber);
    setNewTableCap(tbl.capacity);
    setNewTableFloor(tbl.floor || 'Main Hall');
  };

  const handleCancelEditTable = () => {
    setEditingTableOriginalNo(null);
    setNewTableNo('');
    setNewTableCap(4);
    setNewTableFloor('Main Hall');
  };

  const handleAddTable = () => {
    const code = newTableNo.trim().toUpperCase();
    if (!code) {
      showToast('Enter a Table Number (e.g. T-09).', 'warning');
      return;
    }
    if (editingTableOriginalNo) {
      const conflict = tableConfigs.some(
        (t) =>
          t.tableNumber.toUpperCase() === code &&
          t.tableNumber.toUpperCase() !== editingTableOriginalNo.toUpperCase()
      );
      if (conflict) {
        showToast(`Table ${code} already exists.`, 'warning');
        return;
      }
      saveTableConfigs(
        tableConfigs.map((t) =>
          t.tableNumber === editingTableOriginalNo
            ? {
                ...t,
                tableNumber: code,
                floor: newTableFloor.trim() || 'Main Hall',
                capacity: Math.max(1, Number(newTableCap) || 4),
                status: newTableStatus,
              }
            : t
        )
      );
      if (code !== editingTableOriginalNo && onUpdatePosOrder) {
        orders
          .filter((o) => o.tableNumber === editingTableOriginalNo && o.isOpenCheck)
          .forEach((o) => onUpdatePosOrder({ ...o, tableNumber: code }));
      }
      if (tableNumber === editingTableOriginalNo) {
        setTableNumber(code);
      }
      onAddAuditLog?.('POS Table Updated', `Updated Restaurant Table ${code} (${newTableCap} Seats • ${newTableFloor || 'Main Hall'} • ${newTableStatus}).`);
      showToast(`Updated Table ${code} (${newTableCap} Seats • ${newTableFloor || 'Main Hall'}).`, 'success');
      handleCancelEditTable();
      return;
    }
    if (tableConfigs.some((t) => t.tableNumber.toUpperCase() === code)) {
      showToast(`Table ${code} already exists.`, 'warning');
      return;
    }
    saveTableConfigs([
      ...tableConfigs,
      {
        id: `TBL-${hotelId}-${Date.now()}`,
        tableNumber: code,
        floor: newTableFloor.trim() || 'Main Hall',
        capacity: Math.max(1, Number(newTableCap) || 4),
        status: newTableStatus,
        isActive: true,
      },
    ]);
    setNewTableNo('');
    onAddAuditLog?.('POS Table Created', `Added Restaurant Table ${code} (${newTableCap} Seats • ${newTableFloor || 'Main Hall'}).`);
    showToast(`Added Table ${code} to Restaurant floor (saved to DB).`, 'success');
  };

  const handleRemoveTable = (tblNo: string) => {
    const hasOpen = openChecks.some((g) => g.table === tblNo);
    if (hasOpen) {
      showToast(`Cannot delete Table ${tblNo} while it has an active running check.`, 'error');
      return;
    }
    const hasReservation = posAdvanceBookings.some(
      (b) =>
        String(b.tableNumber || '').toUpperCase() === tblNo.toUpperCase() &&
        b.status !== 'Cancelled' &&
        b.status !== 'Completed' &&
        b.status !== 'No-Show'
    );
    if (hasReservation) {
      showToast(`Cannot delete Table ${tblNo}: it has an active advance food reservation.`, 'error');
      return;
    }
    saveTableConfigs(tableConfigs.filter((t) => t.tableNumber !== tblNo));
    onAddAuditLog?.('POS Table Deleted', `Deleted Restaurant Table ${tblNo}.`);
    showToast(`Removed Table ${tblNo}.`, 'info');
  };

  // Section 15: Comprehensive POS Reports & Analytics
  const reportData = useMemo(() => {
    const activeOrders = orders.filter((o) => !o.isHeld && o.kotStatus !== 'Cancelled');
    const voidedOrders = orders.filter((o) => o.kotStatus === 'Cancelled');
    const todayOrders = activeOrders.filter((o) => String(o.dateTime || '').startsWith(todayIst));

    const totalSales = r2(activeOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0));
    const todaySales = r2(todayOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0));
    const totalTax = r2(activeOrders.reduce((s, o) => s + (Number(o.taxAmount) || 0), 0));
    const totalDiscount = r2(activeOrders.reduce((s, o) => s + (Number(o.discount) || 0), 0));
    const totalRefunded = r2(voidedOrders.reduce((s, o) => s + (Number(o.refundAmount) || 0), 0));

    const dineInSales = r2(activeOrders.filter((o) => o.orderType === 'Dine In').reduce((s, o) => s + o.grandTotal, 0));
    const takeawaySales = r2(activeOrders.filter((o) => o.orderType === 'Takeaway').reduce((s, o) => s + o.grandTotal, 0));
    const roomServiceSales = r2(activeOrders.filter((o) => o.orderType === 'Room Service').reduce((s, o) => s + o.grandTotal, 0));

    const byProduct: Record<string, { name: string; category: string; qty: number; revenue: number }> = {};
    const byCategory: Record<string, { qty: number; revenue: number }> = {};
    activeOrders.forEach((o) => {
      o.items.forEach((it) => {
        const menuObj = menuItems.find((m) => m.id === it.itemId);
        const cat = menuObj?.category || 'General F&B';
        if (!byProduct[it.name]) byProduct[it.name] = { name: it.name, category: cat, qty: 0, revenue: 0 };
        byProduct[it.name].qty += it.qty;
        byProduct[it.name].revenue = r2(byProduct[it.name].revenue + it.total);
        if (!byCategory[cat]) byCategory[cat] = { qty: 0, revenue: 0 };
        byCategory[cat].qty += it.qty;
        byCategory[cat].revenue = r2(byCategory[cat].revenue + it.total);
      });
    });

    const byMethod: Record<string, number> = {
      Cash: 0,
      UPI: 0,
      Card: 0,
      'Bank Transfer': 0,
      'Virtual QR': 0,
      'Room Folio': 0,
      'Advance Deposit': 0,
    };
    activeOrders.forEach((o) => {
      if (o.paymentStatus === 'Unpaid (Room Folio)' || o.paymentMethod === 'Room Charge') {
        byMethod['Room Folio'] = r2((byMethod['Room Folio'] || 0) + o.grandTotal);
      } else if (o.payments && o.payments.length > 0) {
        o.payments.forEach((p) => {
          byMethod[p.method] = r2((byMethod[p.method] || 0) + (Number(p.amount) || 0));
        });
      } else if (o.paymentStatus === 'Paid') {
        const m = o.paymentMethod || 'Cash';
        byMethod[m] = r2((byMethod[m] || 0) + o.grandTotal);
      }
    });

    const unpaidOrders = activeOrders.filter(
      (o) => o.paymentStatus !== 'Paid' && o.paymentStatus !== 'Unpaid (Room Folio)' && (o.balanceDue ?? o.grandTotal) > 0.5
    );
    const overrideRows = activeOrders.flatMap((o) =>
      (o.priceOverrides || []).map((po) => ({
        orderNo: o.orderNumber,
        itemName: po.name,
        originalPrice: po.originalPrice,
        newPrice: po.newPrice,
        reason: po.reason,
        approvedBy: po.by,
      }))
    );

    return {
      activeOrders,
      voidedOrders,
      todayOrders,
      totalSales,
      todaySales,
      totalTax,
      totalDiscount,
      totalRefunded,
      dineInSales,
      takeawaySales,
      roomServiceSales,
      byProduct,
      byCategory,
      byMethod,
      unpaidOrders,
      overrideRows,
      pendingKotCount: activeOrders.filter((o) => o.kotStatus === 'KOT Sent' || o.kotStatus === 'Kitchen Accepted' || o.kotStatus === 'Preparing').length,
      readyKotCount: activeOrders.filter((o) => o.kotStatus === 'Ready').length,
      servedKotCount: activeOrders.filter((o) => o.kotStatus === 'Served').length,
    };
  }, [orders, menuItems, todayIst]);

  // Identify legacy auto-generated placeholder dishes created by old quick-category code (never real final products)
  const isAutoGeneratedPlaceholderItem = (item: PosMenuItem): boolean => {
    const idStr = String(item?.id || '');
    if (idStr.startsWith('ITEM-CAT-') || idStr.startsWith('MENU-CAT-')) return true;
    const descLower = String(item?.description || '').toLowerCase();
    if (descLower.includes('auto-created') || descLower.includes('placeholder')) return true;
    const subLower = String(item?.subCategory || '').trim().toLowerCase();
    const nameLower = String(item?.name || '').trim().toLowerCase();
    if (subLower && (nameLower === `${subLower} dish` || nameLower === `${subLower} special`)) {
      return true;
    }
    return false;
  };

  // Real final products only (excludes legacy auto-created category placeholders)
  const finalMenuItems = useMemo(
    () => menuItems.filter((item) => !isAutoGeneratedPlaceholderItem(item)),
    [menuItems]
  );

  // Unified DB + Menu Categories (case-insensitive deduplication, preserves categories even from legacy records)
  const mergedCategoryList = useMemo(() => {
    const seen = new Map<string, string>();
    const pushCat = (raw?: string) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    };
    (Array.isArray(posCategories) ? posCategories : [])
      .filter((c) => c && c.isActive !== false)
      .forEach((c) => pushCat(c.name));
    menuItems
      .filter((m) => m.isActive !== false)
      .forEach((m) => pushCat(m.category));
    return Array.from(seen.values());
  }, [posCategories, menuItems]);

  const getSubCategoriesForCategory = (catName: string): string[] => {
    const seen = new Map<string, string>();
    const pushSub = (raw?: string) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    };
    const catLower = String(catName || '').trim().toLowerCase();
    if (!catLower) return [];
    (Array.isArray(posCategories) ? posCategories : []).forEach((pc) => {
      if (!pc || pc.isActive === false) return;
      if (String(pc.name || '').trim().toLowerCase() === catLower) {
        (Array.isArray(pc.subcategories) ? pc.subcategories : []).forEach((sub) => pushSub(sub));
      }
    });
    menuItems.forEach((m) => {
      if (m.isActive === false || !m.subCategory) return;
      if (String(m.category || '').trim().toLowerCase() === catLower) {
        pushSub(m.subCategory);
      }
    });
    return Array.from(seen.values());
  };

  const formSubCategories = useMemo(
    () => getSubCategoriesForCategory(newItemCategory),
    [newItemCategory, posCategories, menuItems]
  );

  // Keep Add Product form's Category aligned with real configured categories (never stuck on hardcoded 'North Indian')
  useEffect(() => {
    if (editingMenuItemId) return;
    if (mergedCategoryList.length > 0) {
      const hasMatch = mergedCategoryList.some(
        (c) => c.toLowerCase() === String(newItemCategory || '').trim().toLowerCase()
      );
      if (!hasMatch) {
        setNewItemCategory(mergedCategoryList[0]);
        setNewItemSubCategory('');
      }
    }
  }, [mergedCategoryList, editingMenuItemId, newItemCategory]);

  const availableSubCategories = useMemo(() => {
    const seen = new Map<string, string>();
    const pushSub = (raw?: string) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    };
    const selCatLower = String(selectedCategory || '').trim().toLowerCase();

    // 1. Subcategories persisted in DB `pos_categories`
    (Array.isArray(posCategories) ? posCategories : []).forEach((pc) => {
      if (!pc || pc.isActive === false) return;
      const pcLower = String(pc.name || '').trim().toLowerCase();
      if (selectedCategory === 'ALL' || pcLower === selCatLower) {
        (Array.isArray(pc.subcategories) ? pc.subcategories : []).forEach((sub) => pushSub(sub));
      }
    });

    // 2. Subcategories present on active menu items
    menuItems.forEach((m) => {
      if (m.isActive === false || !m.subCategory) return;
      const mCatLower = String(m.category || '').trim().toLowerCase();
      if (selectedCategory === 'ALL' || mCatLower === selCatLower) {
        pushSub(m.subCategory);
      }
    });

    return Array.from(seen.values());
  }, [selectedCategory, posCategories, menuItems]);

  const filteredMenu = finalMenuItems.filter((m) => {
    if (m.isActive === false) return false;
    const matchCat =
      selectedCategory === 'ALL' ||
      String(m.category || '').trim().toLowerCase() === String(selectedCategory || '').trim().toLowerCase();
    const matchSubCat =
      selectedSubCategory === 'ALL' ||
      !selectedSubCategory ||
      (m.subCategory && m.subCategory.trim().toLowerCase() === selectedSubCategory.trim().toLowerCase());
    const matchVeg = vegFilter === 'All' || (vegFilter === 'Veg' ? m.isVeg : !m.isVeg);
    const matchMeal =
      mealWindowFilter === 'All' ||
      !m.mealWindows ||
      m.mealWindows.length === 0 ||
      m.mealWindows.includes('All Day') ||
      m.mealWindows.includes(mealWindowFilter);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      String(m.code || '').toLowerCase().includes(q) ||
      String(m.category || '').toLowerCase().includes(q) ||
      String(m.subCategory || '').toLowerCase().includes(q);
    return matchCat && matchSubCat && matchVeg && matchMeal && matchSearch;
  });

  const visibleSubTabs = useMemo(
    () =>
      [
        { id: 'terminal', label: 'POS Billing Terminal', show: true },
        {
          id: 'advance_booking',
          label: 'Advance Food Booking',
          show: true,
        },
        {
          id: 'kds',
          label: 'Kitchen Display (KDS / KOT)',
          show: posCapabilities.kdsEnabled,
        },
        { id: 'orders_current', label: 'Current Orders', show: true },
        { id: 'orders_history', label: 'Order History', show: true },
        {
          id: 'tables',
          label: 'Restaurant Tables',
          show: posCapabilities.tablesEnabled,
        },
        { id: 'catalog', label: 'Menu & Categories', show: true },
        { id: 'qr_menu', label: 'Digital Menu QR', show: true },
        { id: 'daily_sales', label: 'Daily Sales Report', show: true },
        { id: 'monthly_sales', label: 'Monthly Sales & GST', show: true },
        { id: 'reports', label: 'F&B Sales Summary', show: true },
        { id: 'settings', label: 'POS Settings', show: true },
      ].filter((t) => t.show),
    [posCapabilities]
  );


  return {
    parsePairText,
    resetCatalogForm,
    handleSaveMenuItem,
    handleStartEditMenuItem,
    handleBulkPriceUpdate,
    handleStartEditTable,
    handleCancelEditTable,
    handleAddTable,
    handleRemoveTable,
    reportData,
    isAutoGeneratedPlaceholderItem,
    finalMenuItems,
    mergedCategoryList,
    getSubCategoriesForCategory,
    formSubCategories,
    availableSubCategories,
    filteredMenu,
    visibleSubTabs,
  };
}
