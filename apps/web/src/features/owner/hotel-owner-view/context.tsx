import React, { createContext, useContext } from 'react';

const HotelOwnerViewContext = createContext<any>(null);

export const HotelOwnerViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <HotelOwnerViewContext.Provider value={value}>{children}</HotelOwnerViewContext.Provider>
);

export function useHotelOwnerView(): any {
  const ctx = useContext(HotelOwnerViewContext);
  if (!ctx) throw new Error('useHotelOwnerView must be used within HotelOwnerViewProvider');
  return ctx;
}
