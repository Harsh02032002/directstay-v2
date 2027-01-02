import React from 'react';
import { LogOut, Clock, CalendarPlus } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function InHouseRooms({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, inhouseBookings, onExtendStay, onLateCheckOut, setLifecycleBanner, onQuickCheckOut,
  } = model;

  return (
    <>
      {(normalizedSubTab === 'inhouse' || normalizedSubTab === 'dashboard') &&
        inhouseBookings.length > 0 && (
          <div className="bg-gradient-to-r from-[#FFFDF7] via-[#FBF4E0] to-[#FFF9EB] text-[#263449] p-4 rounded-2xl border border-[#DFC078] shadow-xs flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F5E3B8] border border-[#D4AD50] text-[color:var(--ds-accent-dark,#8B691E)] flex items-center justify-center shrink-0 font-extrabold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase tracking-wider border border-amber-300">
                    12:00 PM Daily Stay Continuation Rule Active
                  </span>
                  <span className="text-xs text-[#5A6B82] font-semibold">
                    {inhouseBookings.length} In-House Guest Bookings Monitored
                  </span>
                </div>
                <h3 className="text-sm font-extrabold text-[#263449] mt-1">
                  Open Check-Out / Daily 12:00 PM Morning Prompt: Continue Stay, Late Check-Out or Checkout
                </h3>
                <p className="text-[11px] text-[#5A6B82]">
                  Guest staying on: click <strong className="text-emerald-700">Continue / Extend</strong> to pick the new
                  check-out date and the rate for each added night. Leaving later today: click{' '}
                  <strong className="text-amber-700">Late Check-Out</strong> for the late fee. Otherwise click{' '}
                  <strong className="text-rose-700">Checkout</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {inhouseBookings.map((ib) => (
                <div
                  key={ib.id}
                  className="px-3 py-2 rounded-xl bg-white border border-[#DFC078] shadow-2xs flex items-center gap-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#263449] whitespace-nowrap">
                      Rm {ib.roomNumbers.join(', ')} • {ib.customerName}
                    </div>
                    <div className="text-[10px] text-[#5A6B82] whitespace-nowrap">
                      {ib.nights}N • Due: {formatCurrency(ib.dueAmount)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const extended = onExtendStay ? onExtendStay(ib.id, 1) : undefined;
                      // true = the old one-click +1 night ran; nothing returned = the Extend Stay box opened
                      if (extended === true) {
                        setLifecycleBanner(
                          `12:00 PM Daily Action: Extended ${ib.customerName} (Room ${ib.roomNumbers.join(
                            ', '
                          )}) by +1 Night with 5% GST.`
                        );
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3 h-3 shrink-0" />
                    <span>Continue / Extend</span>
                  </button>
                  {onLateCheckOut && (
                    <button
                      type="button"
                      onClick={() => onLateCheckOut(ib.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      title="Late Check-Out: record the leaving time and the late check-out fee (no extra night)"
                    >
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>Late Check-Out</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onQuickCheckOut(ib)}
                    data-checkout-due={String(ib.checkOutDate || '').slice(0, 10) <= getTodayIst() ? 'today' : 'later'}
                    title={String(ib.checkOutDate || '').slice(0, 10) <= getTodayIst() ? 'Check-out is due today' : `Check-out due on ${ib.checkOutDate}`}
                    className={`px-2.5 py-1.5 rounded-lg ${String(ib.checkOutDate || '').slice(0, 10) <= getTodayIst() ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-amber-400 hover:bg-amber-500 text-slate-900'} font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0`}
                  >
                    <LogOut className="w-3 h-3 shrink-0" />
                    <span>Checkout</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
    </>
  );
}
