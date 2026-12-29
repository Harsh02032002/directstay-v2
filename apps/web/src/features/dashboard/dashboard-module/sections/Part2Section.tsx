import React from 'react';
import { BedDouble, CheckCircle2, Clock, Sparkles, ShieldCheck, Bell, CalendarDays, GripVertical, RefreshCw, AlertTriangle } from 'lucide-react';
import { useDashboardModule } from '../context';

export const Part2Section: React.FC<{ hideCards?: boolean }> = ({ hideCards = false }) => {
  const {
    onNavigate,
    metrics,
  } = useDashboardModule();
  return (
    <>
{!hideCards && (
<div className="ds-mobile-card-row grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: ROOM STATUS */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-emerald-600" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Room Status
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('rooms', 'status')}
                title="Open Room Status"
                className="text-slate-400 hover:text-[color:var(--ds-primary,#17120F)] cursor-pointer"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 text-xs mt-1">
              {[
                {
                  label: 'Vacant',
                  value: metrics.roomStatus.vacant,
                  icon: <BedDouble className="w-3.5 h-3.5 text-emerald-600" />,
                  onClick: () => onNavigate('rooms', 'status'),
                },
                {
                  label: 'Occupied',
                  value: metrics.roomStatus.occupied,
                  icon: <BedDouble className="w-3.5 h-3.5 text-blue-600" />,
                  onClick: () => onNavigate('frontDesk', 'inhouse'),
                },
                {
                  label: 'Dirty',
                  value: metrics.roomStatus.dirty,
                  icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />,
                  onClick: () => onNavigate('housekeeping', 'dashboard'),
                },
                {
                  label: 'Clean',
                  value: metrics.roomStatus.clean,
                  icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
                  onClick: () => onNavigate('housekeeping', 'dashboard'),
                },
                {
                  label: 'Out of Order',
                  value: metrics.roomStatus.outOfOrder,
                  icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />,
                  onClick: () => onNavigate('rooms', 'blockAssets'),
                },
                {
                  label: 'Inspected',
                  value: metrics.roomStatus.inspected,
                  icon: <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />,
                  onClick: () => onNavigate('housekeeping', 'dashboard'),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.onClick}
                  className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF7F0] px-1.5 rounded-lg transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-slate-700 font-medium">
                    {row.icon}
                    <span>{row.label}</span>
                  </span>
                  <span className="font-extrabold text-[color:var(--ds-primary,#17120F)]">{row.value}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-2 border-t border-slate-200/80 flex items-center justify-between text-xs px-1.5">
            <span className="font-bold text-[color:var(--ds-primary,#17120F)]">Total Rooms</span>
            <span className="font-extrabold text-[color:var(--ds-primary,#17120F)]">{metrics.roomStatus.totalRooms}</span>
          </div>
        </div>

        {/* Card 2: HOUSEKEEPING STATUS */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Housekeeping Status
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('housekeeping', 'dashboard')}
                title="Open Housekeeping"
                className="text-slate-400 hover:text-[color:var(--ds-primary,#17120F)] cursor-pointer"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 text-xs mt-1">
              {[
                {
                  label: 'Rooms to Clean',
                  value: metrics.housekeepingStatus.roomsToClean,
                  icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />,
                },
                {
                  label: 'Cleaning In Progress',
                  value: metrics.housekeepingStatus.cleaningInProgress,
                  icon: <RefreshCw className="w-3.5 h-3.5 text-blue-500" />,
                },
                {
                  label: 'Ready Rooms',
                  value: metrics.housekeepingStatus.readyRooms,
                  icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
                },
                {
                  label: 'Inspection Pending',
                  value: metrics.housekeepingStatus.inspectionPending,
                  icon: <Clock className="w-3.5 h-3.5 text-amber-600" />,
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={() => onNavigate('housekeeping', 'dashboard')}
                  className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF7F0] px-1.5 rounded-lg transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-slate-700 font-medium">
                    {row.icon}
                    <span>{row.label}</span>
                  </span>
                  <span className="font-extrabold text-[color:var(--ds-primary,#17120F)]">{row.value}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-2 border-t border-slate-200/80 flex items-center justify-between text-xs px-1.5">
            <span className="font-bold text-[color:var(--ds-primary,#17120F)]">Total Rooms</span>
            <span className="font-extrabold text-[color:var(--ds-primary,#17120F)]">
              {metrics.housekeepingStatus.totalRooms}
            </span>
          </div>
        </div>

        {/* Card 3: ALERTS & TASKS */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Alerts &amp; Tasks
                </h2>
              </div>
              <GripVertical className="w-3.5 h-3.5 text-slate-400" />
            </div>

            <div className="divide-y divide-slate-100 text-xs mt-1">
              {[
                {
                  label: 'Late Check-outs',
                  value: metrics.alertsAndTasks.lateCheckouts,
                  pillCls: 'bg-rose-50 text-rose-600 border-rose-200/70',
                  onClick: () => onNavigate('frontDesk', 'checkout'),
                },
                {
                  label: 'Early Arrivals',
                  value: metrics.alertsAndTasks.earlyArrivals,
                  pillCls: 'bg-amber-50 text-amber-700 border-amber-200/70',
                  onClick: () => onNavigate('reports', 'arrivals_departures'),
                },
                {
                  label: 'VIP Arrivals',
                  value: metrics.alertsAndTasks.vipArrivals,
                  pillCls: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
                  onClick: () => onNavigate('frontDesk', 'reservations'),
                },
                {
                  label: 'Pending Payments',
                  value: metrics.alertsAndTasks.pendingPayments,
                  pillCls: 'bg-rose-50 text-rose-600 border-rose-200/70',
                  onClick: () => onNavigate('reports', 'pending_dues'),
                },
                {
                  label: 'Open Maintenance',
                  value: metrics.alertsAndTasks.openMaintenance,
                  pillCls: 'bg-amber-50 text-amber-700 border-amber-200/70',
                  onClick: () => onNavigate('rooms', 'blockAssets'),
                },
                {
                  label: 'Overbookings',
                  value: metrics.alertsAndTasks.overbookings,
                  pillCls: 'bg-rose-50 text-rose-600 border-rose-200/70',
                  onClick: () => onNavigate('calendar'),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.onClick}
                  className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF7F0] px-1.5 rounded-lg transition cursor-pointer"
                >
                  <span className="text-slate-700 font-medium">{row.label}</span>
                  <span
                    className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-extrabold border inline-flex items-center justify-center ${row.pillCls}`}
                  >
                    {row.value}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Card 4: RESERVATIONS SNAPSHOT */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Reservations Snapshot
                </h2>
              </div>
              <GripVertical className="w-3.5 h-3.5 text-slate-400" />
            </div>

            <div className="divide-y divide-slate-100 text-xs mt-1">
              {[
                {
                  label: "Today's Bookings",
                  value: metrics.reservationsSnapshot.todaysBookings,
                  badge: null as string | null,
                  onClick: () => onNavigate('frontDesk', 'reservations'),
                },
                {
                  label: 'Walk-ins',
                  value: metrics.reservationsSnapshot.walkIns,
                  badge: null as string | null,
                  onClick: () => onNavigate('frontDesk', 'walkin'),
                },
                {
                  label: 'Cancelled',
                  value: metrics.reservationsSnapshot.cancelled,
                  badge: 'bg-rose-50 text-rose-600 border-rose-200/70',
                  onClick: () => onNavigate('reports', 'noshows_cancellations'),
                },
                {
                  label: 'No Shows',
                  value: metrics.reservationsSnapshot.noShows,
                  badge: 'bg-rose-50 text-rose-600 border-rose-200/70',
                  onClick: () => onNavigate('reports', 'noshows_cancellations'),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.onClick}
                  className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF7F0] px-1.5 rounded-lg transition cursor-pointer"
                >
                  <span className="text-slate-700 font-medium">{row.label}</span>
                  {row.badge ? (
                    <span
                      className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-extrabold border inline-flex items-center justify-center ${row.badge}`}
                    >
                      {row.value}
                    </span>
                  ) : (
                    <span className="font-extrabold text-[color:var(--ds-primary,#17120F)]">{row.value}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div
            onClick={() => onNavigate('calendar')}
            className="mt-3 rounded-xl bg-emerald-50/85 border border-emerald-200/80 px-3.5 py-3 flex items-center justify-between cursor-pointer hover:bg-emerald-100/70 transition"
          >
            <div>
              <div className="text-xs font-bold text-slate-800">Expected Occ Tomorrow</div>
              <div className="text-[10px] text-emerald-700 font-medium">
                {metrics.reservationsSnapshot.expectedOccTomorrowRooms} of{' '}
                {metrics.roomStatus.totalRooms} rooms booked
              </div>
            </div>
            <span className="text-lg font-extrabold text-emerald-700">
              {metrics.reservationsSnapshot.expectedOccTomorrowPct}%
            </span>
          </div>
        </div>
      </div>
)}

{/* ==================================================================== */}
{/* LIVE ROOM STATUS RACK (CLICK ROOM FOR ACTIONS / PROCEDURE)          */}
{/* ==================================================================== */}
    </>
  );
};
