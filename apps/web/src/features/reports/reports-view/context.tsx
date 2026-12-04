import React, { createContext, useContext } from 'react';

const ReportsViewContext = createContext<any>(null);

export const ReportsViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <ReportsViewContext.Provider value={value}>{children}</ReportsViewContext.Provider>
);

export function useReportsView(): any {
  const ctx = useContext(ReportsViewContext);
  if (!ctx) throw new Error('useReportsView must be used within ReportsViewProvider');
  return ctx;
}
