import React, { createContext, useContext } from 'react';

const IntegratedHubContext = createContext<any>(null);

export const IntegratedHubProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <IntegratedHubContext.Provider value={value}>{children}</IntegratedHubContext.Provider>
);

export function useIntegratedHub(): any {
  const ctx = useContext(IntegratedHubContext);
  if (!ctx) throw new Error('useIntegratedHub must be used within IntegratedHubProvider');
  return ctx;
}
