import React, { useEffect, useState } from 'react';
import { CreditCard, Clock } from 'lucide-react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

/** Days from today (IST) to the plan's end date; null when the hotel has no end date. */
export function planDaysLeft(endDate?: string | null): number | null {
  const end = String(endDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  const diff = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${getTodayIst()}T00:00:00Z`);
  return Number.isFinite(diff) ? Math.round(diff / 86400000) : null;
}

/** Milliseconds until the plan ends: the end date's last second, India time (23:59:59 IST). */
export function planMsLeft(endDate?: string | null, now: number = Date.now()): number | null {
  const end = String(endDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  const endMs = Date.parse(`${end}T23:59:59+05:30`);
  return Number.isFinite(endMs) ? endMs - now : null;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Running countdown "3d 04:12:09" to the end of the plan; "Plan ended" once it is past. */
const PlanCountdown: React.FC<{ endDate?: string; tone: 'rose' | 'amber' }> = ({ endDate, tone }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const ms = planMsLeft(endDate, now);
  if (ms === null) return null;
  const color = tone === 'rose' ? 'text-rose-700 border-rose-200' : 'text-amber-800 border-amber-200';
  if (ms <= 0) {
    return <span className={`rounded-lg border bg-white px-2.5 py-1 font-mono text-[11px] font-bold ${color}`}>Plan ended</span>;
  }
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  return (
    <span
      data-testid="renewal-countdown"
      className={`inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums ${color}`}
      aria-label="Time left in your plan"
    >
      {d > 0 ? `${d}d ` : ''}
      {two(h)}:{two(m)}:{two(ss)} left
    </span>
  );
};

/**
 * Strip at the top of /admin in the last 7 days of a plan, with a Renew Now button that opens the renewal
 * checkout (plans, UPI QR, UTR). Once the hotel has sent a payment, it says the payment is waiting for verification.
 */
export const RenewalReminderBanner: React.FC<{
  hotel: { subscriptionEndDate?: string; subscriptionPlan?: string; renewalRequest?: { status?: string; requestedPackageName?: string } | null } | null | undefined;
  onRenew: () => void;
}> = ({ hotel, onRenew }) => {
  const daysLeft = planDaysLeft(hotel?.subscriptionEndDate);
  if (!hotel || daysLeft === null || daysLeft > 7) return null;
  const pending = hotel.renewalRequest?.status === 'Pending';
  const when = daysLeft < 0 ? 'has ended' : daysLeft === 0 ? 'ends today' : `ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  if (pending) {
    return (
      <div data-testid="renewal-banner" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
        <Clock className="h-4 w-4 shrink-0 text-amber-500" />
        <span className="flex-1 min-w-[200px]">
          Renewal payment sent ({hotel.renewalRequest?.requestedPackageName || 'plan'}). DirectStay will verify the UTR and
          activate your plan. Your plan {when} ({hotel.subscriptionEndDate}).
        </span>
        <PlanCountdown endDate={hotel.subscriptionEndDate} tone="amber" />
        <button type="button" onClick={onRenew} className="rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100 cursor-pointer">
          View Renewal
        </button>
      </div>
    );
  }
  return (
    <div data-testid="renewal-banner" className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/50 px-4 py-3 text-xs text-slate-700">
      <CreditCard className="h-4 w-4 shrink-0 text-rose-400" />
      <span className="flex-1 min-w-[200px]">
        <strong className="text-rose-700">Your DirectStay plan {when}</strong> ({hotel.subscriptionEndDate}). Renew now or choose another plan to keep
        using the PMS without a break.
      </span>
      <PlanCountdown endDate={hotel.subscriptionEndDate} tone="rose" />
      <button type="button" onClick={onRenew} className="rounded-xl bg-rose-500 px-4 py-1.5 font-bold text-white hover:bg-rose-400 cursor-pointer">
        Renew Now
      </button>
    </div>
  );
};
