import React, { createContext, useContext } from 'react';

const FrontWebsitePrototypeContext = createContext<any>(null);

export const FrontWebsitePrototypeProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <FrontWebsitePrototypeContext.Provider value={value}>{children}</FrontWebsitePrototypeContext.Provider>
);

export function useFrontWebsitePrototype(): any {
  const ctx = useContext(FrontWebsitePrototypeContext);
  if (!ctx) throw new Error('useFrontWebsitePrototype must be used within FrontWebsitePrototypeProvider');
  return ctx;
}
