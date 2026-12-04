import React from 'react';
import type { HotelOwnerViewProps } from './shared';
import { HotelOwnerViewProvider } from './context';
import { useHotelOwnerState } from './hooks/useHotelOwnerState';
import { Part1Section } from './sections/Part1Section';
import { DashboardSection } from './sections/DashboardSection';
import { PropertySection } from './sections/PropertySection';
import { OccupancySection } from './sections/OccupancySection';
import { SubscriptionSection } from './sections/SubscriptionSection';
import { AuditLogsSection } from './sections/AuditLogsSection';

export * from './shared';

export default function HotelOwnerView(props: HotelOwnerViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useHotelOwnerState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <HotelOwnerViewProvider value={ctx}>
      <div className="space-y-6">
        <Part1Section />
        <DashboardSection />
        <PropertySection />
        <OccupancySection />
        <SubscriptionSection />
        <AuditLogsSection />
      </div>
    </HotelOwnerViewProvider>
  );
}
