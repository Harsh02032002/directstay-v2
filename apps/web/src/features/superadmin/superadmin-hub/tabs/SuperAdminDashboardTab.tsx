import React from 'react';
import { SuperAdminDashboardCharts } from './SuperAdminDashboardCharts';
import { SuperAdminDashboardActivity } from './SuperAdminDashboardActivity';
import { useSuperAdminHub } from '../context';

export const SuperAdminDashboardTab: React.FC<any> = () => {
  const {
    activeSubTab,
  } = useSuperAdminHub();
  return (
    <>
{activeSubTab === 'dashboard' && (
        <div className="space-y-6 sm:space-y-8 animate-fade-in" id="saas-dashboard-tab">
          <SuperAdminDashboardCharts />
          <SuperAdminDashboardActivity />
        </div>
      )}
    </>
  );
};
