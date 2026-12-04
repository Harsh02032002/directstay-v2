import React from 'react';
import type { FrontWebsiteProps } from './shared';
import { FrontWebsiteProvider } from './context';
import { useFrontWebsiteState } from './hooks/useFrontWebsiteState';
import { useFrontWebsiteData } from './hooks/useFrontWebsiteData';
import { Part1Section } from './sections/Part1Section';
import { Part2Section } from './sections/Part2Section';
import { Part3Section } from './sections/Part3Section';
import { Part4Section } from './sections/Part4Section';
import { Part5Section } from './sections/Part5Section';
import { DemoModal } from './sections/DemoModal';
import { Part12Section } from './sections/Part12Section';
import { Part13Section } from './sections/Part13Section';

export * from './shared';

export default function FrontWebsite(props: FrontWebsiteProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useFrontWebsiteState(props);
  const m1 = { ...s1 };
  const s2 = useFrontWebsiteData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const ctx = m2;
  Object.assign(liveRef.current, ctx);

  return (
    <FrontWebsiteProvider value={ctx}>
      <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden overflow-x-clip bg-[#0E0906] text-[#e2d5c5] selection:bg-luxury-gold-300 selection:text-luxury-brown-950">
        <Part1Section />
        <Part2Section />
        <Part3Section />
        <Part4Section />
        <Part5Section />
        <DemoModal />
        <Part12Section />
        <Part13Section />
      </div>
    </FrontWebsiteProvider>
  );
}
