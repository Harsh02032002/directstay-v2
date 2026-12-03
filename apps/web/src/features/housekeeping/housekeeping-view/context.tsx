import React, { createContext, useContext } from 'react';

const HousekeepingViewContext = createContext<any>(null);

export const HousekeepingViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <HousekeepingViewContext.Provider value={value}>{children}</HousekeepingViewContext.Provider>
);

export function useHousekeepingView(): any {
  const ctx = useContext(HousekeepingViewContext);
  if (!ctx) throw new Error('useHousekeepingView must be used within HousekeepingViewProvider');
  return ctx;
}
