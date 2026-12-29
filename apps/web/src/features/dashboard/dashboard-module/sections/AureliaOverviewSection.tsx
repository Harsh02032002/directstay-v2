import React from 'react';
import {
  IndianRupee,
  TrendingUp,
  Activity,
  LogIn,
  LogOut,
  Users,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  ClipboardCheck,
  CreditCard,
  Clock,
  Crown,
  PlaneLanding,
  Wrench,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { KpiDeltaSummary } from '../../dashboardMetrics';
import { useDashboardModule } from '../context';

/**
 * Aurelia "Executive Overview" layout of the dashboard top area (staging review only).
 * Shows the same numbers and opens the same screens as the KPI row and the four status
 * cards it replaces; it reads only what useDashboardState already computes.
 */

const GOLD = '#C99A2E';
const GREY = '#CBD3DF';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function DeltaChip({ delta }: { delta: KpiDeltaSummary }) {
  if (delta.pctChange === null || delta.direction === 'flat') {
    return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500">0%</span>;
  }
  const up = delta.direction === 'up';
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
        up ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'
      }`}
    >
      {up ? '↑' : '↓'} {delta.pctChange}%
    </span>
  );
}

/** Yesterday → today line; only the two real values, no invented history. */
function TrendLine({ from, to, color }: { from: number; to: number; color: string }) {
  const max = Math.max(from, to, 1);
  const y = (v: number) => 30 - (v / max) * 24;
  const id = React.useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 100 34" className="w-24 h-9" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M4 ${y(from)} L96 ${y(to)} L96 34 L4 34 Z`} fill={`url(#g${id})`} />
      <path d={`M4 ${y(from)} L96 ${y(to)}`} stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="96" cy={y(to)} r="2.6" fill={color} />
    </svg>
  );
}

function Ring({ value, total, size = 88, stroke = 9, children }: { value: number; total: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF1F5" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={GOLD}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${share * c} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

const card = 'bg-white rounded-2xl border border-[#EEEAE2] p-5 shadow-2xs';
const kpiCard = `${card} cursor-pointer transition hover:border-[#E2C882] text-left min-h-[172px] flex flex-col justify-between gap-3`;

export const AureliaOverviewSection: React.FC = () => {
  const { onNavigate, metrics, financialKpis, displayRevenueDelta, displayAdrDelta, displayRevParDelta } = useDashboardModule();

  const revenue = financialKpis?.revenue || 0;
  const adr = financialKpis?.adr || 0;
  const revpar = financialKpis?.revpar || 0;
  const rs = metrics.roomStatus;
  const hk = metrics.housekeepingStatus;
  const al = metrics.alertsAndTasks;
  const snap = metrics.reservationsSnapshot;
  const occPct = rs.totalRooms > 0 ? ((rs.occupied / rs.totalRooms) * 100).toFixed(1) : '0.0';

  const bars = [
    { label: 'Total Revenue', y: displayRevenueDelta.yesterdayValue, t: revenue },
    { label: 'ADR', y: displayAdrDelta.yesterdayValue, t: adr },
    { label: 'RevPAR', y: displayRevParDelta.yesterdayValue, t: revpar },
  ];
  const barMax = Math.max(1, ...bars.flatMap((b) => [b.y, b.t]));

  const arrivalsPct = pct(metrics.arrivalsCheckedInCount, metrics.arrivalsTodayCount);
  const departuresPct = pct(metrics.departuresCompletedCount, metrics.departuresTodayCount);
  const readyPct = pct(hk.readyRooms, hk.totalRooms);

  const alertRows = [
    { label: 'Pending Payments', value: al.pendingPayments, icon: CreditCard, tone: 'rose', go: () => onNavigate('reports', 'pending_dues') },
    { label: 'Late Check-outs', value: al.lateCheckouts, icon: Clock, tone: 'amber', go: () => onNavigate('frontDesk', 'checkout') },
    { label: 'VIP Arrivals', value: al.vipArrivals, icon: Crown, tone: 'gold', go: () => onNavigate('frontDesk', 'reservations') },
    { label: 'Early Arrivals', value: al.earlyArrivals, icon: PlaneLanding, tone: 'slate', go: () => onNavigate('reports', 'arrivals_departures') },
    { label: 'Open Maintenance', value: al.openMaintenance, icon: Wrench, tone: 'slate', go: () => onNavigate('rooms', 'blockAssets') },
    { label: 'Overbookings', value: al.overbookings, icon: AlertCircle, tone: 'slate', go: () => onNavigate('calendar') },
  ];
  const toneCls: Record<string, string> = {
    rose: 'bg-rose-50/70 border-rose-200 text-rose-700',
    amber: 'bg-amber-50/70 border-amber-200 text-amber-800',
    gold: 'bg-[#FBF6E7] border-[#F0E0B6] text-[#8A6514]',
    slate: 'bg-white border-[#EEEAE2] text-slate-700',
  };
  const pillCls: Record<string, string> = {
    rose: 'bg-rose-600 text-white',
    amber: 'bg-amber-100 text-amber-800',
    gold: 'bg-[#F5E7BF] text-[#8A6514]',
    slate: 'bg-slate-100 text-slate-600',
  };

  const legend = [
    { label: 'Occupied', value: rs.occupied, dot: GOLD, go: () => onNavigate('frontDesk', 'inhouse') },
    { label: 'Vacant', value: rs.vacant, dot: '#94A3B8', go: () => onNavigate('rooms', 'status') },
    { label: 'Clean', value: rs.clean, dot: '#10B981', go: () => onNavigate('housekeeping', 'dashboard') },
    { label: 'Dirty', value: rs.dirty, dot: '#F59E0B', go: () => onNavigate('housekeeping', 'dashboard') },
    { label: 'Inspected', value: rs.inspected, dot: '#0EA5E9', go: () => onNavigate('housekeeping', 'dashboard') },
    { label: 'Out of Order', value: rs.outOfOrder, dot: '#F43F5E', go: () => onNavigate('rooms', 'blockAssets') },
  ];

  const hkRows = [
    { label: 'Ready Rooms', value: hk.readyRooms, icon: CheckCircle2, bar: 'bg-emerald-500', ic: 'text-emerald-600' },
    { label: 'Rooms to Clean', value: hk.roomsToClean, icon: Sparkles, bar: 'bg-amber-400', ic: 'text-amber-500' },
    { label: 'Cleaning In Progress', value: hk.cleaningInProgress, icon: RefreshCw, bar: 'bg-sky-500', ic: 'text-sky-500' },
    { label: 'Inspection Pending', value: hk.inspectionPending, icon: ClipboardCheck, bar: 'bg-violet-500', ic: 'text-violet-500' },
  ];

  const snapTiles = [
    { label: "Today's Bookings", value: snap.todaysBookings, cls: 'text-[#141824]', go: () => onNavigate('frontDesk', 'reservations') },
    { label: 'Walk-Ins', value: snap.walkIns, cls: 'text-[#B98A1E]', go: () => onNavigate('frontDesk', 'walkin') },
    { label: 'Cancelled', value: snap.cancelled, cls: 'text-[#141824]', go: () => onNavigate('reports', 'noshows_cancellations') },
    { label: 'No Shows', value: snap.noShows, cls: 'text-[#141824]', go: () => onNavigate('reports', 'noshows_cancellations') },
  ];

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="aurelia-overview">
      {/* ROW 1: KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button type="button" onClick={() => onNavigate('reports', 'daily_sales')} className={kpiCard}>
          <div className="flex items-start justify-between w-full">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">Today&apos;s Revenue</span>
            <span className="w-9 h-9 rounded-xl bg-[#FBF3DF] text-[#C99A2E] flex items-center justify-center"><IndianRupee className="w-4 h-4" /></span>
          </div>
          <div className="text-[30px] leading-none font-extrabold text-[#141824] tracking-tight">{formatCurrency(revenue)}</div>
          <div className="flex items-end justify-between w-full gap-2">
            <div className="space-y-1.5">
              <div className="text-[12px] text-[#7B8190]">
                {displayRevenueDelta.yesterdayValue > 0 ? `vs Y'day ${formatCurrency(displayRevenueDelta.yesterdayValue)}` : 'Room + F&B + Other'}
              </div>
              <DeltaChip delta={displayRevenueDelta} />
            </div>
            <TrendLine from={displayRevenueDelta.yesterdayValue} to={revenue} color={GOLD} />
          </div>
        </button>

        <button type="button" onClick={() => onNavigate('rooms', 'status')} className={kpiCard}>
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">Occupancy Today</span>
          <div className="flex items-center justify-between w-full gap-3">
            <div>
              <div className="text-[30px] leading-none font-extrabold text-[#B98A1E] tracking-tight">{occPct}%</div>
              <div className="text-[13px] font-medium text-[#2B3140] mt-2">
                {rs.occupied} / {rs.totalRooms} rooms occupied
              </div>
              <div className="text-[12px] text-[#7B8190] mt-0.5">{rs.vacant} vacant</div>
            </div>
            <Ring value={rs.occupied} total={rs.totalRooms} size={80} stroke={8}>
              <span className="text-[13px] font-extrabold text-[#141824]">
                {rs.occupied}/{rs.totalRooms}
              </span>
            </Ring>
          </div>
        </button>

        <button type="button" onClick={() => onNavigate('reports', 'daily_sales')} className={kpiCard}>
          <div className="flex items-start justify-between w-full">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">ADR Today</span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></span>
          </div>
          <div className="text-[30px] leading-none font-extrabold text-[#141824] tracking-tight">{formatCurrency(adr)}</div>
          <div className="flex items-end justify-between w-full gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] text-[#7B8190]">vs Y&apos;day {formatCurrency(displayAdrDelta.yesterdayValue)}</span>
              <DeltaChip delta={displayAdrDelta} />
            </div>
            <TrendLine from={displayAdrDelta.yesterdayValue} to={adr} color="#F59E0B" />
          </div>
        </button>

        <button type="button" onClick={() => onNavigate('reports', 'daily_sales')} className={kpiCard}>
          <div className="flex items-start justify-between w-full">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6B7280]">RevPAR Today</span>
            <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center"><Activity className="w-4 h-4" /></span>
          </div>
          <div className="text-[30px] leading-none font-extrabold text-[#141824] tracking-tight">{formatCurrency(revpar)}</div>
          <div className="flex items-end justify-between w-full gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] text-[#7B8190]">vs Y&apos;day {formatCurrency(displayRevParDelta.yesterdayValue)}</span>
              <DeltaChip delta={displayRevParDelta} />
            </div>
            <TrendLine from={displayRevParDelta.yesterdayValue} to={revpar} color="#F43F5E" />
          </div>
        </button>
      </div>

      {/* ROW 2: revenue comparison • guest flow • room status */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr_0.8fr] gap-4">
        <div className={card}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[17px] font-bold text-[#141824]">Revenue Comparison</h3>
              <p className="text-[12.5px] text-[#7B8190]">Yesterday vs Today financial metrics (₹)</p>
            </div>
            <div className="flex items-center gap-3 text-[12px] text-[#4B5263]">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: GREY }} />Y&apos;day</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: GOLD }} />Today</span>
            </div>
          </div>
          <button type="button" onClick={() => onNavigate('reports', 'daily_sales')} className="w-full mt-4 cursor-pointer">
            <div className="h-48 flex items-end justify-around border-b border-[#EEEAE2] px-2">
              {bars.map((b) => (
                <div key={b.label} className="flex items-end gap-2 h-full">
                  <div className="w-9 rounded-t-md" style={{ height: `${Math.max(2, (b.y / barMax) * 100)}%`, background: GREY }} title={`Y'day ${formatCurrency(b.y)}`} />
                  <div className="w-9 rounded-t-md" style={{ height: `${Math.max(2, (b.t / barMax) * 100)}%`, background: GOLD }} title={`Today ${formatCurrency(b.t)}`} />
                </div>
              ))}
            </div>
            <div className="flex justify-around text-[12.5px] font-semibold text-[#2B3140] mt-2">
              {bars.map((b) => (
                <span key={b.label}>{b.label}</span>
              ))}
            </div>
          </button>
          <div className="grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-[#EEEAE2]">
            {[
              ['Revenue', revenue],
              ['ADR', adr],
              ['RevPAR', revpar],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-[#FAF9F5] py-2.5 text-center">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7B8190]">{l}</div>
                <div className="text-[14px] font-bold text-[#141824]">{formatCurrency(v as number)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <h3 className="text-[17px] font-bold text-[#141824]">Daily Check-In &amp; Guest Flow</h3>
          <p className="text-[12.5px] text-[#7B8190]">Live front desk movement for {metrics.formattedDateLabel}</p>
          <div className="space-y-3 mt-4">
            <button type="button" onClick={() => onNavigate('reports', 'arrivals_departures')} className="w-full text-left rounded-xl border border-[#EEEAE2] p-3.5 hover:border-[#E2C882] cursor-pointer">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><LogIn className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#141824]">Arrivals Today</div>
                  <div className="text-[12px] font-semibold text-emerald-600">
                    {metrics.arrivalsCheckedInCount} Checked In • {arrivalsPct}%
                  </div>
                </div>
                <span className="text-[26px] font-extrabold text-[#141824]">{metrics.arrivalsTodayCount}</span>
              </div>
              <div className="h-2 rounded-full bg-[#EEF1F5] mt-3 overflow-hidden"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${arrivalsPct}%` }} /></div>
            </button>
            <button type="button" onClick={() => onNavigate('frontDesk', 'checkout')} className="w-full text-left rounded-xl border border-[#EEEAE2] p-3.5 hover:border-[#E2C882] cursor-pointer">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-[#FBF3DF] text-[#B98A1E] flex items-center justify-center"><LogOut className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#141824]">Departures Today</div>
                  <div className="text-[12px] font-semibold text-[#B98A1E]">
                    {metrics.departuresCompletedCount} Out • {departuresPct}%
                  </div>
                </div>
                <span className="text-[26px] font-extrabold text-[#141824]">{metrics.departuresTodayCount}</span>
              </div>
              <div className="h-2 rounded-full bg-[#EEF1F5] mt-3 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${departuresPct}%`, background: GOLD }} /></div>
            </button>
            <button type="button" onClick={() => onNavigate('frontDesk', 'inhouse')} className="w-full text-left rounded-xl border border-[#EEEAE2] p-3.5 hover:border-[#E2C882] cursor-pointer">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center"><Users className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#141824]">In-House Guests</div>
                  <div className="text-[12px] text-[#7B8190]">
                    {metrics.inHouseGuestsTotal} Guests • {metrics.inHouseAdults} Adults, {metrics.inHouseChildren} Children
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[26px] font-extrabold text-[#141824] leading-none">{metrics.inHouseRoomsCount}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7B8190] mt-1">Active Stays</div>
                </div>
              </div>
            </button>
          </div>
        </div>

        <div className={card}>
          <h3 className="text-[17px] font-bold text-[#141824]">Room Status</h3>
          <p className="text-[12.5px] text-[#7B8190]">Inventory breakdown ({rs.totalRooms} Total)</p>
          <button type="button" onClick={() => onNavigate('rooms', 'status')} className="w-full flex justify-center my-4 cursor-pointer">
            <Ring value={rs.occupied} total={rs.totalRooms} size={170} stroke={26}>
              <span className="text-[30px] font-extrabold text-[#141824] leading-none">{rs.totalRooms}</span>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7B8190] mt-1">Rooms</span>
            </Ring>
          </button>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-[#EEEAE2]">
            {legend.map((l) => (
              <button key={l.label} type="button" onClick={l.go} className="flex items-center justify-between gap-2 text-[13px] cursor-pointer hover:opacity-80">
                <span className="flex items-center gap-2 text-[#2B3140]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: l.dot }} />
                  {l.label}
                </span>
                <span className="font-bold text-[#141824]">{l.value}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ROW 3: housekeeping • reservations • alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[17px] font-bold text-[#141824]">Housekeeping Readiness</h3>
              <p className="text-[12.5px] text-[#7B8190]">{hk.totalRooms} Total Rooms Tracked</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[12px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">{readyPct}% Ready</span>
          </div>
          <div className="space-y-4 mt-5">
            {hkRows.map((r) => {
              const Icon = r.icon;
              const share = pct(r.value, hk.totalRooms);
              return (
                <button key={r.label} type="button" onClick={() => onNavigate('housekeeping', 'dashboard')} className="w-full text-left cursor-pointer">
                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="flex items-center gap-2 text-[#2B3140]"><Icon className={`w-4 h-4 ${r.ic}`} />{r.label}</span>
                    <span className="font-bold text-[#141824]">
                      {r.value} / {hk.totalRooms}
                      {r.label === 'Ready Rooms' ? ` (${share}%)` : ''}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EEF1F5] mt-2 overflow-hidden"><div className={`h-full rounded-full ${r.bar}`} style={{ width: `${share}%` }} /></div>
                </button>
              );
            })}
          </div>
        </div>

        <div className={card}>
          <h3 className="text-[17px] font-bold text-[#141824]">Reservations Snapshot</h3>
          <p className="text-[12.5px] text-[#7B8190]">Today&apos;s booking activity summary</p>
          <div className="grid grid-cols-2 gap-3 mt-4">
            {snapTiles.map((t) => (
              <button key={t.label} type="button" onClick={t.go} className="rounded-xl border border-[#EEEAE2] bg-[#FAF9F5] p-3.5 text-left hover:border-[#E2C882] cursor-pointer">
                <div className="text-[12.5px] text-[#4B5263]">{t.label}</div>
                <div className={`text-[26px] font-extrabold mt-1 ${t.cls}`}>{t.value}</div>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onNavigate('calendar')} className="w-full mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-left cursor-pointer">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[13.5px] font-bold text-emerald-800">Expected Occupancy Tomorrow</div>
                <div className="text-[12px] text-emerald-700">
                  {snap.expectedOccTomorrowRooms} of {rs.totalRooms} rooms booked
                </div>
              </div>
              <span className="text-[24px] font-extrabold text-emerald-700">{snap.expectedOccTomorrowPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-emerald-100 mt-2.5 overflow-hidden"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, snap.expectedOccTomorrowPct)}%` }} /></div>
          </button>
        </div>

        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[17px] font-bold text-[#141824]">Alerts &amp; Priority Tasks</h3>
              <p className="text-[12.5px] text-[#7B8190]">Actionable intelligence queue</p>
            </div>
            <ShieldAlert className="w-5 h-5 text-[#C99A2E]" />
          </div>
          <div className="space-y-2.5 mt-4">
            {alertRows.map((r) => {
              const Icon = r.icon;
              const tone = r.value > 0 ? r.tone : 'slate';
              return (
                <button key={r.label} type="button" onClick={r.go} className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 cursor-pointer hover:opacity-90 ${toneCls[tone]}`}>
                  <span className="flex items-center gap-2.5 text-[13.5px] font-semibold"><Icon className="w-4 h-4" />{r.label}</span>
                  <span className={`min-w-[28px] px-2 py-0.5 rounded-full text-[12px] font-bold text-center ${pillCls[tone]}`}>{r.value}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
