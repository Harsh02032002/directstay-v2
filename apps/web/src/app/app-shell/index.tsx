import React from 'react';
import { AppShellProvider } from './context';
import { useAppBootAndState } from './hooks/useAppBootAndState';
import { useAppSyncAndRouting } from './hooks/useAppSyncAndRouting';
import { useAppEffectsAndPos } from './hooks/useAppEffectsAndPos';
import { useAppSessionAndOnboarding } from './hooks/useAppSessionAndOnboarding';
import { useAppTenantStateAndHotels } from './hooks/useAppTenantStateAndHotels';
import { useAppCoreDataHandlers } from './hooks/useAppCoreDataHandlers';
import { useAppSecondaryHandlers } from './hooks/useAppSecondaryHandlers';
import { usePublicOrAuthGateElement } from './components/AppPublicAndAuthGates';
import { lazyNamed } from '../../shared/lib/lazyScreen';

const AppAuthenticatedShell = lazyNamed(() => import('./components/AppAuthenticatedShell'), 'AppAuthenticatedShell', { fullPage: true });

const AppContent: React.FC = () => {
  const gateElement = usePublicOrAuthGateElement();
  if (gateElement) return gateElement;
  return <AppAuthenticatedShell />;
};

export default function App() {
  // Hooks run in order; a few handlers call functions created by a later hook. They read them from this
  // live object at call time (it is filled at the end of every render), exactly like the original single component.
  const liveRef = React.useRef<any>({});
  const s1 = { ...useAppBootAndState(), __live: liveRef.current };
  const s2 = useAppSyncAndRouting(s1);
  const m2 = { ...s1, ...s2 };
  const s3 = useAppEffectsAndPos(m2);
  const m3 = { ...m2, ...s3 };
  const s4 = useAppSessionAndOnboarding(m3);
  const m4 = { ...m3, ...s4 };
  const s5 = useAppTenantStateAndHotels(m4);
  const m5 = { ...m4, ...s5 };
  const s6 = useAppCoreDataHandlers(m5);
  const m6 = { ...m5, ...s6 };
  const s7 = useAppSecondaryHandlers(m6);
  const ctx = { ...m6, ...s7 };
  Object.assign(liveRef.current, ctx);

  return (
    <AppShellProvider value={ctx}>
      <AppContent />
    </AppShellProvider>
  );
}
