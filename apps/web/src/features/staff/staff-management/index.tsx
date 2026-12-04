import React from 'react';
import type { StaffManagementViewProps } from './shared';
import { StaffManagementProvider } from './context';
import { useStaffManagementState } from './hooks/useStaffManagementState';
import { useStaffManagementData } from './hooks/useStaffManagementData';
import { Part1Section } from './sections/Part1Section';
import { Part4Section } from './sections/Part4Section';
import { Part5Section } from './sections/Part5Section';

export * from './shared';

export default function StaffManagementView(props: StaffManagementViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useStaffManagementState(props);
  const m1 = { ...s1 };
  const s2 = useStaffManagementData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <StaffManagementProvider value={ctx}>
      <div className="space-y-6">
        <Part1Section />
        <Part4Section />
        <Part5Section />
      </div>
    </StaffManagementProvider>
  );
}
