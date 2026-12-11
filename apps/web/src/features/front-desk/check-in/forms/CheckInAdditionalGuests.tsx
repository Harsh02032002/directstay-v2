import React from 'react';
import { Sparkles, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CheckInAdditionalGuests({ model }: { model: ScreenModel }) {
  const {
    setShowPackagesSection, selectedServiceIds, customAddonTotal, earlyCheckInCharge, servicesTotal,
    showPackagesSection, serviceCatalog, serviceUnitOf, serviceQtyMap, setSelectedServiceIds,
    setServiceQtyMap, servicePriceMap, serviceAmountOf, setServicePriceMap, setCustomExtraRows,
    customAddonLabel, setCustomAddonLabel, customAddonQty, setCustomAddonQty, customAddonRate,
    setCustomAddonRate, customAddonSingleTotal, customExtraRows,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowPackagesSection(prev => !prev)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9]/60 transition-colors cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#FDF8ED] border border-[#E6CE9A] text-[#9E6E24] flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-sm font-serif font-bold text-[#263449] block">
                            Packages &amp; add-ons
                          </span>
                          <span className="text-xs text-slate-500 block">
                            Attach hotel services, early check-in &amp; custom add-ons (Optional)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(selectedServiceIds.length > 0 || customAddonTotal > 0 || earlyCheckInCharge > 0) && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-mono font-bold">
                            ₹{(servicesTotal + customAddonTotal + earlyCheckInCharge).toLocaleString('en-IN')} added
                          </span>
                        )}
                        <span className="px-3 py-1 rounded-lg border border-[#DCE3EC] bg-white text-xs font-bold text-[#263449] inline-flex items-center gap-1">
                          {showPackagesSection ? 'Hide' : '+ Add Packages & Add-ons'}
                          {showPackagesSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                    </button>

                    {showPackagesSection && (
                      <div className="px-5 pb-5 pt-2 border-t border-[#DCE3EC] space-y-4">
                        {/* Configured Hotel Services */}
                        {serviceCatalog.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {serviceCatalog.map(s => {
                              const sid = String(s.id);
                              const isSelected = selectedServiceIds.includes(sid);
                              const unitAmt = serviceUnitOf(s);
                              const qty = Math.max(1, Number(serviceQtyMap[sid] ?? 1) || 1);
                              return (
                                <div
                                  key={sid}
                                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                                    isSelected ? 'bg-[#FDF8ED] border-[color:var(--ds-accent,#C49A3A)]' : 'bg-[#F4F6F9]/50 border-[#DCE3EC]'
                                  }`}
                                >
                                  <label className="flex items-center gap-2 cursor-pointer flex-1">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={e => {
                                        if (e.target.checked) setSelectedServiceIds(prev => [...prev, sid]);
                                        else setSelectedServiceIds(prev => prev.filter(id => id !== sid));
                                      }}
                                      className="w-4 h-4 accent-[#B5822D] cursor-pointer"
                                    />
                                    <div>
                                      <span className="text-xs font-bold text-[#263449] block">{s.serviceName}</span>
                                      <span className="text-[10px] font-mono text-slate-600">
                                        {unitAmt > 0 ? `₹${unitAmt.toLocaleString('en-IN')} / unit` : 'Complimentary'}
                                      </span>
                                    </div>
                                  </label>
                                  {isSelected && (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <input
                                        type="number"
                                        min={1}
                                        value={qty}
                                        title="Quantity"
                                        onChange={e =>
                                          setServiceQtyMap(prev => ({ ...prev, [sid]: Math.max(1, Number(e.target.value) || 1) }))
                                        }
                                        className="w-12 px-1.5 py-1 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold text-center bg-white"
                                      />
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={servicePriceMap[sid] ?? ''}
                                        placeholder={String(serviceAmountOf(s))}
                                        title="Unit price override (₹)"
                                        onChange={e =>
                                          setServicePriceMap(prev => ({
                                            ...prev,
                                            [sid]: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0),
                                          }))
                                        }
                                        className="w-16 px-1.5 py-1 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold text-center bg-white"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Custom Add-Ons: Multi-item support */}
                        <div className="space-y-3 p-3.5 rounded-xl bg-[#F4F6F9] border border-[#DCE3EC]">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#263449]">Custom Add-ons &amp; Extra Services</span>
                              {customAddonTotal > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                                  ₹{customAddonTotal.toLocaleString('en-IN')} total
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomExtraRows(prev => [
                                  ...prev,
                                  { id: `cx-${Date.now()}-${prev.length}`, label: '', qty: 1, rate: '' }
                                ])
                              }
                              className="px-2.5 py-1 rounded-lg bg-white border border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)] hover:bg-[#FDF8ED] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                            >
                              <Plus className="w-3.5 h-3.5" /> + Add Another Custom Item
                            </button>
                          </div>

                          {/* Row 1: Primary custom add-on */}
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-2.5 rounded-lg border border-[#E5E7EB]">
                            <div className="md:col-span-6 space-y-1">
                              <label className="text-[11px] font-bold text-[#263449] block">Custom Add-on Label</label>
                              <input
                                type="text"
                                value={customAddonLabel}
                                onChange={e => setCustomAddonLabel(e.target.value)}
                                placeholder="e.g. Airport Pickup / Cake / Bouquet"
                                className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white"
                              />
                            </div>
                            <div className="md:col-span-2 space-y-1">
                              <label className="text-[11px] font-bold text-[#263449] block">Qty</label>
                              <input
                                type="number"
                                min={1}
                                value={customAddonQty}
                                onChange={e => setCustomAddonQty(Math.max(1, Number(e.target.value) || 1))}
                                className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white text-center"
                              />
                            </div>
                            <div className="md:col-span-3 space-y-1">
                              <label className="text-[11px] font-bold text-[#263449] block">Rate (₹)</label>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={customAddonRate || ''}
                                onChange={e => setCustomAddonRate(Math.max(0, Number(e.target.value) || 0))}
                                placeholder="0"
                                className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white text-center"
                              />
                            </div>
                            <div className="md:col-span-1 text-right text-[11px] font-mono font-bold text-slate-700 py-1.5">
                              ₹{customAddonSingleTotal.toLocaleString('en-IN')}
                            </div>
                          </div>

                          {/* Additional Dynamic Custom Add-On Rows */}
                          {customExtraRows.map((row, idx) => {
                            const rowAmt = Math.round((Math.max(1, Number(row.qty) || 1)) * (Number(row.rate) || 0) * 100) / 100;
                            return (
                              <div key={row.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-2.5 rounded-lg border border-[#E5E7EB]">
                                <div className="md:col-span-5 space-y-1">
                                  <label className="text-[11px] font-bold text-[#263449] block">Custom Item #{idx + 2}</label>
                                  <input
                                    type="text"
                                    value={row.label}
                                    placeholder="e.g. Candlelight Dinner, Laundry, City Cab"
                                    onChange={e =>
                                      setCustomExtraRows(prev =>
                                        prev.map(r => (r.id === row.id ? { ...r, label: e.target.value } : r))
                                      )
                                    }
                                    className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white"
                                  />
                                </div>
                                <div className="md:col-span-2 space-y-1">
                                  <label className="text-[11px] font-bold text-[#263449] block">Qty</label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={row.qty}
                                    onChange={e =>
                                      setCustomExtraRows(prev =>
                                        prev.map(r =>
                                          r.id === row.id
                                            ? { ...r, qty: e.target.value === '' ? '' : Math.max(1, Number(e.target.value) || 1) }
                                            : r
                                        )
                                      )
                                    }
                                    className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold text-center bg-white"
                                  />
                                </div>
                                <div className="md:col-span-2 space-y-1">
                                  <label className="text-[11px] font-bold text-[#263449] block">Rate (₹)</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={row.rate}
                                    placeholder="0"
                                    onChange={e =>
                                      setCustomExtraRows(prev =>
                                        prev.map(r =>
                                          r.id === row.id
                                            ? { ...r, rate: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0) }
                                            : r
                                        )
                                      )
                                    }
                                    className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold text-center bg-white"
                                  />
                                </div>
                                <div className="md:col-span-2 text-right text-[11px] font-mono font-bold text-slate-700 py-1.5">
                                  ₹{rowAmt.toLocaleString('en-IN')}
                                </div>
                                <div className="md:col-span-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setCustomExtraRows(prev => prev.filter(r => r.id !== row.id))}
                                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Remove item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>
    </>
  );
}
