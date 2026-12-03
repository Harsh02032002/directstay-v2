import React, { createContext, useContext } from 'react';

const DashboardViewContext = createContext<any>(null);

export const DashboardViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <DashboardViewContext.Provider value={value}>{children}</DashboardViewContext.Provider>
);

export function useDashboardView(): any {
  const ctx = useContext(DashboardViewContext);
  if (!ctx) throw new Error('useDashboardView must be used within DashboardViewProvider');
  return ctx;
}
