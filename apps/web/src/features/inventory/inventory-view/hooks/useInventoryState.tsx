import React, { useState } from 'react';
import { InventoryProduct, InventoryCategory, InventorySupplier, InventoryStockMovement } from '@directstay/shared/types/pms';
import { showToast as triggerGlobalToast, ToastSeverity } from '@directstay/shared/lib/toast';
import type { InventoryViewProps } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { isLinenTracked } from '@directstay/shared/laundry/linenStock';

export function useInventoryState({
  products,
  onUpdateProducts,
  categories,
  onUpdateCategories,
  suppliers,
  onUpdateSuppliers,
  purchases,
  onUpdatePurchases,
  stockMovements,
  onUpdateStockMovements,
  selectedHotelId = 'hotel-1',
  onAddAuditLog
}: InventoryViewProps): any {
  // Active Tab: Products, Categories, Suppliers, Purchases, Stock In, Stock Out, Reports
  const [activeTab, setActiveTab] = useState<'products' | 'categories' | 'suppliers' | 'purchases' | 'stockIn' | 'stockOut' | 'reports'>('products');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string, severity?: ToastSeverity) => {
    triggerGlobalToast(msg, severity);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Helper to re-calculate product status based on stock & min stock
  const calculateStatus = (current: number, min: number): 'In Stock' | 'Low Stock' | 'Out of Stock' => {
    if (current <= 0) return 'Out of Stock';
    if (current <= min) return 'Low Stock';
    return 'In Stock';
  };

  // Helper to generate next Product Code e.g. PRD-1008
  const generateNextProductCode = () => {
    if (products.length === 0) return 'PRD-1001';
    const numbers = products
      .map(p => {
        const match = p.code.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter(n => !isNaN(n));
    const maxNum = numbers.length > 0 ? Math.max(...numbers) : 1000;
    return `PRD-${maxNum + 1}`;
  };

  // Helper to generate next Purchase Number e.g. PUR-2026-003
  const generateNextPurchaseNumber = () => {
    const year = new Date().getFullYear();
    const count = purchases.length + 1;
    const padded = String(count).padStart(3, '0');
    return `PUR-${year}-${padded}`;
  };

  // -------------------------------------------------------------
  // PRODUCTS STATE & HANDLERS
  // -------------------------------------------------------------
  const getTodayLocalStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const getOffsetLocalStr = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [invDateFilterType, setInvDateFilterType] = useState<'All' | 'Today' | 'Yesterday' | 'Date' | 'This Month' | 'Range'>('All');
  const [invFilterSingleDate, setInvFilterSingleDate] = useState<string>(getTodayLocalStr());
  const [invFilterStartDate, setInvFilterStartDate] = useState<string>(getOffsetLocalStr(-7));
  const [invFilterEndDate, setInvFilterEndDate] = useState<string>(getTodayLocalStr());

  const matchesInvDateFilter = (rawDate?: string) => {
    if (invDateFilterType === 'All') return true;
    const dStr = String(rawDate || '').slice(0, 10);
    const todayStr = getTodayLocalStr();
    if (invDateFilterType === 'Today') return dStr === todayStr;
    if (invDateFilterType === 'Yesterday') return dStr === getOffsetLocalStr(-1);
    if (invDateFilterType === 'Date') return dStr === invFilterSingleDate;
    if (invDateFilterType === 'This Month') return dStr.startsWith(todayStr.slice(0, 7));
    if (invDateFilterType === 'Range') {
      return (!invFilterStartDate || dStr >= invFilterStartDate) && (!invFilterEndDate || dStr <= invFilterEndDate);
    }
    return true;
  };

  const renderInvDateFilterBar = (totalCount: number) => (
    <div className="bg-white p-3.5 rounded-2xl border border-luxury-brown-100 shadow-2xs flex flex-wrap items-center gap-2 text-xs">
      <span className="font-mono font-bold text-luxury-brown-600 uppercase mr-1">Date-Wise Filter:</span>
      {([
        ['All', `All (${totalCount})`],
        ['Today', 'Today'],
        ['Yesterday', 'Yesterday'],
        ['Date', 'Specific Date'],
        ['This Month', 'This Month'],
        ['Range', 'From → To Range']
      ] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => setInvDateFilterType(key)}
          className={`px-3 py-1.5 rounded-lg border font-bold transition-all cursor-pointer ${
            invDateFilterType === key
              ? 'bg-luxury-brown-900 text-white border-luxury-brown-900 shadow-2xs'
              : 'bg-white text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-50'
          }`}
        >
          {label}
        </button>
      ))}
      {invDateFilterType === 'Date' && (
        <input
          type="date"
          value={invFilterSingleDate}
          onChange={e => setInvFilterSingleDate(e.target.value)}
          className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs font-bold"
        />
      )}
      {invDateFilterType === 'Range' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            type="date"
            value={invFilterStartDate}
            onChange={e => setInvFilterStartDate(e.target.value)}
            className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs"
          />
          <span className="text-luxury-brown-500 font-bold">→</span>
          <input
            type="date"
            value={invFilterEndDate}
            onChange={e => setInvFilterEndDate(e.target.value)}
            className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs"
          />
        </div>
      )}
    </div>
  );
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategoryFilter, setProdCategoryFilter] = useState('ALL');
  const [showProdModal, setShowProdModal] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);

  const [prodName, setProdName] = useState('');
  const [prodCode, setProdCode] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodUnit, setProdUnit] = useState('Pcs');
  const [prodPrice, setProdPrice] = useState<number>(0);
  const [prodStock, setProdStock] = useState<number>(0);
  const [prodMinStock, setProdMinStock] = useState<number>(10);

  const handleOpenAddProd = () => {
    setEditingProdId(null);
    setProdName('');
    setProdCode(generateNextProductCode());
    setProdCategory(categories[0]?.name || 'Housekeeping & Cleaning');
    setProdUnit('Pcs');
    setProdPrice(0);
    setProdStock(0);
    setProdMinStock(10);
    setShowProdModal(true);
  };

  // Quick Add / Restock Water Bottle product (Point 13)
  const handleQuickAddWaterBottle = () => {
    const existingWater = products.find(p =>
      p.name.toLowerCase().includes('water bottle') ||
      p.name.toLowerCase().includes('mineral water') ||
      p.name.toLowerCase() === 'water' ||
      ((p as any).sku && String((p as any).sku).toUpperCase().includes('WATER'))
    );
    if (existingWater) {
      handleOpenEditProd(existingWater);
      showToast(`Found "${existingWater.name}" in inventory (Current Stock: ${existingWater.currentStock} ${existingWater.unit}). Adjust stock or details.`, 'info');
    } else {
      setEditingProdId(null);
      setProdName('Packaged Drinking Water (1L)');
      setProdCode(generateNextProductCode());
      setProdCategory('Beverages & Mini-Bar');
      setProdUnit('Bottles');
      setProdPrice(15);
      setProdStock(48);
      setProdMinStock(24);
      setShowProdModal(true);
      showToast('Pre-filled Packaged Drinking Water (1L). Click Save to record bottle inventory.', 'info');
    }
  };

  const handleOpenEditProd = (p: InventoryProduct) => {
    setEditingProdId(p.id);
    setProdName(p.name);
    setProdCode(p.code);
    setProdCategory(p.category);
    setProdUnit(p.unit);
    setProdPrice(p.purchasePrice);
    setProdStock(p.currentStock);
    setProdMinStock(p.minimumStock);
    setShowProdModal(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) {
      showToast('Product name is required', 'warning');
      return;
    }

    const todayStr = getTodayIst();
    const status = calculateStatus(prodStock, prodMinStock);

    if (editingProdId) {
      const updated = products.map(p => p.id === editingProdId ? {
        ...p,
        name: prodName.trim(),
        code: prodCode.trim() || p.code,
        category: prodCategory,
        unit: prodUnit,
        purchasePrice: Number(prodPrice),
        // Linen items: the count changes only through Housekeeping → Hotel Linen Laundry (stock by location).
        currentStock: isLinenTracked(p) ? p.currentStock : Number(prodStock),
        minimumStock: Number(prodMinStock),
        status: isLinenTracked(p) ? p.status : status,
        lastUpdated: todayStr
      } : p);
      const editedLinen = products.find(p => p.id === editingProdId && isLinenTracked(p));
      if (editedLinen && Number(prodStock) !== Number(editedLinen.currentStock)) {
        showToast('Linen stock is counted by location. Use Stock In, or Housekeeping → Hotel Linen Laundry, to change it.', 'info');
      }
      onUpdateProducts(updated);
      onAddAuditLog?.(
        'Inventory Product Updated',
        `Updated inventory product "${prodName.trim()}" (${prodCode.trim()}) — Stock: ${prodStock} ${prodUnit}, Price: ₹${prodPrice}.`
      );
      showToast(`✓ Product "${prodName}" updated successfully.`, 'success');
    } else {
      const newProd: InventoryProduct = {
        id: `prod-${Date.now()}`,
        name: prodName.trim(),
        code: prodCode.trim() || generateNextProductCode(),
        category: prodCategory || 'General',
        unit: prodUnit || 'Pcs',
        purchasePrice: Number(prodPrice),
        currentStock: Number(prodStock),
        minimumStock: Number(prodMinStock),
        status,
        lastUpdated: todayStr,
        hotelId: selectedHotelId
      };
      onUpdateProducts([newProd, ...products]);

      // Log initial stock movement if > 0
      if (prodStock > 0) {
        const initMov: InventoryStockMovement = {
          id: `mov-${Date.now()}`,
          type: 'IN',
          productId: newProd.id,
          productName: newProd.name,
          productCode: newProd.code,
          quantity: prodStock,
          date: todayStr,
          reason: 'Initial Opening Stock',
          notes: 'Added upon product creation',
          hotelId: selectedHotelId
        };
        onUpdateStockMovements([initMov, ...stockMovements]);
      }

      onAddAuditLog?.(
        'Inventory Product Added',
        `Added inventory product "${newProd.name}" (${newProd.code}) in ${newProd.category} with opening stock ${newProd.currentStock} ${newProd.unit}.`
      );
      showToast(`✓ New product "${prodName}" added with code ${newProd.code}.`, 'success');
    }

    setShowProdModal(false);
  };

  const handleDeleteProduct = (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete product "${name}"?`)) return;
    const updated = products.filter(p => p.id !== id);
    onUpdateProducts(updated);
    onAddAuditLog?.(
      'Inventory Product Deleted',
      `Deleted inventory product "${name}" (ID: ${id}).`
    );
    showToast(`✓ Product "${name}" deleted.`, 'info');
  };

  // Filtered Products
  const filteredProducts = products.filter(p => {
    const matchesQuery = p.name.toLowerCase().includes(prodSearch.toLowerCase()) || 
      p.code.toLowerCase().includes(prodSearch.toLowerCase());
    const matchesCat = prodCategoryFilter === 'ALL' || p.category === prodCategoryFilter;
    return matchesQuery && matchesCat;
  });


  // -------------------------------------------------------------
  // CATEGORIES STATE & HANDLERS
  // -------------------------------------------------------------
  const [catSearch, setCatSearch] = useState('');
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const handleOpenAddCat = () => {
    setEditingCatId(null);
    setCatName('');
    setCatDesc('');
    setShowCatModal(true);
  };

  const handleOpenEditCat = (c: InventoryCategory) => {
    setEditingCatId(c.id);
    setCatName(c.name);
    setCatDesc(c.description || '');
    setShowCatModal(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      showToast('Category Name is required', 'warning');
      return;
    }

    if (editingCatId) {
      const updated = categories.map(c => c.id === editingCatId ? {
        ...c,
        name: catName.trim(),
        description: catDesc.trim()
      } : c);
      onUpdateCategories(updated);
      onAddAuditLog?.(
        'Inventory Category Updated',
        `Updated inventory category "${catName.trim()}".`
      );
      showToast(`✓ Category "${catName}" updated.`, 'success');
    } else {
      const newCat: InventoryCategory = {
        id: `cat-${Date.now()}`,
        name: catName.trim(),
        description: catDesc.trim()
      };
      onUpdateCategories([...categories, newCat]);
      onAddAuditLog?.(
        'Inventory Category Added',
        `Added inventory category "${newCat.name}".`
      );
      showToast(`✓ New category "${catName}" added.`, 'success');
    }
    setShowCatModal(false);
  };

  const handleDeleteCategory = (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    const updated = categories.filter(c => c.id !== id);
    onUpdateCategories(updated);
    onAddAuditLog?.(
      'Inventory Category Deleted',
      `Deleted inventory category "${name}" (ID: ${id}).`
    );
    showToast(`✓ Category "${name}" deleted.`, 'info');
  };

  const filteredCategories = categories.filter(c => 
    c.name.toLowerCase().includes(catSearch.toLowerCase()) ||
    (c.description && c.description.toLowerCase().includes(catSearch.toLowerCase()))
  );


  // -------------------------------------------------------------
  // SUPPLIERS STATE & HANDLERS
  // -------------------------------------------------------------
  const [supSearch, setSupSearch] = useState('');
  const [showSupModal, setShowSupModal] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [supName, setSupName] = useState('');
  const [supMobile, setSupMobile] = useState('');
  const [supGst, setSupGst] = useState('');
  const [supAddress, setSupAddress] = useState('');

  const handleOpenAddSup = () => {
    setEditingSupId(null);
    setSupName('');
    setSupMobile('');
    setSupGst('');
    setSupAddress('');
    setShowSupModal(true);
  };

  const handleOpenEditSup = (s: InventorySupplier) => {
    setEditingSupId(s.id);
    setSupName(s.name);
    setSupMobile(s.mobile);
    setSupGst(s.gst);
    setSupAddress(s.address);
    setShowSupModal(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) {
      showToast('Supplier Name is required', 'warning');
      return;
    }

    if (editingSupId) {
      const updated = suppliers.map(s => s.id === editingSupId ? {
        ...s,
        name: supName.trim(),
        mobile: supMobile.trim(),
        gst: supGst.trim(),
        address: supAddress.trim()
      } : s);
      onUpdateSuppliers(updated);
      onAddAuditLog?.(
        'Inventory Supplier Updated',
        `Updated inventory supplier "${supName.trim()}" (GST: ${supGst.trim() || 'N/A'}).`
      );
      showToast(`✓ Supplier "${supName}" updated.`, 'success');
    } else {
      const newSup: InventorySupplier = {
        id: `sup-${Date.now()}`,
        name: supName.trim(),
        mobile: supMobile.trim(),
        gst: supGst.trim(),
        address: supAddress.trim()
      };
      onUpdateSuppliers([...suppliers, newSup]);
      onAddAuditLog?.(
        'Inventory Supplier Added',
        `Added inventory supplier "${newSup.name}" (GST: ${newSup.gst || 'N/A'}).`
      );
      showToast(`✓ New supplier "${supName}" added.`, 'success');
    }
    setShowSupModal(false);
  };

  const handleDeleteSupplier = (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete supplier "${name}"?`)) return;
    const updated = suppliers.filter(s => s.id !== id);
    onUpdateSuppliers(updated);
    onAddAuditLog?.(
      'Inventory Supplier Deleted',
      `Deleted inventory supplier "${name}" (ID: ${id}).`
    );
    showToast(`✓ Supplier "${name}" deleted.`, 'info');
  };

  return {
    products,
    onUpdateProducts,
    categories,
    onUpdateCategories,
    suppliers,
    onUpdateSuppliers,
    purchases,
    onUpdatePurchases,
    stockMovements,
    onUpdateStockMovements,
    selectedHotelId,
    onAddAuditLog,
    activeTab,
    setActiveTab,
    toastMessage,
    setToastMessage,
    showToast,
    calculateStatus,
    generateNextProductCode,
    generateNextPurchaseNumber,
    getTodayLocalStr,
    getOffsetLocalStr,
    invDateFilterType,
    setInvDateFilterType,
    invFilterSingleDate,
    setInvFilterSingleDate,
    invFilterStartDate,
    setInvFilterStartDate,
    invFilterEndDate,
    setInvFilterEndDate,
    matchesInvDateFilter,
    renderInvDateFilterBar,
    prodSearch,
    setProdSearch,
    prodCategoryFilter,
    setProdCategoryFilter,
    showProdModal,
    setShowProdModal,
    editingProdId,
    setEditingProdId,
    prodName,
    setProdName,
    prodCode,
    setProdCode,
    prodCategory,
    setProdCategory,
    prodUnit,
    setProdUnit,
    prodPrice,
    setProdPrice,
    prodStock,
    setProdStock,
    prodMinStock,
    setProdMinStock,
    handleOpenAddProd,
    handleQuickAddWaterBottle,
    handleOpenEditProd,
    handleSaveProduct,
    handleDeleteProduct,
    filteredProducts,
    catSearch,
    setCatSearch,
    showCatModal,
    setShowCatModal,
    editingCatId,
    setEditingCatId,
    catName,
    setCatName,
    catDesc,
    setCatDesc,
    handleOpenAddCat,
    handleOpenEditCat,
    handleSaveCategory,
    handleDeleteCategory,
    filteredCategories,
    supSearch,
    setSupSearch,
    showSupModal,
    setShowSupModal,
    editingSupId,
    setEditingSupId,
    supName,
    setSupName,
    supMobile,
    setSupMobile,
    supGst,
    setSupGst,
    supAddress,
    setSupAddress,
    handleOpenAddSup,
    handleOpenEditSup,
    handleSaveSupplier,
    handleDeleteSupplier,
  };
}
