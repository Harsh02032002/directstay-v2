import React, { createContext, useContext } from 'react';

const HousekeepingModuleContext = createContext<any>(null);

export const HousekeepingModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <HousekeepingModuleContext.Provider value={value}>{children}</HousekeepingModuleContext.Provider>
);

export function useHousekeepingModule(): any {
  const ctx = useContext(HousekeepingModuleContext);
  if (!ctx) throw new Error('useHousekeepingModule must be used within HousekeepingModuleProvider');
  return ctx;
}
