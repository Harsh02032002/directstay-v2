import React from 'react';
import { ClipboardList, ChevronDown, ChevronUp } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CheckInTravelAgent({ model }: { model: ScreenModel }) {
  const {
    setShowSpecialReqSection, showSpecialReqSection, specialRequestTags, setSpecialRequestTags,
    purposeOfVisit, setPurposeOfVisit, comingFrom, setComingFrom, goingTo, setGoingTo, voucherNumber,
    setVoucherNumber, travelAgents, selectedAgentId, handleSelectTravelAgent, specialRequestNotes,
    setSpecialRequestNotes,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowSpecialReqSection(prev => !prev)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9]/60 transition-colors cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 border border-[#DCE3EC] text-slate-700 flex items-center justify-center shrink-0">
                          <ClipboardList className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-sm font-serif font-bold text-[#263449] block">
                            Special requests &amp; preferences
                          </span>
                          <span className="text-xs text-slate-500 block">
                            Guest room preferences, travel agent, purpose of visit &amp; front office notes (Optional)
                          </span>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-lg border border-[#DCE3EC] bg-white text-xs font-bold text-[#263449] inline-flex items-center gap-1 shrink-0">
                        {showSpecialReqSection ? 'Hide' : '+ Add Requests & Preferences'}
                        {showSpecialReqSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </span>
                    </button>

                    {showSpecialReqSection && (
                      <div className="px-5 pb-5 pt-2 border-t border-[#DCE3EC] space-y-3.5">
                        <div className="flex flex-wrap gap-2">
                          {['Early Check-In', 'Late Check-Out', 'High Floor', 'Quiet Room', 'King Bed', 'Airport Pickup', 'Extra Pillows'].map(tag => {
                            const active = specialRequestTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setSpecialRequestTags(prev =>
                                    prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                                  )
                                }
                                className={`px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#FDF8ED] border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)]'
                                    : 'bg-white border-[#DCE3EC] text-slate-600 hover:bg-[#F4F6F9]'
                                }`}
                              >
                                {active ? '✓ ' : '+ '}
                                {tag}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Purpose of Visit</label>
                            <input
                              type="text"
                              value={purposeOfVisit}
                              onChange={e => setPurposeOfVisit(e.target.value)}
                              placeholder="Leisure / Business"
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg bg-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Coming From</label>
                            <input
                              type="text"
                              value={comingFrom}
                              onChange={e => setComingFrom(e.target.value)}
                              placeholder="Origin city"
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg bg-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Going To</label>
                            <input
                              type="text"
                              value={goingTo}
                              onChange={e => setGoingTo(e.target.value)}
                              placeholder="Next destination"
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg bg-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Voucher / Tour Ref No.</label>
                            <input
                              type="text"
                              value={voucherNumber}
                              onChange={e => setVoucherNumber(e.target.value)}
                              placeholder="e.g. VCH-2026-109"
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg font-mono bg-white"
                            />
                          </div>
                        </div>

                        {false && travelAgents.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-[#263449] block">Travel Agent / Partner</label>
                              <select
                                value={selectedAgentId}
                                onChange={e => handleSelectTravelAgent(e.target.value)}
                                className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg bg-white font-semibold"
                              >
                                <option value="">Direct / No Agent</option>
                                {travelAgents.map(a => (
                                  <option key={a.id} value={a.id}>
                                    {a.agencyName || a.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#263449] block">Front Office Notes</label>
                          <textarea
                            rows={2}
                            value={specialRequestNotes}
                            onChange={e => setSpecialRequestNotes(e.target.value)}
                            placeholder="Any special dietary, room, or arrival instructions..."
                            className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </section>
    </>
  );
}
