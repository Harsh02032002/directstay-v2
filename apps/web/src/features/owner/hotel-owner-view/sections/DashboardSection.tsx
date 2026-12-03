import React from 'react';
import { TrendingUp, TrendingDown, Bed, Users, Receipt, CheckCircle2, FileText, DollarSign, Check, X, ArrowUpRight } from 'lucide-react';
import { formatAuditTimestamp, sortAuditLogsChronologically } from '../../../audit-logs/AuditLogsView';
import { useHotelOwnerView } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    activeSubTab,
    onSelectSubTab,
    rooms,
    bookings,
    checkins,
    staff,
    auditLogs,
    invoiceRevenue,
    posRevenue,
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMargin,
    pendingCheckinDues,
    unpaidInvoicesTotal,
    totalPendingReceivables,
    pendingApprovalExpenses,
    totalRooms,
    occupiedRooms,
    reservedRooms,
    availableRooms,
    occupancyRate,
    avgRoomRate,
    revPar,
    handleExpenseDecision,
    directBookingsCount,
    otaBookingsCount,
    directBookingPct,
    otaBookingPct,
    invoiceSharePct,
    posSharePct,
    roomCategories,
  } = useHotelOwnerView();
  return (
    <>
{activeSubTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 8-Card Executive KPI Grid */}
          <div className="ds-mobile-kpi-row grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {/* KPI 1: Gross Property Revenue */}
            <div
              onClick={() => onSelectSubTab('financials')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-emerald-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Gross Property Revenue</span>
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-luxury-brown-950">
                ₹{totalRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-emerald-700 font-mono">
                Folios: ₹{invoiceRevenue.toLocaleString('en-IN')} • POS: ₹{posRevenue.toLocaleString('en-IN')}
              </p>
            </div>

            {/* KPI 2: Operating Expenses */}
            <div
              onClick={() => onSelectSubTab('financials')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-rose-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Operating Expenses</span>
                <div className="p-2.5 bg-rose-50 text-rose-700 rounded-xl">
                  <TrendingDown className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-luxury-brown-950">
                ₹{totalExpenses.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-amber-700 font-mono font-semibold">
                {pendingApprovalExpenses.length} awaiting Owner approval
              </p>
            </div>

            {/* KPI 3: Net Operating Profit */}
            <div
              onClick={() => onSelectSubTab('occupancy')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-luxury-gold-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Net Operating Profit</span>
                <div className="p-2.5 bg-luxury-gold-500/15 text-luxury-gold-700 rounded-xl">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <p className={`text-2xl font-serif font-bold ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                ₹{netProfit.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-luxury-brown-500 font-mono">
                Margin: {profitMargin}% • RevPAR: ₹{revPar.toLocaleString('en-IN')}
              </p>
            </div>

            {/* KPI 4: Occupancy Rate */}
            <div
              onClick={() => onSelectSubTab('occupancy')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-blue-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Occupancy Rate</span>
                <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                  <Bed className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-luxury-brown-950">
                {occupancyRate}% <span className="text-xs font-mono text-luxury-brown-500">({occupiedRooms + reservedRooms}/{totalRooms})</span>
              </p>
              <p className="text-[11px] text-luxury-brown-500 font-mono">
                ADR: ₹{avgRoomRate.toLocaleString('en-IN')} / night
              </p>
            </div>

            {/* KPI 5: Total Bookings */}
            <div
              onClick={() => onSelectSubTab('bookings')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-luxury-gold-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Total Bookings</span>
                <div className="p-2.5 bg-luxury-beige-100 text-luxury-brown-800 rounded-xl">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-luxury-brown-950">
                {bookings.length} <span className="text-xs font-mono text-luxury-brown-500">Reservations</span>
              </p>
              <p className="text-[11px] text-luxury-brown-600 font-mono">
                {checkins.filter((c) => !c.checkedOutDateTime).length} Active In-House Guests
              </p>
            </div>

            {/* KPI 6: Available Rooms */}
            <div
              onClick={() => onSelectSubTab('occupancy')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-emerald-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Available Rooms</span>
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-emerald-700">
                {availableRooms} <span className="text-xs font-mono text-luxury-brown-500">of {totalRooms} Ready</span>
              </p>
              <p className="text-[11px] text-luxury-brown-500 font-mono">
                {occupiedRooms} Occupied • {reservedRooms} Reserved
              </p>
            </div>

            {/* KPI 7: Pending Guest Dues */}
            <div
              onClick={() => onSelectSubTab('financials')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-amber-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Pending Receivables</span>
                <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl">
                  <Receipt className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-rose-700">
                ₹{totalPendingReceivables.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-luxury-brown-500 font-mono">
                Folios: ₹{pendingCheckinDues.toLocaleString('en-IN')} • Unpaid Bills: ₹{unpaidInvoicesTotal.toLocaleString('en-IN')}
              </p>
            </div>

            {/* KPI 8: Active Staff */}
            <div
              onClick={() => onSelectSubTab('staff')}
              className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs hover:border-indigo-500/40 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold">Property Workforce</span>
                <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-luxury-brown-950">
                {staff.filter((s) => s.status === 'Active').length}{' '}
                <span className="text-xs font-mono text-luxury-brown-500">/ {staff.length} Active</span>
              </p>
              <p className="text-[11px] text-luxury-brown-500 font-mono">
                Across Front Desk, Housekeeping & POS
              </p>
            </div>
          </div>

          {/* Revenue Breakdown & Room Category Occupancy Visuals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue & Booking Channel Breakdown */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Revenue Streams & Booking Channel Mix
                  </h3>
                  <p className="text-[11px] text-luxury-brown-500">
                    Live distribution of room folios, dining/POS orders, and booking sources.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-luxury-beige-50 border border-luxury-brown-100 text-[10px] font-mono font-bold text-luxury-brown-700">
                  Real-Time Ledger
                </span>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-luxury-brown-800">Room Tariff & GST Invoices</span>
                    <span className="font-mono font-bold text-luxury-brown-950">
                      ₹{invoiceRevenue.toLocaleString('en-IN')} ({invoiceSharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-luxury-beige-100 rounded-full overflow-hidden">
                    <div className="h-full bg-luxury-gold-500 rounded-full transition-all duration-500" style={{ width: `${invoiceSharePct}%` }} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-luxury-brown-800">Dining, Room Service & POS Orders</span>
                    <span className="font-mono font-bold text-emerald-700">
                      ₹{posRevenue.toLocaleString('en-IN')} ({posSharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-luxury-beige-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full transition-all duration-500" style={{ width: `${posSharePct}%` }} />
                  </div>
                </div>

                <div className="pt-3 border-t border-luxury-brown-100 grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-luxury-beige-50/60 border border-luxury-brown-100">
                    <span className="text-[10px] font-mono uppercase text-luxury-brown-500 block">Direct / Walk-In / Web</span>
                    <span className="text-base font-serif font-bold text-luxury-brown-950">
                      {directBookingsCount} Bookings ({directBookingPct}%)
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-luxury-beige-50/60 border border-luxury-brown-100">
                    <span className="text-[10px] font-mono uppercase text-luxury-brown-500 block">OTA / Agency Channels</span>
                    <span className="text-base font-serif font-bold text-luxury-brown-950">
                      {otaBookingsCount} Bookings ({otaBookingPct}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Room Category Occupancy Breakdown */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Inventory Occupancy by Room Category
                  </h3>
                  <p className="text-[11px] text-luxury-brown-500">
                    Category-level utilization across {totalRooms} configured property rooms.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectSubTab('occupancy')}
                  className="text-xs font-mono font-bold text-luxury-gold-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Room Matrix <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {roomCategories.length === 0 ? (
                <div className="p-6 text-center text-xs text-luxury-brown-500 bg-luxury-beige-50/50 rounded-xl">
                  No rooms configured for this property yet.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {roomCategories.map((cat) => {
                    const catRooms = rooms.filter((r) => (r.category || 'Standard') === cat);
                    const catBusy = catRooms.filter((r) => r.status === 'Occupied' || r.status === 'Reserved').length;
                    const catPct = catRooms.length > 0 ? Math.round((catBusy / catRooms.length) * 100) : 0;
                    return (
                      <div key={cat} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-luxury-brown-900">{cat}</span>
                          <span className="font-mono text-luxury-brown-600">
                            <strong>{catBusy}</strong> / {catRooms.length} Occupied ({catPct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-luxury-beige-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-luxury-brown-900 rounded-full transition-all duration-500"
                            style={{ width: `${catPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pending Expense Approvals & Recent Activity Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Pending Owner Expense Approvals ({pendingApprovalExpenses.length})
                  </h3>
                  <p className="text-[11px] text-luxury-brown-500">
                    Review and authorize property expenditure requests submitted by hotel staff.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectSubTab('financials')}
                  className="text-xs font-mono font-bold text-luxury-gold-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Full Ledger <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {pendingApprovalExpenses.length === 0 ? (
                <div className="p-6 text-center text-xs text-luxury-brown-500 bg-luxury-beige-50/50 rounded-xl">
                  All property expenses have been reviewed. No pending approvals.
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingApprovalExpenses.slice(0, 4).map((exp) => (
                    <div
                      key={exp.id}
                      className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-luxury-brown-950">{exp.category}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 bg-white border border-amber-200 rounded text-amber-800">
                            {exp.date}
                          </span>
                        </div>
                        <p className="text-xs text-luxury-brown-700">{exp.description}</p>
                        <p className="text-[11px] font-mono text-luxury-brown-500">
                          Vendor: {exp.vendorName || 'Direct'} • Amount:{' '}
                          <strong className="text-luxury-brown-950">₹{Number(exp.amount || 0).toLocaleString('en-IN')}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleExpenseDecision(exp.id, 'Approved')}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExpenseDecision(exp.id, 'Rejected')}
                          className="px-3 py-1.5 bg-rose-700 hover:bg-rose-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Property Activity & Audit Stream */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Recent Property Activity & Audit Trail
                  </h3>
                  <p className="text-[11px] text-luxury-brown-500">
                    Latest operational events, bookings, and security actions recorded on your property.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectSubTab('auditLogs')}
                  className="text-xs font-mono font-bold text-luxury-gold-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  All Logs <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {auditLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-luxury-brown-500 bg-luxury-beige-50/50 rounded-xl">
                  No recent audit events recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortAuditLogsChronologically(auditLogs).slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-luxury-beige-50/50 border border-luxury-brown-100 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-bold text-luxury-brown-950 truncate">{log.action}</p>
                        <p className="text-[11px] text-luxury-brown-600 line-clamp-1">{log.details}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-luxury-brown-100 text-luxury-brown-700 block">
                          {log.performedBy}
                        </span>
                        <span className="text-[10px] font-mono text-luxury-brown-400 block mt-0.5">
                          {formatAuditTimestamp(log.dateTime)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
{/* 2. PROPERTY DETAILS */}
    </>
  );
};
