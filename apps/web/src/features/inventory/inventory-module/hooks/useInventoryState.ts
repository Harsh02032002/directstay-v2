import React, { useEffect, useRef, useState } from 'react';
import { InventoryItemRecord, InventoryPurchaseRecord, InventorySupplierRecord } from '@directstay/shared/types/hub';
import type { InventoryModuleProps } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useInventoryState({
  activeSubTab,
  onSubTabChange,
  items,
  suppliers,
  purchases,
  movements,
  onRecordStockMovement,
  onAddInventoryItem,
  onUpdateInventoryItem,
  onDeleteInventoryItem,
  onAddSupplier,
  onAddPurchase,
}: InventoryModuleProps): any {
  const skuFormRef = useRef<HTMLFormElement | null>(null);
  const [search, setSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id || '');
  const [moveType, setMoveType] = useState<'IN' | 'OUT'>('OUT');
  const [moveQty, setMoveQty] = useState(1);
  const [department, setDepartment] = useState('Housekeeping');
  const [reason, setReason] = useState('');

  const [localSuppliers, setLocalSuppliers] = useState<InventorySupplierRecord[]>(suppliers);
  const [localPurchases, setLocalPurchases] = useState<InventoryPurchaseRecord[]>(purchases);
  useEffect(() => setLocalSuppliers(suppliers), [suppliers]);
  useEffect(() => setLocalPurchases(purchases), [purchases]);
  useEffect(() => {
    if (!selectedItemId && items.length > 0) {
      setSelectedItemId(items[0].id);
    }
  }, [items, selectedItemId]);

  // New / Edit Store Item State
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [newSkuCode, setNewSkuCode] = useState('');
  const [newSkuName, setNewSkuName] = useState('');
  const [newSkuCat, setNewSkuCat] = useState<InventoryItemRecord['category']>('Housekeeping & Cleaning');
  const [newSkuUnit, setNewSkuUnit] = useState<InventoryItemRecord['unit']>('Pcs');
  const [newSkuCost, setNewSkuCost] = useState<number>(50);
  const [newSkuStock, setNewSkuStock] = useState<number>(20);
  const [newSkuMin, setNewSkuMin] = useState<number>(5);
  const [newSkuSupplier, setNewSkuSupplier] = useState('');

  const startEditItem = (item: InventoryItemRecord) => {
    setEditingItemId(item.id);
    setNewSkuCode(item.code || '');
    setNewSkuName(item.name || '');
    setNewSkuCat(item.category || 'Housekeeping & Cleaning');
    setNewSkuUnit(item.unit || 'Pcs');
    setNewSkuCost(Number(item.purchasePrice) || 0);
    setNewSkuStock(Number(item.currentStock) || 0);
    setNewSkuMin(Number(item.minStock) || 0);
    setNewSkuSupplier(item.supplierName || '');
    skuFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const resetSkuForm = () => {
    setEditingItemId(null);
    setNewSkuCode('');
    setNewSkuName('');
    setNewSkuCat('Housekeeping & Cleaning');
    setNewSkuUnit('Pcs');
    setNewSkuCost(50);
    setNewSkuStock(20);
    setNewSkuMin(5);
    setNewSkuSupplier('');
  };

  // New Supplier State
  const [supName, setSupName] = useState('');
  const [supMobile, setSupMobile] = useState('');
  const [supCategory, setSupCategory] = useState('Housekeeping & Linen');
  const [supGstin, setSupGstin] = useState('');
  const [supCity, setSupCity] = useState('');

  // New Purchase Order State
  const [poSupplier, setPoSupplier] = useState('');
  const [poItemsSummary, setPoItemsSummary] = useState('');
  const [poAmount, setPoAmount] = useState<number>(0);
  const [poPaymentStatus, setPoPaymentStatus] = useState<'Paid' | 'Partial' | 'Unpaid'>('Paid');

  const lowStockCount = items.filter((i) => i.currentStock <= i.minStock).length;
  const totalValuation = items.reduce((s, i) => s + i.currentStock * i.purchasePrice, 0);

  const handleMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedItemId || items[0]?.id;
    if (!targetId) return;
    onRecordStockMovement(targetId, moveType, moveQty, department, reason || `${moveType} stock entry`);
    setReason('');
  };

  const handleAddSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const newSup: InventorySupplierRecord = {
      id: `sup-${Date.now()}`,
      name: supName.trim(),
      contactPerson: supName.trim(),
      mobile: supMobile.trim(),
      gstin: supGstin.trim() || 'Unregistered',
      category: supCategory,
      city: supCity.trim() || 'Local',
      balancePayable: 0,
    };
    setLocalSuppliers((prev) => [newSup, ...prev]);
    if (onAddSupplier) onAddSupplier(newSup);
    setSupName('');
    setSupMobile('');
    setSupGstin('');
    setSupCity('');
  };

  const handleAddPurchaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupplier.trim() || !poItemsSummary.trim() || poAmount <= 0) return;
    const newPo: InventoryPurchaseRecord = {
      id: `po-${Date.now()}`,
      poNumber: `PO-${Date.now().toString().slice(-5)}`,
      supplierName: poSupplier.trim(),
      itemsSummary: poItemsSummary.trim(),
      date: getTodayIst(),
      totalAmount: poAmount,
      paymentStatus: poPaymentStatus,
      status: 'Received',
    };
    setLocalPurchases((prev) => [newPo, ...prev]);
    if (onAddPurchase) onAddPurchase(newPo);
    setPoSupplier('');
    setPoItemsSummary('');
    setPoAmount(0);
  };

  return {
    activeSubTab,
    onSubTabChange,
    items,
    suppliers,
    purchases,
    movements,
    onRecordStockMovement,
    onAddInventoryItem,
    onUpdateInventoryItem,
    onDeleteInventoryItem,
    onAddSupplier,
    onAddPurchase,
    skuFormRef,
    search,
    setSearch,
    selectedItemId,
    setSelectedItemId,
    moveType,
    setMoveType,
    moveQty,
    setMoveQty,
    department,
    setDepartment,
    reason,
    setReason,
    localSuppliers,
    setLocalSuppliers,
    localPurchases,
    setLocalPurchases,
    editingItemId,
    setEditingItemId,
    newSkuCode,
    setNewSkuCode,
    newSkuName,
    setNewSkuName,
    newSkuCat,
    setNewSkuCat,
    newSkuUnit,
    setNewSkuUnit,
    newSkuCost,
    setNewSkuCost,
    newSkuStock,
    setNewSkuStock,
    newSkuMin,
    setNewSkuMin,
    newSkuSupplier,
    setNewSkuSupplier,
    startEditItem,
    resetSkuForm,
    supName,
    setSupName,
    supMobile,
    setSupMobile,
    supCategory,
    setSupCategory,
    supGstin,
    setSupGstin,
    supCity,
    setSupCity,
    poSupplier,
    setPoSupplier,
    poItemsSummary,
    setPoItemsSummary,
    poAmount,
    setPoAmount,
    poPaymentStatus,
    setPoPaymentStatus,
    lowStockCount,
    totalValuation,
    handleMovementSubmit,
    handleAddSupplierSubmit,
    handleAddPurchaseSubmit,
  };
}
