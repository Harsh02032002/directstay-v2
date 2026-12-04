import React, { createContext, useContext } from 'react';

const InventoryViewContext = createContext<any>(null);

export const InventoryViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <InventoryViewContext.Provider value={value}>{children}</InventoryViewContext.Provider>
);

export function useInventoryView(): any {
  const ctx = useContext(InventoryViewContext);
  if (!ctx) throw new Error('useInventoryView must be used within InventoryViewProvider');
  return ctx;
}
