import React from 'react';
import { Contact, Users, Sparkles, UserCheck, Building } from 'lucide-react';
import { formatDdmmyyyy } from '../utils/checkInDates';
import type { ScreenModel } from '../types';

export default function CheckInSidebar({ model }: { model: ScreenModel }) {
  const {
    bookingCategory, guestName, mobile, checkInDate, checkOutDate, stayNights, checkInMode, groupRooms,
    secondaryGuests, adults, children, selectedRoomNumber, roomType, effectiveRoomChargesTotal,
    applyExtraPersonCharge, extraPersonQty, effectiveExtraPaxRate, effectiveExtraPaxNights,
    effectiveExtraPersonChargesTotal, hasExtraBed, activeSelectedRoomObj, singleExtraCalc,
    effectiveExtraBedTotal, editingCheckIn, chargeableWaterBottles, chargeableWaterTotal,
    effectiveChargeableWaterRate, otherCharges, servicesTotal, customAddonTotal, earlyCheckInCharge,
    existingStayFolioSubtotal, totalEffectiveDiscount, gstPercent, gstTax, finalAmount, advanceAmount,
    effectiveDeskReceivedNow, balanceAmount, handleSelectBookingCategory, hallOnly,
    hallObj, hallDays, hallEndDate, hallGuests, hallQuote, hallAdvanceValue, hallNc, groupName,
  } = model;
  const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
  const hallTotal = Number(hallQuote?.total) || 0;
  const hallPaid = Number(hallAdvanceValue) || 0;
  const hallPending = Math.max(0, Math.round((hallTotal - hallPaid) * 100) / 100);

  return (
    <>
                <div className="space-y-4 lg:sticky lg:top-4 no-print bg-transparent">
                  {/* CARD 1 (hall only): LIVE GUEST PREVIEW for the hall bill */}
                  {hallOnly && (
                  <div className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs overflow-hidden" data-testid="hall-guest-preview">
                    <div className="px-4 py-3 bg-[#F4F6F9] border-b border-[#DCE3EC]/80 flex items-center justify-between">
                      <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#263449] flex items-center gap-1.5">
                        <Contact className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> GUEST PREVIEW
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50 text-[9px] font-mono font-extrabold uppercase">
                        HALL ONLY
                      </span>
                    </div>
                    <div className="p-4 space-y-3 text-xs">
                      <div>
                        <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                          PRIMARY GUEST / NAME
                        </span>
                        <p className={`text-sm font-serif font-bold mt-0.5 ${guestName.trim() ? 'text-[#263449]' : 'text-slate-400 italic'}`}>
                          {guestName.trim() || 'Not entered yet'}
                        </p>
                        {mobile.trim() && <span className="text-[11px] font-mono text-slate-600 block">{mobile}</span>}
                      </div>
                      <div className="space-y-1.5 pt-2 border-t border-[#DCE3EC] font-mono text-[11px]">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Event:</span>
                          <strong className="text-[#263449] text-right truncate max-w-[160px]">{String(groupName || '').trim() || '—'}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Dates:</span>
                          <strong className="text-[#263449] text-right">
                            {hallDays > 1
                              ? `${formatDdmmyyyy(checkInDate)} → ${formatDdmmyyyy(hallEndDate)}`
                              : formatDdmmyyyy(checkInDate)}
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Duration:</span>
                          <strong className="text-[#263449]">{hallDays} day{hallDays === 1 ? '' : 's'}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Guests (Pax):</span>
                          <strong className="text-[#263449]">{Number(hallGuests) || 0}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Hall:</span>
                          <strong className="text-[#263449] text-right truncate max-w-[160px]">{hallObj?.name || 'Not selected'}</strong>
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-[#DCE3EC] space-y-1.5 font-mono text-[11px]">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>Hall Rent:</span>
                          <strong className="text-[#263449]">{inr(hallQuote?.hallRent)}</strong>
                        </div>
                        {(Number(hallQuote?.foodAmount) || 0) > 0 && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Food:</span>
                            <strong className="text-[#263449]">{inr(hallQuote?.foodAmount)}</strong>
                          </div>
                        )}
                        {(hallQuote?.extraCharges || []).reduce((x: number, c: any) => x + (Number(c.amount) || 0), 0) > 0 && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Add-ons / Custom:</span>
                            <strong className="text-[#263449]">
                              {inr((hallQuote?.extraCharges || []).reduce((x: number, c: any) => x + (Number(c.amount) || 0), 0))}
                            </strong>
                          </div>
                        )}
                        {(Number(hallQuote?.discount) || 0) > 0 && (
                          <div className="flex items-center justify-between text-rose-700">
                            <span>{hallNc ? 'NC (Complimentary):' : 'Discount / Adj.:'}</span>
                            <strong>− {inr(hallQuote?.discount)}</strong>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-slate-600">
                          <span>GST ({Number(hallQuote?.rate) || 0}%):</span>
                          <strong className="text-[#263449]">{inr(hallQuote?.gstAmount)}</strong>
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-[#DCE3EC]">
                          <span className="text-xs font-bold text-[#263449]">Final Settlement:</span>
                          <strong className="text-base font-extrabold text-[color:var(--ds-accent-dark,#8B691E)]">{inr(hallTotal)}</strong>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-emerald-700 font-semibold">Paid: {inr(hallPaid)}</span>
                          <span className={hallPending > 0 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {hallPending > 0 ? `Pending: ${inr(hallPending)}` : 'SETTLED'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  )}

                  {/* CARD 1: LIVE GUEST PREVIEW */}
                  {!hallOnly && (
                  <div className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs overflow-hidden">
                    <div className="px-4 py-3 bg-[#F4F6F9] border-b border-[#DCE3EC]/80 flex items-center justify-between">
                      <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#263449] flex items-center gap-1.5">
                        <Contact className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> GUEST PREVIEW
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50 text-[9px] font-mono font-extrabold uppercase">
                        {bookingCategory === 'event' ? 'EVENT' : bookingCategory.toUpperCase()}
                      </span>
                    </div>

                    <div className="p-4 space-y-3 text-xs">
                      <div>
                        <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                          PRIMARY GUEST / NAME
                        </span>
                        <p className={`text-sm font-serif font-bold mt-0.5 ${guestName.trim() ? 'text-[#263449]' : 'text-slate-400 italic'}`}>
                          {guestName.trim() || 'Not entered yet'}
                        </p>
                        {mobile.trim() && (
                          <span className="text-[11px] font-mono text-slate-600 block">{mobile}</span>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-[#DCE3EC] font-mono text-[11px]">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Dates:</span>
                          <strong className="text-[#263449] text-right">
                            {formatDdmmyyyy(checkInDate)} → {formatDdmmyyyy(checkOutDate)}
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Duration:</span>
                          <strong className="text-[#263449]">
                            {stayNights} night{stayNights === 1 ? '' : 's'}
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Guests (Pax):</span>
                          <strong className="text-[#263449] text-right">
                            {checkInMode === 'group'
                              ? `${groupRooms.reduce((s, r) => s + (Number(r.adults) || 0), 0)} Adult, ${groupRooms.reduce((s, r) => s + (Number(r.children) || 0), 0)} Child${secondaryGuests.length > 0 ? ` (+${secondaryGuests.length} Extra)` : ''}`
                              : `${Number(adults) || 0} Adult, ${Number(children) || 0} Child${secondaryGuests.length > 0 ? ` (+${secondaryGuests.length} Extra)` : ''}`}
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Room(s):</span>
                          <strong className="text-[#263449] text-right truncate max-w-[140px]">
                            {checkInMode === 'group'
                              ? groupRooms.length > 0
                                ? `${groupRooms.length} Rm (${groupRooms.map(r => r.roomNumber).join(', ')})`
                                : 'Not selected'
                              : selectedRoomNumber
                              ? `Rm ${selectedRoomNumber} (${roomType || 'Std'})`
                              : 'Not selected'}
                          </strong>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#DCE3EC] space-y-1.5 font-mono text-[11px]">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>Room Tariff:</span>
                          <strong className="text-[#263449]">
                            ₹{effectiveRoomChargesTotal.toLocaleString('en-IN')}
                          </strong>
                        </div>

                        {applyExtraPersonCharge && (
                          <div className="flex items-center justify-between text-[color:var(--ds-accent-dark,#8B691E)]">
                            <span className="truncate pr-1">
                              Extra Person ({Math.max(1, Number(extraPersonQty) || 1)}×₹{effectiveExtraPaxRate}×{effectiveExtraPaxNights}N):
                            </span>
                            <strong className="shrink-0">
                              ₹{effectiveExtraPersonChargesTotal.toLocaleString('en-IN')}
                            </strong>
                          </div>
                        )}

                        {((checkInMode === 'single' && hasExtraBed && activeSelectedRoomObj?.allowExtraBed !== false) ||
                          (checkInMode === 'group' && groupRooms.some(g => g.hasExtraBed))) && (
                          <div className="flex items-center justify-between text-amber-800">
                            <span className="truncate pr-1">
                              Extra Bed/Mattress
                              {checkInMode === 'single'
                                ? ` (${singleExtraCalc.extraBedQty}×₹${singleExtraCalc.extraBedRate}×${singleExtraCalc.extraBedNights}N)`
                                : ''}
                              :
                            </span>
                            <strong className="shrink-0">
                              ₹{effectiveExtraBedTotal.toLocaleString('en-IN')}
                            </strong>
                          </div>
                        )}

                        {!editingCheckIn && chargeableWaterBottles > 0 && chargeableWaterTotal > 0 && (
                          <div className="flex items-center justify-between text-sky-800">
                            <span>Water Bottles ({chargeableWaterBottles} × ₹{effectiveChargeableWaterRate}):</span>
                            <strong>₹{chargeableWaterTotal.toLocaleString('en-IN')}</strong>
                          </div>
                        )}

                        {(otherCharges + servicesTotal + customAddonTotal + earlyCheckInCharge + existingStayFolioSubtotal) > 0 && (
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Add-ons / Folio:</span>
                            <strong className="text-[#263449]">
                              ₹{(otherCharges + servicesTotal + customAddonTotal + earlyCheckInCharge + existingStayFolioSubtotal).toLocaleString('en-IN')}
                            </strong>
                          </div>
                        )}

                        {totalEffectiveDiscount > 0 && (
                          <div className="flex items-center justify-between text-rose-700">
                            <span>Discount / Adj.:</span>
                            <strong>− ₹{totalEffectiveDiscount.toLocaleString('en-IN')}</strong>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-slate-600">
                          <span>GST ({gstPercent}%):</span>
                          <strong className="text-[#263449]">₹{gstTax.toLocaleString('en-IN')}</strong>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-[#DCE3EC]">
                          <span className="text-xs font-bold text-[#263449]">Final Settlement:</span>
                          <strong className="text-base font-extrabold text-[color:var(--ds-accent-dark,#8B691E)]">
                            ₹{finalAmount.toLocaleString('en-IN')}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-emerald-700 font-semibold">
                            Paid: ₹{(advanceAmount + effectiveDeskReceivedNow).toLocaleString('en-IN')}
                          </span>
                          <span className={balanceAmount > 0 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {balanceAmount > 0 ? `Pending: ₹${balanceAmount.toLocaleString('en-IN')}` : 'SETTLED'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  )}

                  {/* CARD 2: BOOKING TYPE SELECTOR */}
                  <div className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-3.5 space-y-2.5">
                    <span className="text-xs font-serif font-bold text-[#263449] block px-1">
                      Booking type
                    </span>
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                      {(
                        [
                          {
                            id: 'individual',
                            title: 'Individual',
                            sub: 'Single guest or family',
                            icon: UserCheck,
                          },
                          {
                            id: 'group',
                            title: 'Group',
                            sub: 'Block of rooms • rooming list',
                            icon: Users,
                          },
                          {
                            id: 'corporate',
                            title: 'Corporate',
                            sub: 'Negotiated rate • direct bill',
                            icon: Building,
                          },
                          {
                            id: 'event',
                            title: 'Event / Banquet',
                            sub: 'Venue • catering + AV',
                            icon: Sparkles,
                          },
                        ] as const
                      ).map(item => {
                        const Icon = item.icon;
                        const active = bookingCategory === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectBookingCategory(item.id)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-start gap-2.5 cursor-pointer ${
                              active
                                ? 'bg-[#FDF8ED] border-[color:var(--ds-accent,#C49A3A)] shadow-2xs'
                                : 'bg-white border-transparent hover:bg-[#F4F6F9] hover:border-[#DCE3EC]/70'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                active ? 'text-[color:var(--ds-accent-dark,#8B691E)]' : 'text-slate-400'
                              }`}
                            />
                            <div>
                              <span
                                className={`text-xs font-bold block leading-tight ${
                                  active ? 'text-[color:var(--ds-accent-dark,#8B691E)]' : 'text-[#263449]'
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="text-[10.5px] text-slate-500 block mt-0.5">
                                {item.sub}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
    </>
  );
}
