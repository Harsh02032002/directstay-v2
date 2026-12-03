import React, { createContext, useContext } from 'react';

const FinanceModuleContext = createContext<any>(null);

export const FinanceModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <FinanceModuleContext.Provider value={value}>{children}</FinanceModuleContext.Provider>
);

export function useFinanceModule(): any {
  const ctx = useContext(FinanceModuleContext);
  if (!ctx) throw new Error('useFinanceModule must be used within FinanceModuleProvider');
  return ctx;
}
