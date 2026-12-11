import React from 'react';
import ReportsView from '../../../reports/ReportsView';
import DailyReportView from '../../../reports/DailyReportView';
import { FileSpreadsheet } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function Reports({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, setReportSubView, reportSubView, rooms, bookings, checkins, invoices, expenses,
    waterBottles, posOrders, posItems, staff, hotelSettings, onUpdateHotelSettings, onUpdateInvoices,
    onUpdateBookings, onAddAuditLog, setEditingCheckedOutGuest,
  } = model;

  return (
    <>
      {currentSubTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-luxury-brown-100 shadow-xs no-print">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />
              <h3 className="font-serif font-bold text-[#263449]">Front Desk Operational & Night Audit Reports</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportSubView('operational')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  reportSubView === 'operational'
                    ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Comprehensive Audit Reports
              </button>
              <button
                type="button"
                onClick={() => setReportSubView('daily')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  reportSubView === 'daily'
                    ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Daily Shift Night Audit
              </button>
            </div>
          </div>

          {reportSubView === 'operational' ? (
            <ReportsView
              rooms={rooms}
              bookings={bookings}
              checkins={checkins}
              invoices={invoices}
              expenses={expenses}
              waterBottles={waterBottles}
              posOrders={posOrders}
              posItems={posItems}
              staff={staff}
              hotelSettings={hotelSettings}
              onUpdateHotelSettings={onUpdateHotelSettings}
              onUpdateInvoices={onUpdateInvoices}
              onUpdateBookings={onUpdateBookings}
              onAddAuditLog={onAddAuditLog}
              onEditCheckout={(g) => setEditingCheckedOutGuest(g)}
            />
          ) : (
            <DailyReportView
              rooms={rooms}
              bookings={bookings}
              checkins={checkins}
              invoices={invoices}
              expenses={expenses}
              staff={staff}
              posOrders={posOrders}
              posItems={posItems}
              hotelSettings={hotelSettings}
            />
          )}
        </div>
      )}
    </>
  );
}
