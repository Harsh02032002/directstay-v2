import { InventoryProduct, InventoryCategory, InventorySupplier, InventoryPurchase, InventoryStockMovement } from '@directstay/shared/types/pms';

export interface InventoryViewProps {
  products: InventoryProduct[];
  onUpdateProducts: (products: InventoryProduct[]) => void;
  categories: InventoryCategory[];
  onUpdateCategories: (categories: InventoryCategory[]) => void;
  suppliers: InventorySupplier[];
  onUpdateSuppliers: (suppliers: InventorySupplier[]) => void;
  purchases: InventoryPurchase[];
  onUpdatePurchases: (purchases: InventoryPurchase[]) => void;
  stockMovements: InventoryStockMovement[];
  onUpdateStockMovements: (movements: InventoryStockMovement[]) => void;
  selectedHotelId?: string;
  onAddAuditLog?: (action: string, details: string) => void;
}
