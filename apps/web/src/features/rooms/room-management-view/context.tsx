import React, { createContext, useContext } from 'react';

const RoomManagementViewContext = createContext<any>(null);

export const RoomManagementViewProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <RoomManagementViewContext.Provider value={value}>{children}</RoomManagementViewContext.Provider>
);

export function useRoomManagementView(): any {
  const ctx = useContext(RoomManagementViewContext);
  if (!ctx) throw new Error('useRoomManagementView must be used within RoomManagementViewProvider');
  return ctx;
}
