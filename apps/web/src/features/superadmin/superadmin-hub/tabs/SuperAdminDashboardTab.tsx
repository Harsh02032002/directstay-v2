import React from 'react';
import { SuperAdminDashboardCharts } from './SuperAdminDashboardCharts';
import { SuperAdminDashboardActivity } from './SuperAdminDashboardActivity';
import { useSuperAdminHub } from '../context';
import { isDbStateHydrated } from '../../../../data/supabaseClient';

/** Shown instead of KPI cards full of zeros while the hotels are still on their way from the server. */
const SuperAdminDashboardPending: React.FC = () => (
  <div className="space-y-6 animate-pulse" role="status" aria-busy="true" aria-label="Loading hotels">
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} className="h-28 rounded-2xl bg-luxury-brown-100/70" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="h-64 rounded-2xl bg-luxury-brown-100/70" />
      <div className="h-64 rounded-2xl bg-luxury-brown-100/70" />
    </div>
  </div>
);

export const SuperAdminDashboardTab: React.FC<any> = () => {
  const {
    activeSubTab,
    hotels,
  } = useSuperAdminHub();
  // Never wait forever: after 10 s show the real (possibly empty) dashboard
  const [pendingTimedOut, setPendingTimedOut] = React.useState(false);
  React.useEffect(() => {
    const t = window.setTimeout(() => setPendingTimedOut(true), 10_000);
    return () => window.clearTimeout(t);
  }, []);
  const waitingForHotels =
    !pendingTimedOut && !isDbStateHydrated() && (!Array.isArray(hotels) || hotels.length === 0);
  return (
    <>
{activeSubTab === 'dashboard' && (
        <div className="space-y-6 sm:space-y-8 animate-fade-in" id="saas-dashboard-tab">
          {waitingForHotels ? (
            <SuperAdminDashboardPending />
          ) : (
            <>
              <SuperAdminDashboardCharts />
              <SuperAdminDashboardActivity />
            </>
          )}
        </div>
      )}
    </>
  );
};
