import React from 'react';
import type { RoomManagementViewProps } from './shared';
import { RoomManagementViewProvider } from './context';
import { useRoomManagementState } from './hooks/useRoomManagementState';
import { useRoomManagementData } from './hooks/useRoomManagementData';
import { useRoomManagementLogic } from './hooks/useRoomManagementLogic';
import { Part1Section } from './sections/Part1Section';
import { DashboardSection } from './sections/DashboardSection';
import { CategoriesSection } from './sections/CategoriesSection';
import { BlockAssetsSection } from './sections/BlockAssetsSection';
import { SettingsSection } from './sections/SettingsSection';
import { Part12Section } from './sections/Part12Section';
import { RoomForStatusSection } from './sections/RoomForStatusSection';

export * from './shared';

export default function RoomManagementView(props: RoomManagementViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useRoomManagementState(props);
  const m1 = { ...s1 };
  const s2 = useRoomManagementData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const s3 = useRoomManagementLogic({ ...m2, __live: liveRef.current });
  const m3 = { ...m2, ...s3 };
  const ctx = m3;
  Object.assign(liveRef.current, ctx);

  return (
    <RoomManagementViewProvider value={ctx}>
      <div className="space-y-6">
        <Part1Section />
        <DashboardSection />
        <CategoriesSection />
        <BlockAssetsSection />
        <SettingsSection />
        <Part12Section />
        <RoomForStatusSection />
      </div>
    </RoomManagementViewProvider>
  );
}
