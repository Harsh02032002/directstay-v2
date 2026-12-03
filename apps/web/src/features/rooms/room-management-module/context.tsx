import React, { createContext, useContext } from 'react';

const RoomManagementModuleContext = createContext<any>(null);

export const RoomManagementModuleProvider: React.FC<{ value: any; children: React.ReactNode }> = ({ value, children }) => (
  <RoomManagementModuleContext.Provider value={value}>{children}</RoomManagementModuleContext.Provider>
);

export function useRoomManagementModule(): any {
  const ctx = useContext(RoomManagementModuleContext);
  if (!ctx) throw new Error('useRoomManagementModule must be used within RoomManagementModuleProvider');
  return ctx;
}
