import React from 'react';
import type { InventoryViewProps } from './shared';
import { InventoryViewProvider } from './context';
import { useInventoryState } from './hooks/useInventoryState';
import { useInventoryData } from './hooks/useInventoryData';
import { ProductsSection } from './sections/ProductsSection';
import { PurchasesSection } from './sections/PurchasesSection';
import { ProdModal } from './sections/ProdModal';
import { StockInModal } from './sections/StockInModal';

export * from './shared';

export default function InventoryView(props: InventoryViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useInventoryState(props);
  const m1 = { ...s1 };
  const s2 = useInventoryData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <InventoryViewProvider value={ctx}>
      <div className="space-y-6 pb-12">
        <ProductsSection />
        <PurchasesSection />
        <ProdModal />
        <StockInModal />
      </div>
    </InventoryViewProvider>
  );
}
