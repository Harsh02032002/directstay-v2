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
import { ADMIN_ROUTE_ALIASES, INTEGRATED_PMS_TABS } from './routingAndSnapshots';
import {
  IntegratedAdminPmsHub,
  FrontDeskView,
  ReservationView,
  CheckInFormView,
  GuestUserListView,
  StaffManagementView,
} from './lazyScreens';

const AppAuthenticatedShell = lazyNamed(() => import('./components/AppAuthenticatedShell'), 'AppAuthenticatedShell', { fullPage: true });

/**
 * The authenticated shell is a separate chunk so the public website does not download it. For a stored session on an
 * /admin route, start the shell and the first screen chunk together at boot; otherwise the screen chunk would only be
 * requested after the shell chunk executed (one extra serial round trip on every PMS page load).
 */
function preloadAuthenticatedEntryChunks() {
  if (typeof window === 'undefined') return;
  try {
    const flag = sessionStorage.getItem('pms_authenticated') === 'true' || localStorage.getItem('pms_authenticated') === 'true';
    const token =
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      localStorage.getItem('pms_session_token') ||
      localStorage.getItem('pms_auth_token');
    if (!flag || !token) return;
    const segs = (window.location.pathname || '/').split('/').filter(Boolean);
    if (segs[0]?.toLowerCase() !== 'admin') return;
    void AppAuthenticatedShell.preload().catch(() => undefined);
    const rawTab = segs[1] || 'dashboard';
    const tab = (ADMIN_ROUTE_ALIASES[rawTab] || ADMIN_ROUTE_ALIASES[rawTab.toLowerCase()])?.tab;
    if (!tab) return;
    const screenByTab: Record<string, { preload: () => Promise<unknown> }> = {
      frontDesk: FrontDeskView,
      bookings: ReservationView,
      checkin: CheckInFormView,
      userList: GuestUserListView,
      staff: StaffManagementView,
    };
    const screen = INTEGRATED_PMS_TABS.has(tab) ? IntegratedAdminPmsHub : screenByTab[tab];
    if (screen) void screen.preload().catch(() => undefined);
    if (tab === 'dashboard') {
      void import('../../features/dashboard/DashboardModule').catch(() => undefined);
    }
  } catch {
    // storage unavailable: the normal lazy load still happens on render
  }
}
preloadAuthenticatedEntryChunks();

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
