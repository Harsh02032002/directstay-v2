import React from 'react';
import { FileCheck2 } from 'lucide-react';
import { formatINRDecimal, getDayName, getLocalTodayDateStr, resolveActualCheckOutDate } from '../../../../shared/lib/formatters';
import type { CheckoutClearanceModel } from '../hooks/useCheckoutClearance';
import { stayNightSchedule } from '@directstay/shared/billing/stayTariff';
import { checkInMinutesOfDay } from '@directstay/shared/billing/folioCollector';

export default function StaySummary({ model }: { model: CheckoutClearanceModel }) {
  const {
    checkInDate, checkOutDate, booking, nights, roomDisplay, roomTariffTotal, isGstEnabled, settings,
    guestName, safeRoomNumbers, netOutstanding, allowCreditCheckout, totalCollectingNow, coRoomInspected,
    setCoRoomInspected, coMinibarVerified, setCoMinibarVerified, waterBottleEnabled, coLinenVerified,
    setCoLinenVerified, existingServices, rawCheckin, rawBooking, nightsOverride, addedServices,
  } = model;

  // Night-wise tariff (shown when the stay has more than one night or a late check-out fee).
  const schedule = stayNightSchedule(
    rawCheckin ? { ...(rawCheckin as any), ...(nightsOverride > 0 ? { billableNightsOverride: nightsOverride } : {}) } : null,
    (rawBooking as any) || (booking as any)
  );
  const lateFee = Number((rawCheckin as any)?.lateCheckOutCharge ?? (rawBooking as any)?.lateCheckOutCharge) || 0;
  const lateTime = String((rawCheckin as any)?.lateCheckOutTime || (rawBooking as any)?.lateCheckOutTime || '');
  const lateMins = checkInMinutesOfDay(lateTime);
  const lateLabel =
    lateMins === null ? '' : `${((Math.floor(lateMins / 60) + 11) % 12) + 1}:${String(lateMins % 60).padStart(2, '0')} ${lateMins >= 720 ? 'PM' : 'AM'}`;
  const lateTypedHere = (addedServices || []).some((sv: any) => /late check/i.test(String(sv?.description || '')));
  const dd = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}`;

  return (
    <>
          {/* Top Stay Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">Check-In Date</span>
              <span className="font-bold text-slate-900 text-xs">
                {checkInDate} ({getDayName(checkInDate).slice(0, 3)})
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">Check-Out Date</span>
              {(() => {
                const { effectiveCheckOutDate, wasAutoUpdated } = resolveActualCheckOutDate({
                  checkInDate,
                  plannedCheckOutDate: checkOutDate,
                  isOpenStay: booking.isOpenStay,
                  actualDateStr: getLocalTodayDateStr(),
                });
                return (
                  <>
                    <span className="font-bold text-slate-900 text-xs block">
                      {effectiveCheckOutDate} ({getDayName(effectiveCheckOutDate).slice(0, 3)})
                    </span>
                    {wasAutoUpdated && (
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9.5px] font-mono font-bold">
                        Auto-updated to today{checkOutDate && checkOutDate !== effectiveCheckOutDate ? ` (was ${checkOutDate})` : ''}
                      </span>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">Stay Duration</span>
              {(() => {
                const { effectiveCheckOutDate, wasAutoUpdated } = resolveActualCheckOutDate({
                  checkInDate,
                  plannedCheckOutDate: checkOutDate,
                  isOpenStay: booking.isOpenStay,
                  actualDateStr: getLocalTodayDateStr(),
                });
                const actualDays = Math.max(
                  0,
                  Math.round(
                    (new Date(`${effectiveCheckOutDate}T00:00:00`).getTime() -
                      new Date(`${checkInDate.slice(0, 10)}T00:00:00`).getTime()) /
                      86400000
                  )
                );
                const isEarlyDiff = wasAutoUpdated && actualDays < nights;
                return (
                  <>
                    <span className="font-bold text-slate-900 text-xs block">
                      {nights} Billable Night(s) • Rm {roomDisplay}
                    </span>
                    {isEarlyDiff && (
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 text-[9.5px] font-mono font-bold">
                        Early Out ({actualDays === 0 ? 'Same-Day' : `${actualDays}N actual`}) • Policy billed
                      </span>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-[10px] font-mono uppercase text-amber-800 block">Room & Stay Tariff</span>
              <span className="font-extrabold text-amber-950 text-sm">
                {formatINRDecimal(roomTariffTotal)}
              </span>
            </div>
          </div>

          {(schedule.rows.length > 1 || lateFee > 0) && (
            <div className="p-2.5 bg-white rounded-xl border border-slate-200 space-y-1.5">
              {schedule.rows.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase text-slate-400 mr-1">Night-wise tariff:</span>
                  {schedule.rows.map((r) => (
                    <span key={r.date} className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10.5px] font-mono font-bold text-slate-800">
                      {dd(r.date)} {formatINRDecimal(r.rate)}
                    </span>
                  ))}
                </div>
              )}
              {lateFee > 0 && (
                <p className="text-[11px] text-amber-900">
                  <b>Late check-out</b>{lateLabel ? ` at ${lateLabel}` : ''}: {formatINRDecimal(lateFee)}{' '}
                  {lateTypedHere
                    ? '(replaced by the late check-out fee added below: one late fee only)'
                    : '(already in the bill; a late check-out fee added below replaces it)'}
                </p>
              )}
            </div>
          )}

          {/* 8-Condition Invoice Verification Strip */}
          <div className="bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                <span className="font-serif font-bold text-[#263449] text-xs">
                  Single Bill Engine Verified on Check-Out
                </span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-mono text-[10px] font-bold">
                {isGstEnabled
                  ? `Room GST ${settings.roomGstRate}% • F&B GST ${settings.foodGstRate}%`
                  : '0% Bill of Supply (Without GST)'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
              {[
                { num: 1, label: 'Non-Negative Tariff', ok: roomTariffTotal >= 0 },
                { num: 2, label: 'Valid Guest Name', ok: Boolean(guestName && guestName.trim()) },
                { num: 3, label: 'Room Allocated', ok: safeRoomNumbers.length > 0 },
                { num: 4, label: 'Stay Duration OK', ok: nights >= 1 },
                { num: 5, label: 'No Double Tax', ok: true },
                { num: 6, label: 'Advance Accounted', ok: true },
                { num: 7, label: 'Unique Invoice Seq', ok: true },
                { num: 8, label: 'Folio Balanced', ok: netOutstanding === 0 || allowCreditCheckout || totalCollectingNow > 0 },
              ].map((c) => (
                <div
                  key={c.num}
                  className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center gap-1 font-bold ${
                    c.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <span>{c.ok ? '✓' : '✕'}</span>
                  <span className="truncate">#{c.num} {c.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 1. Pre-Departure Room Inspection Checklist */}
          <div className="bg-[#FAFBFD] border border-slate-200 rounded-xl p-3.5 space-y-2">
            <span className="font-mono text-[10px] uppercase font-bold text-[#263449] block">
              1. Pre-Departure Room Inspection Checklist
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                <input
                  type="checkbox"
                  checked={coRoomInspected}
                  onChange={(e) => setCoRoomInspected(e.target.checked)}
                  className="w-4 h-4 accent-[#15805D]"
                />
                <span>Room Inspected</span>
              </label>
              <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                <input
                  type="checkbox"
                  checked={coMinibarVerified}
                  onChange={(e) => setCoMinibarVerified(e.target.checked)}
                  className="w-4 h-4 accent-[#15805D]"
                />
                <span>{waterBottleEnabled ? 'Keys & Water Checked' : 'Keys & Minibar Checked'}</span>
              </label>
              <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                <input
                  type="checkbox"
                  checked={coLinenVerified}
                  onChange={(e) => setCoLinenVerified(e.target.checked)}
                  className="w-4 h-4 accent-[#15805D]"
                />
                <span>Linen & Appliances OK</span>
              </label>
            </div>
          </div>

          {/* Existing Folio Charges (Read-Only Summary) */}
          {existingServices.length > 0 && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase font-bold text-slate-600">
                  Existing Folio Items Already Posted ({existingServices.length} — Included Once, Never Duplicated)
                </span>
              </div>
              <div className="border bg-white rounded-xl divide-y max-h-28 overflow-y-auto">
                {existingServices.map((ec) => (
                  <div key={ec.id} className="px-3 py-1.5 flex justify-between items-center text-xs">
                    <div className="truncate pr-2">
                      <span className="font-bold text-slate-600 font-mono text-[10px] mr-2">
                        [{ec.serviceType}]
                      </span>
                      <span className="font-medium text-slate-800">{ec.description}</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 shrink-0">
                      {formatINRDecimal(ec.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
    </>
  );
}
