import React from 'react';
import { Sparkles } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function ReservationCharges({ model }: { model: ScreenModel }) {
  const {
    serviceCatalog, servicesTotal, setShowAddServiceBox, showAddServiceBox, newServiceName,
    setNewServiceName, newServicePrice, setNewServicePrice, newServiceIsPerPerson,
    setNewServiceIsPerPerson, handleCreateCustomService, selectedServiceIds, serviceCustomRates,
    servicePerPerson, adults, serviceQuantities, setSelectedServiceIds, setServiceQuantities,
    serviceAmountOf, setServiceCustomRates, setServicePerPerson,
  } = model;

  return (
    <>
                <div className="p-3 rounded-xl bg-teal-50/40 border border-teal-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#263449] font-mono uppercase text-[10px] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-teal-700" /> Available Extra Services / Options ({serviceCatalog.length})
                      </span>
                      <span className="text-[11px] text-slate-600 block">
                        Select any extra services requested for this Advance Booking (carries automatically into Check-In &amp; Billing)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-teal-800 bg-white px-2.5 py-1 border border-teal-200 rounded-lg">
                        Extra Services Total: + ₹{servicesTotal.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddServiceBox(prev => !prev)}
                        className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                      >
                        {showAddServiceBox ? '✕ Close Form' : '+ Add Service'}
                      </button>
                    </div>
                  </div>

                  {/* Quick Add Custom Service Form */}
                  {showAddServiceBox && (
                    <div className="p-3 rounded-xl bg-white border border-teal-300 shadow-sm space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-teal-950 font-mono uppercase tracking-wide">
                          Add New Extra Service
                        </span>
                        <span className="text-[10px] text-slate-500 font-sans">
                          (Set Price and Flat Rate vs. Per Person calculation)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-5 space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block uppercase">
                            Service Name *
                          </label>
                          <input
                            type="text"
                            value={newServiceName}
                            onChange={(e) => setNewServiceName(e.target.value)}
                            placeholder="e.g. Candle Light Dinner, Airport Cab, Jungle Safari"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                          />
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block uppercase">
                            Price (₹) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={newServicePrice}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setNewServicePrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                            placeholder="Amount in ₹"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900"
                          />
                        </div>
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block uppercase">
                            Pricing
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer py-1.5">
                            <input
                              type="checkbox"
                              checked={newServiceIsPerPerson}
                              onChange={(e) => setNewServiceIsPerPerson(e.target.checked)}
                              className="w-4 h-4 accent-teal-700 cursor-pointer"
                            />
                            <span>Per Person</span>
                          </label>
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="button"
                            onClick={handleCreateCustomService}
                            className="w-full py-1.5 px-3 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs"
                          >
                            Add &amp; Select
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {serviceCatalog.length === 0 ? (
                    <p className="text-[11px] italic text-slate-500">
                      No extra services yet. Click "+ Add Service" above to add one.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                      {serviceCatalog.map(s => {
                        const sid = String(s.id);
                        const checked = selectedServiceIds.includes(sid);
                        const unitPrice = serviceCustomRates[sid] !== undefined
                          ? serviceCustomRates[sid]
                          : Math.max(0, Number(s.configuredAmount ?? s.chargeAmount ?? 0));
                        const isPerPerson = servicePerPerson[sid] !== undefined
                          ? servicePerPerson[sid]
                          : Boolean((s as any).isPerPerson);
                        const defaultQty = isPerPerson ? Math.max(1, Number(adults) || 1) : 1;
                        const qty = serviceQuantities[sid] !== undefined ? serviceQuantities[sid] : defaultQty;

                        return (
                          <div
                            key={sid}
                            className={`p-2.5 rounded-lg border transition-all ${
                              checked
                                ? 'bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-300'
                                : 'bg-white border-slate-200 hover:border-teal-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2 font-semibold text-[#263449] text-xs cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={e => {
                                    const nextChecked = e.target.checked;
                                    setSelectedServiceIds(prev =>
                                      nextChecked ? [...prev, sid] : prev.filter(x => x !== sid)
                                    );
                                    if (nextChecked && serviceQuantities[sid] === undefined) {
                                      setServiceQuantities(prev => ({
                                        ...prev,
                                        [sid]: isPerPerson ? Math.max(1, Number(adults) || 1) : 1
                                      }));
                                    }
                                  }}
                                  className="w-4 h-4 accent-[#15805D] cursor-pointer"
                                />
                                <span>{s.serviceName}</span>
                              </label>

                              <span className="font-mono font-bold text-[#263449] text-xs">
                                + ₹{serviceAmountOf(s).toLocaleString('en-IN')}
                              </span>
                            </div>

                            {/* Service Rate & Per Person Controls */}
                            <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-100 flex-wrap">
                              <div className="flex items-center gap-1 text-[11px]">
                                <span className="text-[10px] font-mono text-slate-500 font-bold">₹</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={unitPrice}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) => {
                                    const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                    setServiceCustomRates(prev => ({ ...prev, [sid]: val }));
                                  }}
                                  className="w-16 px-1.5 py-0.5 border border-slate-200 rounded font-mono text-xs font-bold text-slate-800 bg-white"
                                  title="Price / Rate"
                                />
                              </div>

                              <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={isPerPerson}
                                    onChange={(e) => {
                                      const nextPerPerson = e.target.checked;
                                      setServicePerPerson(prev => ({ ...prev, [sid]: nextPerPerson }));
                                      setServiceQuantities(prev => ({
                                        ...prev,
                                        [sid]: nextPerPerson ? Math.max(1, Number(adults) || 1) : 1
                                      }));
                                    }}
                                    className="w-3.5 h-3.5 accent-teal-700 cursor-pointer"
                                  />
                                  <span>Per Person</span>
                                </label>

                                {checked && (
                                  <div className="flex items-center gap-1 bg-teal-100/60 px-1.5 py-0.5 rounded border border-teal-300">
                                    <span className="text-[10px] font-mono text-teal-900 font-bold">
                                      {isPerPerson ? 'Persons:' : 'Qty:'}
                                    </span>
                                    <input
                                      type="number"
                                      min={1}
                                      max={50}
                                      value={qty}
                                      onFocus={(e) => e.target.select()}
                                      onChange={(e) => {
                                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                        setServiceQuantities(prev => ({ ...prev, [sid]: val }));
                                      }}
                                      className="w-10 px-1 py-0.5 border border-teal-300 rounded text-center text-xs font-mono font-bold bg-white text-teal-950"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
    </>
  );
}
