import React, { createContext, useContext } from 'react';

const PosModuleContext = createContext<any>(null);

export const PosModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <PosModuleContext.Provider value={value}>{children}</PosModuleContext.Provider>
);

export function usePosModule(): any {
  const ctx = useContext(PosModuleContext);
  if (!ctx) throw new Error('usePosModule must be used within PosModuleProvider');
  return ctx;
}
