import React from 'react';
import type { RoomManagementModuleProps } from './shared';
import { RoomManagementModuleProvider } from './context';
import { useRoomManagementState } from './hooks/useRoomManagementState';
import { DashboardSection } from './sections/DashboardSection';
import { AddAssetModal } from './sections/AddAssetModal';
import { AddGroupModal } from './sections/AddGroupModal';

export * from './shared';

export const RoomManagementModule: React.FC<RoomManagementModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useRoomManagementState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <RoomManagementModuleProvider value={ctx}>
      <div className="space-y-5">
        <DashboardSection />
        <AddAssetModal />
        <AddGroupModal />
      </div>
    </RoomManagementModuleProvider>
  );
};
