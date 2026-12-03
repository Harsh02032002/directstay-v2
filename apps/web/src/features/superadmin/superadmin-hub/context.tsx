import React, { createContext, useContext } from 'react';

const SuperAdminHubContext = createContext<any>(null);

export const SuperAdminHubProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <SuperAdminHubContext.Provider value={value}>{children}</SuperAdminHubContext.Provider>
);

export function useSuperAdminHub(): any {
  const ctx = useContext(SuperAdminHubContext);
  if (!ctx) throw new Error('useSuperAdminHub must be used within SuperAdminHubProvider');
  return ctx;
}
