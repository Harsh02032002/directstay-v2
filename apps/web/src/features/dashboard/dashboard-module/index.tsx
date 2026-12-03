import React from 'react';
import type { DashboardModuleProps } from './shared';
import { DashboardModuleProvider } from './context';
import { useDashboardState } from './hooks/useDashboardState';
import { Part1Section } from './sections/Part1Section';
import { Part2Section } from './sections/Part2Section';
import { Part3Section } from './sections/Part3Section';
import { Part4Section } from './sections/Part4Section';

export * from './shared';

export const DashboardModule: React.FC<DashboardModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useDashboardState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <DashboardModuleProvider value={ctx}>
      <div className="space-y-4 sm:space-y-5">
        <Part1Section />
        <Part2Section />
        <Part3Section />
        <Part4Section />
      </div>
    </DashboardModuleProvider>
  );
};
