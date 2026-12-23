import React, { useState } from 'react';
import { InventoryPurchase, InventoryStockMovement, InventoryPurchaseItem } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { applyLinenStockInOut, isLinenTracked, linenStockOf } from '@directstay/shared/laundry/linenStock';

export function useInventoryData(ctx: any): any {
  const {
    products,
    onUpdateProducts,
    categories,
    suppliers,
    purchases,
    onUpdatePurchases,
    stockMovements,
    onUpdateStockMovements,
    selectedHotelId,
    onAddAuditLog,
    showToast,
    calculateStatus,
    generateNextPurchaseNumber,
    matchesInvDateFilter,
    supSearch,
  } = ctx;
  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(supSearch.toLowerCase()) ||
    s.mobile.includes(supSearch) ||
    s.gst.toLowerCase().includes(supSearch.toLowerCase())
  );


  // -------------------------------------------------------------
  // PURCHASES STATE & HANDLERS (AUTOMATICALLY INCREASES STOCK)
  // -------------------------------------------------------------
  const [purSearch, setPurSearch] = useState('');
  const [showPurModal, setShowPurModal] = useState(false);
  const [viewingPurchase, setViewingPurchase] = useState<InventoryPurchase | null>(null);

  const [purSupplierId, setPurSupplierId] = useState('');
  const [purDate, setPurDate] = useState(getTodayIst());
  const [purNotes, setPurNotes] = useState('');
  const [purItems, setPurItems] = useState<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }[]>([{ productId: products[0]?.id || '', quantity: 1, unitPrice: products[0]?.purchasePrice || 0 }]);

  const handleOpenAddPurchase = () => {
    setPurSupplierId(suppliers[0]?.id || '');
    setPurDate(getTodayIst());
    setPurNotes('');
    setPurItems([{ 
      productId: products[0]?.id || '', 
      quantity: 1, 
      unitPrice: products[0]?.purchasePrice || 0 
    }]);
    setShowPurModal(true);
  };

  const handleAddPurItemRow = () => {
    setPurItems([
      ...purItems,
      { productId: products[0]?.id || '', quantity: 1, unitPrice: products[0]?.purchasePrice || 0 }
    ]);
  };

  const handleRemovePurItemRow = (index: number) => {
    if (purItems.length === 1) return;
    setPurItems(purItems.filter((_, i) => i !== index));
  };

  const handlePurItemProductChange = (index: number, pId: string) => {
    const selProd = products.find(p => p.id === pId);
    const updated = [...purItems];
    updated[index] = {
      productId: pId,
      quantity: updated[index].quantity || 1,
      unitPrice: selProd ? selProd.purchasePrice : 0
    };
    setPurItems(updated);
  };

  const handlePurItemQtyChange = (index: number, qty: number) => {
    const updated = [...purItems];
    updated[index].quantity = qty < 1 ? 1 : qty;
    setPurItems(updated);
  };

  const handlePurItemPriceChange = (index: number, price: number) => {
    const updated = [...purItems];
    updated[index].unitPrice = price < 0 ? 0 : price;
    setPurItems(updated);
  };

  const calculatePurGrandTotal = () => {
    return purItems.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purSupplierId) {
      showToast('Please select a supplier', 'warning');
      return;
    }
    if (purItems.length === 0) {
      showToast('Please add at least one product item to the purchase order', 'warning');
      return;
    }

    const supplierObj = suppliers.find(s => s.id === purSupplierId);
    const supplierName = supplierObj ? supplierObj.name : 'Unknown Supplier';
    const purchaseNum = generateNextPurchaseNumber();

    // Map Purchase Items
    const mappedItems: InventoryPurchaseItem[] = purItems.map(item => {
      const prod = products.find(p => p.id === item.productId);
      return {
        productId: item.productId,
        productName: prod ? prod.name : 'Product',
        productCode: prod ? prod.code : 'PRD',
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.quantity) * Number(item.unitPrice)
      };
    });

    const grandTotal = mappedItems.reduce((sum, i) => sum + i.totalPrice, 0);

    const newPurchase: InventoryPurchase = {
      id: `pur-${Date.now()}`,
      purchaseNumber: purchaseNum,
      supplierId: purSupplierId,
      supplierName,
      date: purDate,
      items: mappedItems,
      grandTotal,
      notes: purNotes.trim(),
      status: 'Completed',
      hotelId: selectedHotelId
    };

    // CRITICAL REQUIREMENT: Purchases automatically increase stock!
    const updatedProducts = [...products];
    const newMovements: InventoryStockMovement[] = [];

    mappedItems.forEach(item => {
      const existingProdIndex = updatedProducts.findIndex(p => p.id === item.productId);
      if (existingProdIndex !== -1) {
        const currentP = updatedProducts[existingProdIndex];
        const newStock = currentP.currentStock + item.quantity;
        const newStatus = calculateStatus(newStock, currentP.minimumStock);
        // Linen items: new pieces go to Clean Stock (the server does the same when it saves).
        const linenNext = isLinenTracked(currentP) ? applyLinenStockInOut(currentP, 'IN', item.quantity) : null;

        updatedProducts[existingProdIndex] = {
          ...(linenNext || { ...currentP, currentStock: newStock, status: newStatus }),
          purchasePrice: item.unitPrice > 0 ? item.unitPrice : currentP.purchasePrice,
          lastUpdated: purDate
        };

        // Create Stock Movement IN
        newMovements.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          type: 'IN',
          productId: item.productId,
          productName: item.productName,
          productCode: item.productCode,
          quantity: item.quantity,
          date: purDate,
          reason: 'Purchase Order',
          refNumber: purchaseNum,
          supplierId: purSupplierId,
          notes: `Automatic stock increase via purchase order ${purchaseNum}`,
          hotelId: selectedHotelId
        });
      }
    });

    onUpdateProducts(updatedProducts);
    onUpdatePurchases([newPurchase, ...purchases]);
    onUpdateStockMovements([...newMovements, ...stockMovements]);
    onAddAuditLog?.(
      'Inventory Purchase Created',
      `Created purchase order ${purchaseNum} from "${supplierName}" for ₹${grandTotal.toLocaleString()} (${mappedItems.length} item(s)).`
    );

    setShowPurModal(false);
    showToast(`✓ Purchase order ${purchaseNum} created! Stock increased for ${mappedItems.length} products automatically.`, 'success');
  };

  const filteredPurchases = purchases.filter(p => {
    const matchText =
      p.purchaseNumber.toLowerCase().includes(purSearch.toLowerCase()) ||
      p.supplierName.toLowerCase().includes(purSearch.toLowerCase()) ||
      (p.notes && p.notes.toLowerCase().includes(purSearch.toLowerCase()));
    if (!matchText) return false;
    return matchesInvDateFilter(p.date);
  });


  // -------------------------------------------------------------
  // STOCK IN STATE & HANDLERS
  // -------------------------------------------------------------
  const [showStockInModal, setShowStockInModal] = useState(false);
  const [inProdId, setInProdId] = useState(products[0]?.id || '');
  const [inQty, setInQty] = useState<number>(1);
  const [inDate, setInDate] = useState(getTodayIst());
  const [inReason, setInReason] = useState('Manual Stock In');
  const [inNotes, setInNotes] = useState('');

  const handleOpenStockIn = () => {
    setInProdId(products[0]?.id || '');
    setInQty(1);
    setInDate(getTodayIst());
    setInReason('Manual Stock In');
    setInNotes('');
    setShowStockInModal(true);
  };

  const handleSaveStockIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inProdId) {
      showToast('Please select a product', 'warning');
      return;
    }
    if (inQty <= 0) {
      showToast('Quantity must be greater than 0', 'warning');
      return;
    }

    const prod = products.find(p => p.id === inProdId);
    if (!prod) return;

    const newStock = prod.currentStock + Number(inQty);
    const newStatus = calculateStatus(newStock, prod.minimumStock);
    const linenNext = isLinenTracked(prod) ? applyLinenStockInOut(prod, 'IN', Number(inQty)) : null;

    const updatedProducts = products.map(p => p.id === inProdId ? {
      ...(linenNext || { ...p, currentStock: newStock, status: newStatus }),
      lastUpdated: inDate
    } : p);

    const newMov: InventoryStockMovement = {
      id: `mov-${Date.now()}`,
      type: 'IN',
      productId: prod.id,
      productName: prod.name,
      productCode: prod.code,
      quantity: Number(inQty),
      date: inDate,
      reason: inReason,
      notes: inNotes.trim() || 'Manual stock in entry',
      hotelId: selectedHotelId
    };

    onUpdateProducts(updatedProducts);
    onUpdateStockMovements([newMov, ...stockMovements]);
    onAddAuditLog?.(
      'Inventory Stock In',
      `Stock In (+${inQty} ${prod.unit}) for "${prod.name}" (${prod.code}) — Reason: ${inReason}. New Stock: ${newStock} ${prod.unit}.`
    );
    setShowStockInModal(false);
    showToast(`✓ Stock In recorded! Added ${inQty} ${prod.unit} of "${prod.name}".`, 'success');
  };

  const allStockInCount = stockMovements.filter(m => m.type === 'IN').length;
  const stockInMovements = stockMovements.filter(m => m.type === 'IN' && matchesInvDateFilter(m.date));


  // -------------------------------------------------------------
  // STOCK OUT STATE & HANDLERS
  // -------------------------------------------------------------
  const [showStockOutModal, setShowStockOutModal] = useState(false);
  const [outProdId, setOutProdId] = useState(products[0]?.id || '');
  const [outQty, setOutQty] = useState<number>(1);
  const [outDate, setOutDate] = useState(getTodayIst());
  const [outReason, setOutReason] = useState('Housekeeping Usage');
  const [outNotes, setOutNotes] = useState('');

  const handleOpenStockOut = () => {
    setOutProdId(products[0]?.id || '');
    setOutQty(1);
    setOutDate(getTodayIst());
    setOutReason('Housekeeping Usage');
    setOutNotes('');
    setShowStockOutModal(true);
  };

  const handleSaveStockOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outProdId) {
      showToast('Please select a product', 'warning');
      return;
    }
    if (outQty <= 0) {
      showToast('Quantity must be greater than 0', 'warning');
      return;
    }

    const prod = products.find(p => p.id === outProdId);
    if (!prod) return;

    // Linen items: only clean pieces can be issued; pieces in rooms or at the laundry are not available.
    const linenClean = isLinenTracked(prod) ? linenStockOf(prod).clean : null;
    if (linenClean !== null && outQty > linenClean) {
      showToast(`Cannot issue ${outQty} ${prod.unit}. Only ${linenClean} ${prod.unit} of "${prod.name}" are in Clean Stock (the rest are in rooms, dirty or at the laundry).`, 'error');
      return;
    }
    if (outQty > prod.currentStock) {
      showToast(`Cannot issue ${outQty} ${prod.unit}. Only ${prod.currentStock} ${prod.unit} available in current stock!`, 'error');
      return;
    }

    const newStock = prod.currentStock - Number(outQty);
    const newStatus = calculateStatus(newStock, prod.minimumStock);
    const linenNext = linenClean !== null ? applyLinenStockInOut(prod, 'OUT', Number(outQty)) : null;

    const updatedProducts = products.map(p => p.id === outProdId ? {
      ...(linenNext || { ...p, currentStock: newStock, status: newStatus }),
      lastUpdated: outDate
    } : p);

    const newMov: InventoryStockMovement = {
      id: `mov-${Date.now()}`,
      type: 'OUT',
      productId: prod.id,
      productName: prod.name,
      productCode: prod.code,
      quantity: Number(outQty),
      date: outDate,
      reason: outReason,
      notes: outNotes.trim() || 'Manual stock out entry',
      hotelId: selectedHotelId
    };

    onUpdateProducts(updatedProducts);
    onUpdateStockMovements([newMov, ...stockMovements]);
    onAddAuditLog?.(
      'Inventory Stock Out',
      `Stock Out (-${outQty} ${prod.unit}) for "${prod.name}" (${prod.code}) — Reason: ${outReason}. Remaining Stock: ${newStock} ${prod.unit}.`
    );
    setShowStockOutModal(false);
    showToast(`✓ Stock Out recorded! Issued ${outQty} ${prod.unit} of "${prod.name}".`);
  };

  const allStockOutCount = stockMovements.filter(m => m.type === 'OUT').length;
  const stockOutMovements = stockMovements.filter(m => m.type === 'OUT' && matchesInvDateFilter(m.date));


  // -------------------------------------------------------------
  // REPORTS COMPUTATIONS
  // -------------------------------------------------------------
  const totalStockValue = products.reduce((sum, p) => sum + (p.currentStock * p.purchasePrice), 0);
  const totalProductsCount = products.length;
  const lowStockCount = products.filter(p => p.status === 'Low Stock').length;
  const outOfStockCount = products.filter(p => p.status === 'Out of Stock').length;
  const inStockCount = products.filter(p => p.status === 'In Stock').length;

  const categoryValuation = categories.map(cat => {
    const catProds = products.filter(p => p.category === cat.name);
    const count = catProds.length;
    const value = catProds.reduce((sum, p) => sum + (p.currentStock * p.purchasePrice), 0);
    return { name: cat.name, count, value };
  });

  return {
    filteredSuppliers,
    purSearch,
    setPurSearch,
    showPurModal,
    setShowPurModal,
    viewingPurchase,
    setViewingPurchase,
    purSupplierId,
    setPurSupplierId,
    purDate,
    setPurDate,
    purNotes,
    setPurNotes,
    purItems,
    setPurItems,
    handleOpenAddPurchase,
    handleAddPurItemRow,
    handleRemovePurItemRow,
    handlePurItemProductChange,
    handlePurItemQtyChange,
    handlePurItemPriceChange,
    calculatePurGrandTotal,
    handleSavePurchase,
    filteredPurchases,
    showStockInModal,
    setShowStockInModal,
    inProdId,
    setInProdId,
    inQty,
    setInQty,
    inDate,
    setInDate,
    inReason,
    setInReason,
    inNotes,
    setInNotes,
    handleOpenStockIn,
    handleSaveStockIn,
    allStockInCount,
    stockInMovements,
    showStockOutModal,
    setShowStockOutModal,
    outProdId,
    setOutProdId,
    outQty,
    setOutQty,
    outDate,
    setOutDate,
    outReason,
    setOutReason,
    outNotes,
    setOutNotes,
    handleOpenStockOut,
    handleSaveStockOut,
    allStockOutCount,
    stockOutMovements,
    totalStockValue,
    totalProductsCount,
    lowStockCount,
    outOfStockCount,
    inStockCount,
    categoryValuation,
  };
}
