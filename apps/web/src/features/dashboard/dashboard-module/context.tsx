import React, { createContext, useContext } from 'react';

const DashboardModuleContext = createContext<any>(null);

export const DashboardModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <DashboardModuleContext.Provider value={value}>{children}</DashboardModuleContext.Provider>
);

export function useDashboardModule(): any {
  const ctx = useContext(DashboardModuleContext);
  if (!ctx) throw new Error('useDashboardModule must be used within DashboardModuleProvider');
  return ctx;
}
