import React, { createContext, useContext } from 'react';

const OtaManagerViewContext = createContext<any>(null);

export const OtaManagerViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <OtaManagerViewContext.Provider value={value}>{children}</OtaManagerViewContext.Provider>
);

export function useOtaManagerView(): any {
  const ctx = useContext(OtaManagerViewContext);
  if (!ctx) throw new Error('useOtaManagerView must be used within OtaManagerViewProvider');
  return ctx;
}
