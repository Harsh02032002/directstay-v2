import React from 'react';
import type { GuestUserListViewProps } from './shared';
import { GuestUserListProvider } from './context';
import { useGuestUserListState } from './hooks/useGuestUserListState';
import { useGuestUserListData } from './hooks/useGuestUserListData';
import { DirectorySection } from './sections/DirectorySection';
import { DirectorySection2 } from './sections/DirectorySection2';
import { DocumentsSection } from './sections/DocumentsSection';
import { GuestForDetailsSection } from './sections/GuestForDetailsSection';
import { DocumentSection } from './sections/DocumentSection';

export * from './shared';

export default function GuestUserListView(props: GuestUserListViewProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useGuestUserListState(props);
  const m1 = { ...s1 };
  const s2 = useGuestUserListData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <GuestUserListProvider value={ctx}>
      <div className="space-y-6 animate-fadeIn pb-12">
        <DirectorySection />
        <DirectorySection2 />
        <DocumentsSection />
        <GuestForDetailsSection />
        <DocumentSection />
      </div>
    </GuestUserListProvider>
  );
}
