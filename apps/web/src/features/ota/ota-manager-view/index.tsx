import React from 'react';
import type { OtaManagerViewProps } from './shared';
import { OtaManagerViewProvider } from './context';
import { useOtaManagerState } from './hooks/useOtaManagerState';
import { DashboardSection } from './sections/DashboardSection';
import { WizardSection } from './sections/WizardSection';
import { ConnectionsSection } from './sections/ConnectionsSection';
import { LogsSection } from './sections/LogsSection';

export * from './shared';

export default function OtaManagerView(props: OtaManagerViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useOtaManagerState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <OtaManagerViewProvider value={ctx}>
      <div className="p-6 space-y-6 max-w-7xl mx-auto text-luxury-brown-950 font-sans">
        <DashboardSection />
        <WizardSection />
        <ConnectionsSection />
        <LogsSection />
      </div>
    </OtaManagerViewProvider>
  );
}
