import React, { createContext, useContext } from 'react';

const OtaManagerModuleContext = createContext<any>(null);

export const OtaManagerModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <OtaManagerModuleContext.Provider value={value}>{children}</OtaManagerModuleContext.Provider>
);

export function useOtaManagerModule(): any {
  const ctx = useContext(OtaManagerModuleContext);
  if (!ctx) throw new Error('useOtaManagerModule must be used within OtaManagerModuleProvider');
  return ctx;
}
