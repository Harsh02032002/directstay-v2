import React, { createContext, useContext } from 'react';

const InventoryModuleContext = createContext<any>(null);

export const InventoryModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <InventoryModuleContext.Provider value={value}>{children}</InventoryModuleContext.Provider>
);

export function useInventoryModule(): any {
  const ctx = useContext(InventoryModuleContext);
  if (!ctx) throw new Error('useInventoryModule must be used within InventoryModuleProvider');
  return ctx;
}
