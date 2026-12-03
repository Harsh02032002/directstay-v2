import React from 'react';
import type { InventoryModuleProps } from './shared';
import { InventoryModuleProvider } from './context';
import { useInventoryState } from './hooks/useInventoryState';
import { Part1Section } from './sections/Part1Section';
import { DashboardSection } from './sections/DashboardSection';
import { SuppliersSection } from './sections/SuppliersSection';

export * from './shared';

export const InventoryModule: React.FC<InventoryModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useInventoryState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <InventoryModuleProvider value={ctx}>
      <div className="space-y-5">
        <Part1Section />
        <DashboardSection />
        <SuppliersSection />
      </div>
    </InventoryModuleProvider>
  );
};

export default InventoryModule;
