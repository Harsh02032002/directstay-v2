import React, { createContext, useContext } from 'react';

const FrontWebsiteContext = createContext<any>(null);

export const FrontWebsiteProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <FrontWebsiteContext.Provider value={value}>{children}</FrontWebsiteContext.Provider>
);

export function useFrontWebsite(): any {
  const ctx = useContext(FrontWebsiteContext);
  if (!ctx) throw new Error('useFrontWebsite must be used within FrontWebsiteProvider');
  return ctx;
}
