import React, { createContext, useContext } from 'react';

const FinanceViewContext = createContext<any>(null);

export const FinanceViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <FinanceViewContext.Provider value={value}>{children}</FinanceViewContext.Provider>
);

export function useFinanceView(): any {
  const ctx = useContext(FinanceViewContext);
  if (!ctx) throw new Error('useFinanceView must be used within FinanceViewProvider');
  return ctx;
}
