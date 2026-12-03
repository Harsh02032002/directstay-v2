import React, { createContext, useContext } from 'react';

const ReportsModuleContext = createContext<any>(null);

export const ReportsModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <ReportsModuleContext.Provider value={value}>{children}</ReportsModuleContext.Provider>
);

export function useReportsModule(): any {
  const ctx = useContext(ReportsModuleContext);
  if (!ctx) throw new Error('useReportsModule must be used within ReportsModuleProvider');
  return ctx;
}
