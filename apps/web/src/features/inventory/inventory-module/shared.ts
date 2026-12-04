import { InventoryItemRecord, InventoryPurchaseRecord, InventorySupplierRecord, StockMovementRecord } from '@directstay/shared/types/hub';

export interface InventoryModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  items: InventoryItemRecord[];
  suppliers: InventorySupplierRecord[];
  purchases: InventoryPurchaseRecord[];
  movements: StockMovementRecord[];
  onRecordStockMovement: (itemId: string, type: 'IN' | 'OUT', qty: number, department: string, reason: string) => void;
  onAddInventoryItem?: (item: InventoryItemRecord) => void;
  onUpdateInventoryItem?: (item: InventoryItemRecord) => void;
  onDeleteInventoryItem?: (itemId: string) => void;
  onAddSupplier?: (supplier: InventorySupplierRecord) => void;
  onAddPurchase?: (po: InventoryPurchaseRecord) => void;
}
export const SUB_TABS = [
  { id: 'dashboard', label: 'Store Stock Overview' },
  { id: 'products', label: 'Items & Reorder Alerts' },
  { id: 'movements', label: 'Stock IN / OUT Register' },
  { id: 'purchases', label: 'Purchase Orders (PO)' },
  { id: 'suppliers', label: 'Verified Vendors' },
  { id: 'reports', label: 'Valuation Report' },
];
