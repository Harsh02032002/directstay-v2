import React from 'react';
import DailyCollectionSheet from '../DailyCollectionSheet';
import { ReportsHub } from '../ReportsHub';
import type { ReportCatalogEntry } from '../reportsCatalog';
import { ReportsModuleProvider } from './context';
import { useReportsModuleData } from './hooks/useReportsModuleData';
import type { ReportsModuleProps } from './types';
import { ReportsModuleHeader } from './components/ReportsModuleHeader';
import { DailySalesAndCashTabs } from './tabs/DailySalesAndCashTabs';
import { GuestLifecycleTabs } from './tabs/GuestLifecycleTabs';
import { NightAuditFlashTab } from './tabs/NightAuditFlashTab';
import { StatutoryAndRevenueTabs } from './tabs/StatutoryAndRevenueTabs';

export type { ReportsModuleProps } from './types';

export const ReportsModule: React.FC<ReportsModuleProps> = (props) => {
  const ctx = useReportsModuleData(props);
  const {
    isReportsLanding,
    favouriteIds,
    handleToggleFavourite,
    onSubTabChange,
    onNavigateModule,
    currentTab,
    appRooms,
    appBookings,
    bookings,
    appCheckins,
    appInvoices,
    invoices,
    appExpenses,
    appPosOrders,
    appPosAdvanceBookings,
    appHandovers,
    appOwnerPayments,
    appDailyClosings,
    appWaterBottles,
    appLaundryOrders,
    appStaff,
    hotelSettings,
  } = ctx;

  if (isReportsLanding) {
    return (
      <ReportsHub
        favouriteIds={favouriteIds}
        onToggleFavourite={handleToggleFavourite}
        onOpenReport={(entry: ReportCatalogEntry) => {
          if (entry.target.type === 'report') {
            onSubTabChange(entry.target.reportId);
          } else if (onNavigateModule) {
            onNavigateModule(entry.target.tab, entry.target.subTab);
          }
        }}
      />
    );
  }

  return (
    <ReportsModuleProvider value={ctx}>
      <div className="space-y-5">
        <ReportsModuleHeader />

        {currentTab === 'daily_collection_sheet' && (
          <DailyCollectionSheet
            rooms={(appRooms || []) as any}
            bookings={(appBookings && appBookings.length > 0 ? appBookings : bookings) as any}
            checkins={(appCheckins || []) as any}
            invoices={(appInvoices && appInvoices.length > 0 ? appInvoices : invoices) as any}
            expenses={(appExpenses || []) as any}
            posOrders={(appPosOrders || []) as any}
            posAdvanceBookings={(appPosAdvanceBookings || []) as any}
            handovers={(appHandovers || []) as any}
            ownerPayments={(appOwnerPayments || []) as any}
            dailyClosings={(appDailyClosings || []) as any}
            waterBottles={(appWaterBottles || []) as any}
            laundryOrders={(appLaundryOrders || []) as any}
            staff={(appStaff || []) as any}
            hotelSettings={hotelSettings}
          />
        )}

        <DailySalesAndCashTabs />
        <GuestLifecycleTabs />
        <NightAuditFlashTab />
        <StatutoryAndRevenueTabs />
      </div>
    </ReportsModuleProvider>
  );
};
