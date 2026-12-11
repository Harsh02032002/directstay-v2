import React from 'react';
import { Sparkles } from 'lucide-react';
import type { CalendarBookingModel } from '../types';

export default function PriceHistory({ model }: { model: CalendarBookingModel }) {
  const {
    viewMode, handleSavePriceOverride, editingPhId, phCategory, setPhCategory, uniqueCategories,
    phFromDate, setPhFromDate, phToDate, setPhToDate, phRoomOnlyPrice, setPhRoomOnlyPrice, phCpPrice,
    setPhCpPrice, phMapPrice, setPhMapPrice, phLabel, setPhLabel, priceOverrides, setEditingPhId,
    handleDeletePriceOverride,
  } = model;

  return (
    <>
      {viewMode === 'priceHistory' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSavePriceOverride}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 h-fit"
          >
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                {editingPhId ? 'Edit Date-Range Price Override' : 'Add Seasonal / Festival Rate'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Override room category tariffs for specific dates on the availability calendar
              </p>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Room Category *</label>
                <select
                  value={phCategory}
                  onChange={(e) => setPhCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                >
                  {(uniqueCategories.length > 0 ? uniqueCategories : ['Standard']).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">From Date *</label>
                  <input
                    type="date"
                    value={phFromDate}
                    onChange={(e) => setPhFromDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">To Date *</label>
                  <input
                    type="date"
                    value={phToDate}
                    min={phFromDate}
                    onChange={(e) => setPhToDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Room Only Rate (₹ / Night) *</label>
                <input
                  type="number"
                  min={100}
                  value={phRoomOnlyPrice}
                  onChange={(e) => setPhRoomOnlyPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">CP Rate (₹)</label>
                  <input
                    type="number"
                    value={phCpPrice}
                    onChange={(e) => setPhCpPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">MAP Rate (₹)</label>
                  <input
                    type="number"
                    value={phMapPrice}
                    onChange={(e) => setPhMapPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Occasion / Label</label>
                <input
                  type="text"
                  value={phLabel}
                  onChange={(e) => setPhLabel(e.target.value)}
                  placeholder="Weekend / Peak Season"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold rounded-xl cursor-pointer"
              >
                {editingPhId ? 'Update Seasonal Rate' : 'Save Seasonal Rate'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900">
              Configured Seasonal Rate Overrides ({priceOverrides.length})
            </h3>
            {priceOverrides.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                No seasonal rate overrides configured yet. Standard category rates apply on all dates.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Date Range</th>
                      <th className="py-2.5 px-3">EP Rate</th>
                      <th className="py-2.5 px-3">CP / MAP</th>
                      <th className="py-2.5 px-3">Label</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {priceOverrides.map((po) => (
                      <tr key={po.id}>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{po.category}</td>
                        <td className="py-2.5 px-3">
                          {po.fromDate} → {po.toDate}
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-emerald-700">
                          ₹{po.roomOnlyPrice}/N
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          ₹{po.cpPrice || '-'} / ₹{po.mapPrice || '-'}
                        </td>
                        <td className="py-2.5 px-3">{po.label}</td>
                        <td className="py-2.5 px-3 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPhId(po.id);
                              setPhCategory(po.category);
                              setPhFromDate(po.fromDate);
                              setPhToDate(po.toDate);
                              setPhRoomOnlyPrice(po.roomOnlyPrice);
                              setPhCpPrice(po.cpPrice || po.roomOnlyPrice + 300);
                              setPhMapPrice(po.mapPrice || po.roomOnlyPrice + 700);
                              setPhLabel(po.label || '');
                            }}
                            className="px-2 py-1 rounded bg-amber-50 text-amber-800 font-bold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePriceOverride(po.id)}
                            className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
