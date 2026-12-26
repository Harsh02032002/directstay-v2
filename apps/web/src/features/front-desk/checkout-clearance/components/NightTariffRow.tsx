import React, { useState } from 'react';
import { Lock, Pencil, Save, X } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { formatINRDecimal } from '../../../../shared/lib/formatters';
import { canOverrideTariff, stayNightSchedule, type NightRow } from '@directstay/shared/billing/stayTariff';
import {
  AuthoritativeApiError,
  callAuthoritativeBillingApi,
  generateIdempotencyKey,
  publishAuthoritativeStatePatch,
} from '../../../../data/billingApi';

const dd = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}`;
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Night-wise tariff on the check-out screen: one chip per billed night, and "Change tariff" to set the rate
 * of any night. Saving goes to the same server action as Extend Stay (it checks the role, the room and
 * writes the audit log); the bill on this screen then follows the saved rates.
 */
export default function NightTariffRow({
  rows,
  savedStay,
  savedBooking,
  checkOutDate,
  hotelId,
  currentRole,
}: {
  /** The nights on this bill (check-out date and billable nights picked on the screen). */
  rows: NightRow[];
  /** The stay as saved (to know which nights are already on it). */
  savedStay: Record<string, any> | null | undefined;
  savedBooking?: Record<string, any> | null;
  /** Check-out date picked on the screen. */
  checkOutDate: string;
  hotelId?: string;
  currentRole?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const stay = savedStay || null;
  const isNc = Boolean(stay?.isNc || savedBooking?.isNc);
  const isGroup = Boolean(stay?.isGroupCheckIn) && Array.isArray(stay?.bookedRooms) && stay.bookedRooms.length > 1;
  const canChangeSaved = canOverrideTariff(currentRole);
  const saved = stay ? stayNightSchedule(stay, savedBooking || null) : null;
  const savedDates = new Set((saved?.rows || []).map((r) => r.date));
  // Nights after the saved check-out (guest stayed longer): any staff may set their rate, like Extend Stay.
  const isLocked = (date: string) => savedDates.has(date) && !canChangeSaved;
  const canEdit = Boolean(stay?.id) && !isNc && !isGroup && rows.some((r) => !isLocked(r.date));

  const valueOf = (r: NightRow) => {
    const t = typed[r.date];
    if (t === undefined || t.trim() === '') return r.rate;
    const v = Number(t);
    return Number.isFinite(v) && v >= 0 ? r2(v) : r.rate;
  };
  const changed = rows.filter((r) => typed[r.date] !== undefined && typed[r.date].trim() !== '' && valueOf(r) !== r.rate);
  const newTotal = rows.reduce((s, r) => s + valueOf(r), 0);
  const oldTotal = rows.reduce((s, r) => s + r.rate, 0);

  const close = () => {
    setEditing(false);
    setTyped({});
    setError('');
  };

  const save = async () => {
    setError('');
    const bad = rows.find((r) => {
      const t = typed[r.date];
      if (t === undefined || t.trim() === '') return false;
      const v = Number(t);
      return !Number.isFinite(v) || v < 0;
    });
    if (bad) {
      setError(`Enter a valid rate for the night of ${dd(bad.date)}.`);
      return;
    }
    if (!changed.length) {
      setError('Change at least one night rate, or press Cancel.');
      return;
    }
    // A night after the saved check-out is only on the stay once the stay runs to that date.
    const savedOut = String(stay?.checkOutDate || savedBooking?.checkOutDate || '').slice(0, 10);
    const needsLonger = changed.some((r) => !savedDates.has(r.date)) && /^\d{4}-\d{2}-\d{2}$/.test(checkOutDate) && checkOutDate > savedOut;
    setSaving(true);
    try {
      const res: any = await callAuthoritativeBillingApi(
        '/api/billing/stays/extend',
        {
          hotelId: hotelId || stay?.hotelId,
          stayId: stay?.id,
          ...(needsLonger ? { newCheckOutDate: checkOutDate } : {}),
          nightRates: changed.map((r) => ({ date: r.date, rate: valueOf(r) })),
        },
        { idempotencyKey: generateIdempotencyKey('TRF') }
      );
      publishAuthoritativeStatePatch({
        hotelId: hotelId || stay?.hotelId,
        stateRevision: res?.stateRevision,
        mergeMode: res?.mergeMode || 'upsert',
        checkins: res?.checkins,
        bookings: res?.bookings,
        rooms: res?.rooms,
        invoices: res?.invoices,
        auditLogs: res?.auditLogs,
      });
      showToast(
        `Night rates saved: ${changed.map((r) => `${dd(r.date)} ${formatINRDecimal(valueOf(r))}`).join(', ')}.`,
        'success',
        6000,
        'Tariff updated'
      );
      close();
    } catch (err) {
      setError(err instanceof AuthoritativeApiError ? err.message : (err as any)?.message || 'Could not save. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!rows.length) return null;

  return (
    <div className="space-y-1.5" data-testid="checkout-night-tariff">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono uppercase text-slate-400 mr-1">Night-wise tariff:</span>
        {rows.map((r) =>
          editing ? (
            <label
              key={r.date}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-mono font-bold ${
                isLocked(r.date) ? 'bg-slate-100 border-slate-200 text-slate-400' : 'bg-amber-50 border-amber-300 text-slate-800'
              }`}
              title={isLocked(r.date) ? 'Only an Admin, Owner or Manager can change the rate of nights already on the stay.' : undefined}
            >
              {dd(r.date)} ₹
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                disabled={isLocked(r.date) || saving}
                value={typed[r.date] ?? String(r.rate)}
                onChange={(e) => setTyped((p) => ({ ...p, [r.date]: e.target.value }))}
                data-testid={`checkout-night-rate-${r.date}`}
                aria-label={`Rate for the night of ${dd(r.date)}`}
                className="w-20 px-1 py-0.5 rounded border border-slate-300 bg-white text-right font-mono text-[11px] disabled:bg-slate-100"
              />
              {isLocked(r.date) && <Lock className="w-3 h-3" />}
            </label>
          ) : (
            <span key={r.date} className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10.5px] font-mono font-bold text-slate-800">
              {dd(r.date)} {formatINRDecimal(r.rate)}
            </span>
          )
        )}
        {!editing && canEdit && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            data-testid="checkout-night-tariff-edit"
            className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold"
          >
            <Pencil className="w-3 h-3" /> Change tariff
          </button>
        )}
        {!editing && !canEdit && stay?.id && (isNc || isGroup) && (
          <span className="ml-auto text-[10.5px] text-slate-500">
            {isNc ? 'Complimentary (NC) stay: room nights are not charged.' : 'Group check-in: change the room rate in Edit.'}
          </span>
        )}
        {!editing && !canEdit && stay?.id && !isNc && !isGroup && (
          <span className="ml-auto inline-flex items-center gap-1 text-[10.5px] text-slate-500">
            <Lock className="w-3 h-3" /> Only an Admin, Owner or Manager can change the tariff.
          </span>
        )}
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-slate-600">
            Room total {formatINRDecimal(oldTotal)}
            {changed.length > 0 && (
              <>
                {' → '}
                <b className="text-slate-900">{formatINRDecimal(newTotal)}</b> (before GST)
              </>
            )}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 disabled:opacity-50"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || !changed.length}
              data-testid="checkout-night-tariff-save"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#15805D] hover:bg-[#116a4d] text-white font-bold disabled:opacity-50"
            >
              <Save className="w-3 h-3" /> {saving ? 'Saving…' : 'Save tariff'}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-[11px] font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
