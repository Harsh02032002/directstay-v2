import React, { createContext, useContext } from 'react';

const StaffManagementContext = createContext<any>(null);

export const StaffManagementProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <StaffManagementContext.Provider value={value}>{children}</StaffManagementContext.Provider>
);

export function useStaffManagement(): any {
  const ctx = useContext(StaffManagementContext);
  if (!ctx) throw new Error('useStaffManagement must be used within StaffManagementProvider');
  return ctx;
}
