import React from 'react';
import { Sparkles, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CheckInStayDates({ model }: { model: ScreenModel }) {
  const {
    setShowExtraChargesSection, otherCharges, customExtraRowsTotal, showExtraChargesSection,
    setOtherCharges, setCustomExtraRows, customExtraRows,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowExtraChargesSection(prev => !prev)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9]/60 transition-colors cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#FDF8ED] border border-[#E6CE9A] text-[#9E6E24] flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-sm font-serif font-bold text-[#263449] block">Auxiliary &amp; custom charges</span>
                          <span className="text-xs text-slate-500 block">Optional miscellaneous or custom itemized charges</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(otherCharges + customExtraRowsTotal) > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-mono font-bold">
                            ₹{(otherCharges + customExtraRowsTotal).toLocaleString('en-IN')} added
                          </span>
                        )}
                        <span className="px-3 py-1 rounded-lg border border-[#DCE3EC] bg-white text-xs font-bold text-[#263449] inline-flex items-center gap-1">
                          {showExtraChargesSection ? 'Hide' : '+ Add Custom Charges'}
                          {showExtraChargesSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                    </button>
                    {showExtraChargesSection && (
                      <div className="px-5 pb-5 pt-3 border-t border-[#DCE3EC] space-y-3.5">

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#263449] block">Other / auxiliary charge (₹)</label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={otherCharges || ''}
                          placeholder="0"
                          onChange={e => setOtherCharges(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                        />
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <span className="text-[11px] text-slate-500">Meals, laundry, transport, decoration or any custom item with quantity &amp; price.</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomExtraRows(prev => [...prev, { id: String(Date.now()) + prev.length, label: '', qty: 1, rate: '' }])
                          }
                          className="px-3 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          + Add Custom Charge
                        </button>
                      </div>
                    </div>

                    {customExtraRows.length > 0 && (
                      <div className="space-y-2">
                        {customExtraRows.map(row => (
                          <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={row.label}
                              placeholder="Item (e.g. Dinner, Laundry, Cab)"
                              onChange={e => setCustomExtraRows(prev => prev.map(r => (r.id === row.id ? { ...r, label: e.target.value } : r)))}
                              className="col-span-12 sm:col-span-5 px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white"
                            />
                            <input
                              type="number"
                              min={1}
                              value={row.qty}
                              placeholder="Qty"
                              onChange={e => setCustomExtraRows(prev => prev.map(r => (r.id === row.id ? { ...r, qty: e.target.value === '' ? '' : Math.max(1, Number(e.target.value) || 1) } : r)))}
                              className="col-span-3 sm:col-span-2 px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold text-center bg-white"
                            />
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={row.rate}
                              placeholder="Price ₹"
                              onChange={e => setCustomExtraRows(prev => prev.map(r => (r.id === row.id ? { ...r, rate: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0) } : r)))}
                              className="col-span-4 sm:col-span-3 px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                            />
                            <span className="col-span-3 sm:col-span-1 text-right text-[11px] font-mono font-bold text-[#263449]">
                              ₹{((Number(row.qty) || 0) * (Number(row.rate) || 0)).toLocaleString('en-IN')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setCustomExtraRows(prev => prev.filter(r => r.id !== row.id))}
                              className="col-span-2 sm:col-span-1 p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-amber-50 cursor-pointer inline-flex justify-center"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                    )}
                  </section>
    </>
  );
}
