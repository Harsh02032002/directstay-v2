import React from 'react';
import type { StaffModuleProps } from './shared';
import { StaffModuleProvider } from './context';
import { useStaffState } from './hooks/useStaffState';
import { DirectorySection } from './sections/DirectorySection';
import { PayrollSection } from './sections/PayrollSection';

export * from './shared';

export const StaffModule: React.FC<StaffModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useStaffState(props);
  const m1 = { ...s1 };
  const ctx = m1;
  Object.assign(liveRef.current, ctx);

  return (
    <StaffModuleProvider value={ctx}>
      <div className="space-y-5">
        <DirectorySection />
        <PayrollSection />
      </div>
    </StaffModuleProvider>
  );
};
