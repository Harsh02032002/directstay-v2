import React from 'react';
import { CreditCard, Clock } from 'lucide-react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

/** Days from today (IST) to the plan's end date; null when the hotel has no end date. */
export function planDaysLeft(endDate?: string | null): number | null {
  const end = String(endDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  const diff = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${getTodayIst()}T00:00:00Z`);
  return Number.isFinite(diff) ? Math.round(diff / 86400000) : null;
}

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
      <div data-testid="renewal-banner" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <Clock className="h-4 w-4 shrink-0 text-amber-600" />
        <span className="flex-1 min-w-[200px]">
          Renewal payment sent ({hotel.renewalRequest?.requestedPackageName || 'plan'}). DirectStay will verify the UTR and
          activate your plan. Your plan {when} ({hotel.subscriptionEndDate}).
        </span>
        <button type="button" onClick={onRenew} className="rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100 cursor-pointer">
          View Renewal
        </button>
      </div>
    );
  }
  return (
    <div data-testid="renewal-banner" className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-950">
      <CreditCard className="h-4 w-4 shrink-0 text-rose-600" />
      <span className="flex-1 min-w-[200px]">
        <strong>Your DirectStay plan {when}</strong> ({hotel.subscriptionEndDate}). Renew now or choose another plan to keep
        using the PMS without a break.
      </span>
      <button type="button" onClick={onRenew} className="rounded-xl bg-rose-600 px-4 py-1.5 font-bold text-white hover:bg-rose-500 cursor-pointer">
        Renew Now
      </button>
    </div>
  );
};
