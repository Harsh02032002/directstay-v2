import React, { createContext, useContext } from 'react';

const PosViewContext = createContext<any>(null);

export const PosViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <PosViewContext.Provider value={value}>{children}</PosViewContext.Provider>
);

export function usePosView(): any {
  const ctx = useContext(PosViewContext);
  if (!ctx) throw new Error('usePosView must be used within PosViewProvider');
  return ctx;
}
