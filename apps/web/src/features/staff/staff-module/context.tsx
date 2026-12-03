import React, { createContext, useContext } from 'react';

const StaffModuleContext = createContext<any>(null);

export const StaffModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <StaffModuleContext.Provider value={value}>{children}</StaffModuleContext.Provider>
);

export function useStaffModule(): any {
  const ctx = useContext(StaffModuleContext);
  if (!ctx) throw new Error('useStaffModule must be used within StaffModuleProvider');
  return ctx;
}
