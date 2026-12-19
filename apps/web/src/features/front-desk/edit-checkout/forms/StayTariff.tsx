import React from 'react';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';

export default function StayTariff({ model }: { model: EditCheckoutModel }) {
  const {
    editCheckInDate, setEditCheckInDate, editCheckOutDate, setEditCheckOutDate, guest,
    editCheckInTime, setEditCheckInTime, editCheckOutTime, setEditCheckOutTime, editRoomRateInput,
    setEditRoomRateInput, setEditRoomRate, editDiscount, setEditDiscount, editGstMode, liveCalc,
    setEditGstMode, hotelSettings, editRoomRate, editNights, setEditNights,
  } = model;

  return (
    <>
          {/* Top Stay & Tariff Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 bg-[#FAF7F2] p-4 rounded-xl border border-luxury-brown-200">
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-800 block">
                Check-In Date &amp; Time *
              </label>
              <input
                type="date"
                value={editCheckInDate}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setEditCheckInDate(e.target.value)}
                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-950"
              />
              <input
                type="time"
                aria-label="Check-in time"
                value={editCheckInTime}
                onChange={(e) => setEditCheckInTime(e.target.value)}
                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-950"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-800 block">
                Check-Out Date &amp; Time *
              </label>
              <input
                type="date"
                min={editCheckInDate}
                value={editCheckOutDate}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setEditCheckOutDate(e.target.value)}
                className="w-full px-3 py-2 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-950"
              />
              <input
                type="time"
                aria-label="Check-out time"
                value={editCheckOutTime}
                onChange={(e) => setEditCheckOutTime(e.target.value)}
                className="w-full px-3 py-2 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-950"
              />
            </div>

            {!guest.isGroupCheckIn && (
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-800 block">
                  Room Tariff / Night (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={editRoomRateInput}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setEditRoomRateInput(raw);
                    const parsed = parseFloat(raw);
                    setEditRoomRate(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
                  }}
                  className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-800 block">
                Billable Nights{' '}
                {editNights > 0 ? (
                  <button
                    type="button"
                    onClick={() => setEditNights(0)}
                    className="normal-case text-sky-700 underline"
                  >
                    reset to auto ({liveCalc.autoNights})
                  </button>
                ) : (
                  <span className="normal-case text-slate-500">(auto)</span>
                )}
              </label>
              <input
                type="number"
                min={1}
                max={366}
                aria-label="Billable nights"
                value={liveCalc.nights}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => {
                  const n = Math.floor(Number(e.target.value));
                  if (Number.isFinite(n) && n >= 1 && n <= 366) setEditNights(n);
                }}
                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase font-bold text-rose-800 block">
                Discount / Adjustment (₹)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={editDiscount || ''}
                placeholder="0"
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setEditDiscount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 border border-rose-200 rounded-lg text-xs font-mono font-bold bg-white text-rose-800"
              />
            </div>
          </div>

          {/* GST Billing Mode: Non-GST (0%), GST Extra, Including GST */}
          <div className="p-4 rounded-xl border border-luxury-brown-200 bg-[#FFFDF7] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 block">
                GST Billing Mode *
              </label>
              <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${
                editGstMode === 'non_gst'
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : editGstMode === 'including_gst'
                  ? 'bg-blue-100 text-blue-900 border-blue-300'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-300'
              }`}>
                {editGstMode === 'non_gst' ? 'Non-GST (0% Bill of Supply)' : editGstMode === 'including_gst' ? `Including GST (${liveCalc.gstRate}%)` : `GST Extra (+${liveCalc.gstRate}%)`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditGstMode('non_gst')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  editGstMode === 'non_gst'
                    ? 'bg-amber-100 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">1. Non-GST (0%)</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Bill of Supply • No Tax</div>
              </button>
              <button
                type="button"
                onClick={() => setEditGstMode('gst_extra')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  editGstMode === 'gst_extra'
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">2. GST Extra (+{Number(hotelSettings?.defaultGstRate ?? 5)}%)</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Rate + GST Added on Top</div>
              </button>
              <button
                type="button"
                onClick={() => setEditGstMode('including_gst')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  editGstMode === 'including_gst'
                    ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">3. Including GST ({Number(hotelSettings?.defaultGstRate ?? 5)}%)</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Tariff Includes GST (Net ₹{editRoomRate})</div>
              </button>
            </div>
          </div>
    </>
  );
}
