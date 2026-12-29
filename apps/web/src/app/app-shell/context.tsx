import React, { createContext, useContext } from 'react';

const AppShellContext = createContext<any>(null);

export const AppShellProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>
);

/** Same as useAppShell, but returns null outside the provider (forms that also render standalone). */
export function useOptionalAppShell(): any {
  return useContext(AppShellContext);
}

export function useAppShell(): any {
  const ctx = useContext(AppShellContext);
  if (!ctx) throw new Error('useAppShell must be used within AppShellProvider');
  return ctx;
}
