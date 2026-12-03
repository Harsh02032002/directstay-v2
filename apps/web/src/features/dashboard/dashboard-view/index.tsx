import React from 'react';
import type { DashboardViewProps } from './shared';
import { DashboardViewProvider } from './context';
import { useDashboardState } from './hooks/useDashboardState';
import { useDashboardData } from './hooks/useDashboardData';
import { AiTypeSection } from './sections/AiTypeSection';
import { Part2Section } from './sections/Part2Section';
import { Part3Section } from './sections/Part3Section';

export * from './shared';

export default function DashboardView(props: DashboardViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useDashboardState(props);
  const m1 = { ...s1 };
  const s2 = useDashboardData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <DashboardViewProvider value={ctx}>
      <div className="space-y-6">
        <AiTypeSection />
        <Part2Section />
        <Part3Section />
      </div>
    </DashboardViewProvider>
  );
}
