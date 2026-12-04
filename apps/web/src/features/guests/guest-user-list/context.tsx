import React, { createContext, useContext } from 'react';

const GuestUserListContext = createContext<any>(null);

export const GuestUserListProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <GuestUserListContext.Provider value={value}>{children}</GuestUserListContext.Provider>
);

export function useGuestUserList(): any {
  const ctx = useContext(GuestUserListContext);
  if (!ctx) throw new Error('useGuestUserList must be used within GuestUserListProvider');
  return ctx;
}
