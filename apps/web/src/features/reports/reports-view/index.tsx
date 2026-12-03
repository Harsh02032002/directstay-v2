import React from 'react';
import DailyCollectionSheet from '../DailyCollectionSheet';
import { ReportsViewProvider } from './context';
import { useReportsViewData } from './hooks/useReportsViewData';
import type { ReportsViewProps } from './types';
import { ReportsHeaderAndFilters } from './components/ReportsHeaderAndFilters';
import { CashReportTab } from './tabs/CashReportTab';
import { NightAuditTab } from './tabs/NightAuditTab';
import { PendingReportTab } from './tabs/PendingReportTab';
import { OtaGstMiscTabs } from './tabs/OtaGstMiscTabs';

export type { ReportsViewProps, ReportType } from './types';

export default function ReportsView(props: ReportsViewProps) {
  const ctx = useReportsViewData(props);
  const {
    reportType,
    rooms,
    bookings,
    checkins,
    invoices,
    expenses,
    posOrders,
    handovers,
    waterBottles,
    staff,
    hotelSettings,
    computedRangeStart,
    computedRangeEnd,
    onEditCheckout,
  } = ctx;

  return (
    <ReportsViewProvider value={ctx}>
      <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6">
        <ReportsHeaderAndFilters />

        {reportType === 'dailyCollectionSheet' && (
          <DailyCollectionSheet
            rooms={rooms}
            bookings={bookings}
            checkins={checkins}
            invoices={invoices}
            expenses={expenses}
            posOrders={posOrders}
            handovers={handovers}
            waterBottles={waterBottles}
            staff={staff}
            hotelSettings={hotelSettings}
            externalFromDate={computedRangeStart}
            externalToDate={computedRangeEnd}
            onEditCheckout={onEditCheckout}
          />
        )}

        <CashReportTab />
        <NightAuditTab />
        <PendingReportTab />
        <OtaGstMiscTabs />

        {/* ----------------- SYSTEM REPORT COMPLIANCE FOOTER (PRINT ONLY) ----------------- */}
        <div className="hidden print:block mt-12 pt-4 border-t border-dashed border-gray-400 text-[10px] text-center font-mono text-gray-500">
          <p>This statement constitutes an official operations and ledger report of DirectStay Grand Resort.</p>
          <p className="mt-1">Generated electronically via DirectStay HMS Financial Intelligence Engine. Certified Copy.</p>
          <div className="flex justify-between mt-12 text-xs font-sans font-bold pt-8">
            <div className="border-t border-gray-400 w-48 pt-2">Audit Lead Signature</div>
            <div className="border-t border-gray-400 w-48 pt-2">General Manager Sign</div>
          </div>
        </div>
      </div>
    </ReportsViewProvider>
  );
}
