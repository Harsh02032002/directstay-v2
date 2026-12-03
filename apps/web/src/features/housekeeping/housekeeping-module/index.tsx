import React from 'react';
import type { HousekeepingModuleProps } from './shared';
import { HousekeepingModuleProvider } from './context';
import { useHousekeepingState } from './hooks/useHousekeepingState';
import { useHousekeepingData } from './hooks/useHousekeepingData';
import { Part1Section } from './sections/Part1Section';
import { Part6Section } from './sections/Part6Section';
import { Part7Section } from './sections/Part7Section';
import { RoomSection } from './sections/RoomSection';
import { AssignModal } from './sections/AssignModal';

export * from './shared';

export const HousekeepingModule: React.FC<HousekeepingModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useHousekeepingState(props);
  const m1 = { ...s1 };
  const s2 = useHousekeepingData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <HousekeepingModuleProvider value={ctx}>
      <div className="space-y-4">
        <Part1Section />
        <Part6Section />
        <Part7Section />
        <RoomSection />
        <AssignModal />
      </div>
    </HousekeepingModuleProvider>
  );
};
