import React, { createContext, useContext } from 'react';

const AppShellContext = createContext<any>(null);

export const AppShellProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>
);

export function useAppShell(): any {
  const ctx = useContext(AppShellContext);
  if (!ctx) throw new Error('useAppShell must be used within AppShellProvider');
  return ctx;
}
