import React from 'react';
import type { HousekeepingViewProps } from './shared';
import { HousekeepingViewProvider } from './context';
import { useHousekeepingState } from './hooks/useHousekeepingState';
import { useHousekeepingData } from './hooks/useHousekeepingData';
import { useHousekeepingLogic } from './hooks/useHousekeepingLogic';
import { DashboardSection } from './sections/DashboardSection';
import { LaundrySection } from './sections/LaundrySection';
import { RoomForChecklistSection } from './sections/RoomForChecklistSection';
import { ItemForClaimSection } from './sections/ItemForClaimSection';

export * from './shared';

export const HousekeepingView: React.FC<HousekeepingViewProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useHousekeepingState(props);
  const m1 = { ...s1 };
  const s2 = useHousekeepingData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const s3 = useHousekeepingLogic({ ...m2, __live: liveRef.current });
  const m3 = { ...m2, ...s3 };
  const ctx = m3;
  Object.assign(liveRef.current, ctx);

  return (
    <HousekeepingViewProvider value={ctx}>
      <div className="space-y-6 pb-12">
        <DashboardSection />
        <LaundrySection />
        <RoomForChecklistSection />
        <ItemForClaimSection />
      </div>
    </HousekeepingViewProvider>
  );
};
