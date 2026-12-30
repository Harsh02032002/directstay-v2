import React from 'react';
import type { OtaManagerModuleProps } from './shared';
import { OtaManagerModuleProvider } from './context';
import { useOtaManagerState } from './hooks/useOtaManagerState';
import { useOtaManagerData } from './hooks/useOtaManagerData';
import { ChannelsSection } from './sections/ChannelsSection';
import { InventorySection } from './sections/InventorySection';
import { CancellationsSection } from './sections/CancellationsSection';
import { ChannelSection } from './sections/ChannelSection';
import { Part5Section } from './sections/Part5Section';
import { BookingSection } from './sections/BookingSection';
import { CalendarSection } from './sections/CalendarSection';

export * from './shared';

export const OtaManagerModule: React.FC<OtaManagerModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useOtaManagerState(props);
  const m1 = { ...s1 };
  const s2 = useOtaManagerData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <OtaManagerModuleProvider value={ctx}>
      <div className="space-y-6">
        <ChannelsSection />
        <CalendarSection />
        <InventorySection />
        <CancellationsSection />
        <ChannelSection />
        <Part5Section />
        <BookingSection />
      </div>
    </OtaManagerModuleProvider>
  );
};
