import React from 'react';
import { SLOT_LABEL, type BanquetSlot } from '@directstay/shared/banquet/banquet';

const EVENT_TYPES = ['Wedding', 'Reception', 'Birthday', 'Engagement', 'Meeting / Conference', 'Party', 'Other'];
const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const input = 'w-full px-3 py-2 border border-[#DCE3EC] rounded-lg text-xs bg-white';
const chip = (on: boolean) =>
  `px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
    on ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[color:var(--ds-accent,#C49A3A)]' : 'bg-white text-[#263449] border-[#DCE3EC]'
  }`;

/**
 * Banquet hall for an Event / Banquet booking, inside the check-in / reservation form.
 * The event date is the check-in date. Hall rent and food become two lines on the room bill.
 */
export default function EventBanquetHallPanel({ model }: { model: any }) {
  const {
    hallOn, setHallOn, hallId, setHallId, hallEventType, setHallEventType, hallSlot, setHallSlot, hallStart,
    setHallStart, hallEnd, setHallEnd, hallGuests, setHallGuests, hallFoc, setHallFoc, hallPlate, setHallPlate,
    hallMenu, setHallMenu, keptBanquetServices, eventHalls, hallObj, hallHours, hallFoodPax, hallPlateRate,
    hallRentVal, hallFoodVal, hallStatusOf, editingCheckIn, checkInDate,
  } = model;

  if (editingCheckIn) return null;
  if (Array.isArray(keptBanquetServices) && keptBanquetServices.length > 0) {
    return (
      <div className="md:col-span-2 text-[11px] text-[#263449] bg-white rounded-lg border border-[#DCE3EC] p-2.5" data-testid="banquet-kept">
        <b>Hall booked with this reservation:</b>{' '}
        {keptBanquetServices.map((l: any) => `${l.serviceName} ${inr(l.amount)}`).join(' • ')} (on the room bill)
      </div>
    );
  }

  return (
    <div className="md:col-span-2 space-y-2.5" data-testid="banquet-hall-panel">
      <label className="flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer select-none">
        <input type="checkbox" checked={!!hallOn} onChange={e => setHallOn(e.target.checked)} data-testid="banquet-hall-toggle" />
        Book banquet hall for this event
      </label>
      {hallOn &&
        (eventHalls.length === 0 ? (
          <div className="text-[11px] text-rose-700">No banquet halls added yet. Add them in Property Setup → Banquet Halls.</div>
        ) : (
          <div className="space-y-2.5 bg-white rounded-xl border border-[#DCE3EC] p-3">
            <div className="text-[11px] text-slate-500">
              Event date = check-in date ({String(checkInDate || '').split('-').reverse().join('-')}). Hall rent and food are added to this
              guest's room bill; GST and advance are taken in this same form.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EVENT_TYPES.map(t => (
                <button key={t} type="button" className={chip(hallEventType === t)} onClick={() => setHallEventType(t)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              {(['full', 'half', 'hourly'] as BanquetSlot[]).map(sl => (
                <button key={sl} type="button" className={chip(hallSlot === sl)} onClick={() => setHallSlot(sl)} data-slot={sl}>
                  {SLOT_LABEL[sl]}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {hallSlot !== 'full' && (
                <>
                  <div>
                    <label className="text-[11px] font-bold text-[#263449] block">From (HH:MM)</label>
                    <input className={input} value={hallStart} onChange={e => setHallStart(e.target.value)} placeholder="10:00" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#263449] block">To (HH:MM)</label>
                    <input className={input} value={hallEnd} onChange={e => setHallEnd(e.target.value)} placeholder="16:00" />
                  </div>
                </>
              )}
              <div>
                <label className="text-[11px] font-bold text-[#263449] block">Guests (persons) *</label>
                <input className={input} type="number" min={0} value={hallGuests} onChange={e => setHallGuests(e.target.value)} placeholder="150" data-field="hallGuests" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#263449] block">FOC (free) guests</label>
                <input className={input} type="number" min={0} value={hallFoc} onChange={e => setHallFoc(e.target.value)} placeholder="0" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {eventHalls.map((h: any) => {
                const hs = hallStatusOf(h);
                const on = hallId === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    disabled={!hs.ok}
                    onClick={() => {
                      setHallId(h.id);
                      if (!hallPlate && h.perPlateRate > 0) setHallPlate(String(h.perPlateRate));
                    }}
                    className={`text-left p-2.5 rounded-lg border ${on ? 'border-2 border-[color:var(--ds-accent,#C49A3A)] bg-amber-50/40' : 'border-[#DCE3EC] bg-white'} ${
                      hs.ok ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                    data-hall={h.id}
                  >
                    <div className="text-xs font-bold text-[#263449]">
                      {h.name} • up to {h.capacity} guests
                    </div>
                    <div className={`text-[11px] ${hs.ok ? 'text-slate-500' : 'text-rose-700'}`}>
                      {hs.ok ? `${SLOT_LABEL[hallSlot as BanquetSlot]} rent ${inr(hs.price)} • Plate ${inr(h.perPlateRate)}` : hs.why}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-bold text-[#263449] block">Plate rate (₹)</label>
                <input className={input} type="number" min={0} value={hallPlate} onChange={e => setHallPlate(e.target.value)} placeholder="0" data-field="hallPlate" />
              </div>
              <div className="md:col-span-2">
                <label className="text-[11px] font-bold text-[#263449] block">Menu (optional)</label>
                <input className={input} value={hallMenu} onChange={e => setHallMenu(e.target.value)} placeholder="Veg buffet, 2 sweets" />
              </div>
            </div>
            {hallObj && (
              <div className="text-[11.5px] text-[#263449] bg-[#F4F6F9] rounded-lg p-2.5 space-y-0.5" data-testid="banquet-hall-bill">
                <div>
                  Hall rent ({SLOT_LABEL[hallSlot as BanquetSlot]}
                  {hallSlot === 'hourly' ? `, ${hallHours} hr` : ''}): <b>{inr(hallRentVal)}</b>
                </div>
                <div>
                  Food: {hallFoodPax} × {inr(hallPlateRate)} = <b>{inr(hallFoodVal)}</b>
                </div>
                <div className="text-[10.5px] text-slate-500">Both lines are added to the room bill below.</div>
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
