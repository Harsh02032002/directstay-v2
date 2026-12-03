import React from 'react';
import type { FrontWebsiteProps } from './shared';
import { FrontWebsitePrototypeProvider } from './context';
import { useFrontWebsiteState } from './hooks/useFrontWebsiteState';
import { useFrontWebsiteData } from './hooks/useFrontWebsiteData';
import { useFrontWebsiteLogic } from './hooks/useFrontWebsiteLogic';
import { Part1Section } from './sections/Part1Section';
import { Part2Section } from './sections/Part2Section';
import { Part3Section } from './sections/Part3Section';
import { Part4Section } from './sections/Part4Section';
import { Part5Section } from './sections/Part5Section';
import { Part6Section } from './sections/Part6Section';
import { Part7Section } from './sections/Part7Section';
import { Part8Section } from './sections/Part8Section';
import { DemoModal } from './sections/DemoModal';
import { Part15Section } from './sections/Part15Section';
import { Part16Section } from './sections/Part16Section';

export * from './shared';

export default function FrontWebsite(props: FrontWebsiteProps) {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useFrontWebsiteState(props, { __live: liveRef.current });
  const m1 = { ...s1 };
  const s2 = useFrontWebsiteData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  const s3 = useFrontWebsiteLogic({ ...m2, __live: liveRef.current });
  const m3 = { ...m2, ...s3 };
  const ctx = m3;
  Object.assign(liveRef.current, ctx);

  return (
    <FrontWebsitePrototypeProvider value={ctx}>
      <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden overflow-x-clip bg-[#0E0906] text-[#e2d5c5] selection:bg-luxury-gold-300 selection:text-luxury-brown-950 pb-20 lg:pb-0">
        <Part1Section />
        <Part2Section />
        <Part3Section />
        <Part4Section />
        <Part5Section />
        <Part6Section />
        <Part7Section />
        <Part8Section />
        <DemoModal />
        <Part15Section />
        <Part16Section />
      </div>
    </FrontWebsitePrototypeProvider>
  );
}
