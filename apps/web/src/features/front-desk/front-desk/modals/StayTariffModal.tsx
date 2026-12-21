import React, { useMemo, useState } from 'react';
import { CalendarPlus, Clock, Lock, X } from 'lucide-react';
import type { Booking, GuestCheckIn, HotelSettings } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import {
  addDaysYmd,
  canOverrideTariff,
  daysBetweenYmd,
  lateCheckOutPolicyOf,
  quoteLateCheckOut,
  stayNightSchedule,
  type NightRow,
} from '@directstay/shared/billing/stayTariff';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  AuthoritativeApiError,
  callAuthoritativeBillingApi,
  generateIdempotencyKey,
  publishAuthoritativeStatePatch,
} from '../../../../data/billingApi';

export type StayTariffMode = 'extend' | 'late';

const fmtDate = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : d);
const dayName = (d: string) => {
  const t = new Date(d + 'T00:00:00Z');
  return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
};
const inr = (v: number) => `₹${(Math.round(v * 100) / 100).toLocaleString('en-IN')}`;
const LATE_TIMES = ['13:00', '14:00', '16:00', '18:00'];

function errText(err: unknown): string {
  if (err instanceof AuthoritativeApiError) return err.message;
  return (err as any)?.message || 'Could not save. Check your connection and try again.';
}

/**
 * Extend Stay (new check-out date, a rate for every added night, night-wise tariff) and Late Check-Out
 * (leaving time + one fee) for an in-house guest. The server checks the room is free, keeps the same
 * booking and writes the audit log; this box only shows and sends what the desk chose.
 */
export default function StayTariffModal({
  mode,
  guest,
  booking,
  hotelSettings,
  hotelId,
  currentRole,
  initialExtraNights = 1,
  onClose,
}: {
  mode: StayTariffMode;
  guest: GuestCheckIn;
  booking?: Booking | null;
  hotelSettings?: HotelSettings | null;
  hotelId?: string;
  currentRole?: string;
  initialExtraNights?: number;
  onClose: () => void;
}) {
  const canOverride = canOverrideTariff(currentRole);
  const current = useMemo(() => stayNightSchedule(guest as any, booking as any), [guest, booking]);
  const currentCheckOut = String(guest.checkOutDate || booking?.checkOutDate || '').slice(0, 10);
  const today = getTodayIst();
  // A guest who stayed past the planned date is extended from today.
  const extendBase = currentCheckOut && currentCheckOut > today ? currentCheckOut : today;
  const [newCheckOut, setNewCheckOut] = useState(() =>
    mode === 'extend' ? addDaysYmd(extendBase, Math.max(1, initialExtraNights)) : currentCheckOut
  );
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [bulkRate, setBulkRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const lastRate = current.rows.length ? current.rows[current.rows.length - 1].rate : current.baseRate;
  const addedDays = Math.max(0, daysBetweenYmd(currentCheckOut, newCheckOut) || 0);
  const firstAdded = addDaysYmd(current.firstNight, current.nights);
  const rows: Array<NightRow & { added: boolean }> = useMemo(() => {
    const list = current.rows.map((r) => ({ ...r, added: false }));
    for (let i = 0; i < addedDays; i++) list.push({ date: addDaysYmd(firstAdded, i), rate: lastRate, added: true });
    return list.map((r) => {
      const typed = edited[r.date];
      const v = typed !== undefined && typed.trim() !== '' ? Number(typed) : r.rate;
      return { ...r, rate: Number.isFinite(v) && v >= 0 ? v : r.rate };
    });
  }, [current, addedDays, firstAdded, lastRate, edited]);
  const roomTotal = rows.reduce((s, r) => s + r.rate, 0);
  const currentTotal = current.rows.reduce((s, r) => s + r.rate, 0);

  // ---- Late check-out
  const policy = useMemo(() => lateCheckOutPolicyOf(hotelSettings as any), [hotelSettings]);
  const recordedTime = String((guest as any).lateCheckOutTime || '');
  const recordedFee = Number((guest as any).lateCheckOutCharge) || 0;
  const [lateTime, setLateTime] = useState(recordedTime || '16:00');
  const quote = quoteLateCheckOut(policy, lateTime, lastRate);
  const [feeText, setFeeText] = useState(recordedFee > 0 ? String(recordedFee) : '');
  const [reason, setReason] = useState('');
  const fee = feeText.trim() === '' ? quote.policyFee : Number(feeText);
  const isOverride = policy.enabled && feeText.trim() !== '' && Number(feeText) !== quote.policyFee;

  const publish = (res: any) =>
    publishAuthoritativeStatePatch({
      hotelId: hotelId || guest.hotelId || (hotelSettings as any)?.id,
      stateRevision: res?.stateRevision,
      mergeMode: res?.mergeMode || 'upsert',
      checkins: res?.checkins,
      bookings: res?.bookings,
      rooms: res?.rooms,
      invoices: res?.invoices,
      auditLogs: res?.auditLogs,
    });

  const saveExtend = async () => {
    setErrorMsg('');
    if (!addedDays && !Object.keys(edited).length) {
      setErrorMsg('Pick a later check-out date or change a night rate.');
      return;
    }
    const nightRates = rows
      .filter((r) => r.added || edited[r.date] !== undefined)
      .map((r) => ({ date: r.date, rate: Math.round(r.rate * 100) / 100 }));
    setSaving(true);
    try {
      const res = await callAuthoritativeBillingApi(
        '/api/billing/stays/extend',
        { hotelId: hotelId || guest.hotelId, stayId: guest.id, newCheckOutDate: newCheckOut, nightRates },
        { idempotencyKey: generateIdempotencyKey('EXT') }
      );
      publish(res);
      const due = Math.max(0, Number(res?.bill?.balance) || 0);
      showToast(
        addedDays
          ? `Stay extended to ${fmtDate(newCheckOut)} (${res?.nights} nights). Due ${inr(due)}.`
          : `Night rates saved. Due ${inr(due)}.`,
        'success',
        6000,
        addedDays ? 'Stay extended' : 'Tariff updated'
      );
      onClose();
    } catch (err) {
      setErrorMsg(errText(err));
    } finally {
      setSaving(false);
    }
  };

  const saveLate = async (remove = false) => {
    setErrorMsg('');
    if (!remove && quote.minutesLate <= 0) {
      setErrorMsg(`Pick a time after the hotel's check-out time (${policy.standardLabel}).`);
      return;
    }
    if (!remove && (!Number.isFinite(fee) || fee < 0)) {
      setErrorMsg('Enter a valid late check-out fee.');
      return;
    }
    setSaving(true);
    try {
      const res = await callAuthoritativeBillingApi(
        '/api/billing/stays/late-checkout',
        {
          hotelId: hotelId || guest.hotelId,
          stayId: guest.id,
          checkOutTime: lateTime,
          ...(remove ? { remove: true } : feeText.trim() !== '' ? { charge: Number(feeText) } : {}),
          reason: reason.trim() || undefined,
        },
        { idempotencyKey: generateIdempotencyKey('LCO') }
      );
      publish(res);
      const due = Math.max(0, Number(res?.bill?.balance) || 0);
      showToast(
        remove
          ? `Late check-out removed. Due ${inr(due)}.`
          : `Late check-out at ${res?.lateCheckOut?.label || lateTime}: fee ${inr(Number(res?.lateCheckOut?.charge) || 0)}. Due ${inr(due)}.`,
        'success',
        6000,
        'Late check-out'
      );
      onClose();
    } catch (err) {
      setErrorMsg(errText(err));
    } finally {
      setSaving(false);
    }
  };

  const policyText = !policy.enabled
    ? `No automatic late check-out rule is set. Enter the fee. (Settings → Policies → Late Check-Out)`
    : policy.mode === 'hourly'
    ? `Hotel rule: ${inr(policy.hourlyRate)} per hour after ${policy.standardLabel}.`
    : policy.mode === 'fixed'
    ? `Hotel rule: flat ${inr(policy.fixedRate)} after ${policy.standardLabel}.`
    : `Hotel rule: ${policy.percentOfRate}% of the night rate after ${policy.standardLabel}.`;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl border border-luxury-brown-200">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-luxury-brown-100">
          <div>
            <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
              {mode === 'extend' ? <CalendarPlus className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-amber-600" />}
              {mode === 'extend' ? 'Continue / Extend Stay' : 'Late Check-Out'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {guest.guestName} · Room {guest.roomNumber} · Check-in {fmtDate(String(guest.checkInDate || '').slice(0, 10))} · Check-out{' '}
              {fmtDate(currentCheckOut)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {mode === 'extend' ? (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="ext-checkout" className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                    New check-out date
                  </label>
                  <input
                    id="ext-checkout"
                    type="date"
                    min={currentCheckOut}
                    value={newCheckOut}
                    onChange={(e) => setNewCheckOut(e.target.value || currentCheckOut)}
                    className="px-3 py-2 border border-luxury-brown-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[1, 2, 3].map((nn) => (
                    <button
                      key={nn}
                      type="button"
                      onClick={() => setNewCheckOut(addDaysYmd(extendBase, nn))}
                      className="px-2.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold cursor-pointer"
                    >
                      +{nn} night{nn > 1 ? 's' : ''}
                    </button>
                  ))}
                </div>
              </div>

              {addedDays > 0 && (
                <div className="flex flex-wrap items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <label htmlFor="ext-bulk">Rate for all added nights (₹):</label>
                  <input
                    id="ext-bulk"
                    type="number"
                    min={0}
                    step="any"
                    value={bulkRate}
                    placeholder={String(lastRate)}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBulkRate(v);
                      setEdited((prev) => {
                        const next = { ...prev };
                        rows.filter((r) => r.added).forEach((r) => {
                          if (v.trim() === '') delete next[r.date];
                          else next[r.date] = v;
                        });
                        return next;
                      });
                    }}
                    className="w-28 px-2 py-1 border border-emerald-300 rounded-lg bg-white font-mono font-bold"
                  />
                  <span className="text-emerald-800">Blank = same as last night ({inr(lastRate)}).</span>
                </div>
              )}

              <div>
                <p className="text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">Night-wise room tariff</p>
                <div className="border border-luxury-brown-100 rounded-xl overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-[#FFFDF7] text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-3 py-2">Night</th>
                        <th className="text-left px-3 py-2"></th>
                        <th className="text-right px-3 py-2">Rate (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const locked = !r.added && !canOverride;
                        return (
                          <tr key={r.date} className={`border-t border-luxury-brown-50 ${r.added ? 'bg-emerald-50/60' : ''}`}>
                            <td className="px-3 py-1.5 font-mono font-bold text-[#263449]">
                              {fmtDate(r.date)} <span className="text-slate-400 font-normal">{dayName(r.date)}</span>
                            </td>
                            <td className="px-3 py-1.5">
                              {r.added ? (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">Added</span>
                              ) : locked ? (
                                <span className="inline-flex items-center gap-1 text-slate-400" title="Only an Admin, Owner or Manager can change a night already on the stay">
                                  <Lock className="w-3 h-3" /> agreed
                                </span>
                              ) : null}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label={`Rate for the night of ${fmtDate(r.date)}`}
                                disabled={locked}
                                value={edited[r.date] ?? String(r.rate)}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setEdited((prev) => ({ ...prev, [r.date]: v }));
                                }}
                                className="w-28 px-2 py-1 border border-luxury-brown-200 rounded-lg text-right font-mono font-bold disabled:bg-slate-50 disabled:text-slate-500"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-[#FFFDF7]">
                      <tr className="border-t border-luxury-brown-100 font-bold text-[#263449]">
                        <td className="px-3 py-2" colSpan={2}>
                          Room tariff, {rows.length} night{rows.length === 1 ? '' : 's'} (before tax)
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{inr(roomTotal)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-slate-500 mt-1.5">
                  Was {inr(currentTotal)} for {current.nights} night{current.nights === 1 ? '' : 's'}. Same booking, same guest and payments.
                  GST, advance and payments are applied on the bill.
                  {!canOverride && ' Nights already on the stay can be changed by an Admin, Owner or Manager.'}
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900">{policyText}</p>
              {recordedFee > 0 && (
                <p className="text-slate-600">
                  Already recorded: <b>{recordedTime || '—'}</b> · <b>{inr(recordedFee)}</b>
                </p>
              )}
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="late-time" className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                    Guest leaves at
                  </label>
                  <input
                    id="late-time"
                    type="time"
                    value={lateTime}
                    onChange={(e) => setLateTime(e.target.value)}
                    className="px-3 py-2 border border-luxury-brown-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {LATE_TIMES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLateTime(t)}
                      className={`px-2.5 py-2 rounded-lg border font-bold cursor-pointer ${lateTime === t ? 'bg-amber-600 text-white border-amber-600' : 'bg-white border-amber-300 text-amber-800'}`}
                    >
                      {quoteLateCheckOut(policy, t, lastRate).actualLabel}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-slate-600">
                Hotel check-out time {policy.standardLabel}
                {quote.minutesLate > 0 ? ` · ${quote.hoursLate} hour${quote.hoursLate === 1 ? '' : 's'} late` : ' · not late'}
                {policy.enabled && quote.minutesLate > 0 ? ` · policy fee ${inr(quote.policyFee)}` : ''}
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="late-fee" className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                    Late check-out fee (₹)
                  </label>
                  <input
                    id="late-fee"
                    type="number"
                    min={0}
                    step="any"
                    value={feeText}
                    placeholder={policy.enabled ? String(quote.policyFee) : 'e.g. 1000'}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => setFeeText(e.target.value)}
                    className="w-32 px-3 py-2 border border-luxury-brown-200 rounded-xl font-mono font-bold"
                  />
                </div>
                {isOverride && (
                  <div className="flex-1 min-w-[180px]">
                    <label htmlFor="late-reason" className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                      Reason for a different fee
                    </label>
                    <input
                      id="late-reason"
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. regular guest"
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl"
                    />
                  </div>
                )}
              </div>
              {isOverride && !canOverride && (
                <p className="text-rose-700">Only an Admin, Owner or Manager can change the policy fee.</p>
              )}
              <p className="text-slate-500">
                This adds one "Late Check-Out Charges" line to the bill. No extra night is added, and the room stays occupied until you press
                Check-Out.
              </p>
            </>
          )}

          {errorMsg && <p className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 font-bold">{errorMsg}</p>}
        </div>

        <div className="flex flex-wrap justify-end gap-2 p-4 border-t border-luxury-brown-100">
          {mode === 'late' && recordedFee > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => saveLate(true)}
              className="mr-auto px-3 py-2 rounded-xl border border-rose-300 text-rose-700 font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              Remove late check-out
            </button>
          )}
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-xs cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => (mode === 'extend' ? saveExtend() : saveLate(false))}
            className={`px-4 py-2 rounded-xl text-white font-bold text-xs cursor-pointer disabled:opacity-50 ${mode === 'extend' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'}`}
          >
            {saving ? 'Saving…' : mode === 'extend' ? (addedDays ? `Extend to ${fmtDate(newCheckOut)}` : 'Save night rates') : `Save late check-out${Number.isFinite(fee) && fee > 0 ? ` (${inr(fee)})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}
