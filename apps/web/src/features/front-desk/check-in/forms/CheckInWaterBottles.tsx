import React from 'react';
import { Plus, GlassWater, Minus } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CheckInWaterBottles({ model }: { model: ScreenModel }) {
  const {
    editingCheckIn, waterBottleEnabled, availableWaterStock, waterBottleInventoryProduct,
    onUpdateInventoryProducts, setShowQuickAddWaterStock, showQuickAddWaterStock, quickWaterAddQty,
    setQuickWaterAddQty, quickWaterSellRate, setQuickWaterSellRate, quickWaterCostRate,
    setQuickWaterCostRate, handleQuickAddWaterStockToInventory, complimentaryWaterBottles,
    setComplimentaryWaterBottles, chargeableWaterBottles, totalRequestedWaterBottles,
    chargeableWaterTotal, setChargeableWaterBottles, chargeableWaterRateInput, waterRateManuallyEditedRef,
    setChargeableWaterRateInput, defaultInventoryWaterRate,
  } = model;

  return (
    <>
                  {!editingCheckIn && waterBottleEnabled && (
                    <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                            <GlassWater className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-serif font-bold text-[#263449] flex flex-wrap items-center gap-2">
                              <span>Water Bottles (Check-In Allocation)</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                                  availableWaterStock <= 0
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : availableWaterStock <= 5
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                              >
                                {waterBottleInventoryProduct
                                  ? `Inventory Stock: ${availableWaterStock} Bottle${availableWaterStock === 1 ? '' : 's'}`
                                  : 'Not in Inventory (0 Stock)'}
                              </span>
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Issue complimentary (₹0) and/or chargeable water bottles • Auto-deducts from Inventory on Check-In
                            </p>
                          </div>
                        </div>

                        {onUpdateInventoryProducts && (
                          <button
                            type="button"
                            onClick={() => setShowQuickAddWaterStock(prev => !prev)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                              availableWaterStock <= 5 || showQuickAddWaterStock
                                ? 'bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border-[color:var(--ds-accent-dark,#A8812B)] shadow-2xs'
                                : 'bg-[#FDF8ED] hover:bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border-[color:var(--ds-accent,#C49A3A)]/60'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {showQuickAddWaterStock ? 'Close Stock Panel' : 'Add Water Stock to Inventory'}
                          </button>
                        )}
                      </div>

                      {/* INLINE QUICK ADD WATER STOCK TO INVENTORY */}
                      {(showQuickAddWaterStock || (!waterBottleInventoryProduct && availableWaterStock === 0)) && onUpdateInventoryProducts && (
                        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-[color:var(--ds-accent,#C49A3A)]/60 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#263449]">
                              {waterBottleInventoryProduct
                                ? `Quick Restock: ${waterBottleInventoryProduct.name} (Current: ${availableWaterStock})`
                                : 'Water Bottle item not found in Inventory — Quick Add SKU (WATER-1L) directly here:'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                            <div>
                              <label className="text-[10px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)] block">
                                Add Quantity (Bottles) *
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={quickWaterAddQty}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => setQuickWaterAddQty(e.target.value)}
                                placeholder="e.g. 24"
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)] block">
                                Selling Rate / Bottle (₹) *
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={quickWaterSellRate}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => setQuickWaterSellRate(e.target.value)}
                                placeholder="e.g. 20"
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)] block">
                                Cost Price / Bottle (₹)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={quickWaterCostRate}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => setQuickWaterCostRate(e.target.value)}
                                placeholder="e.g. 10"
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleQuickAddWaterStockToInventory}
                              className="w-full py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shadow-xs"
                            >
                              + Add to Inventory
                            </button>
                          </div>
                        </div>
                      )}

                      {/* COMPLIMENTARY + CHARGEABLE CONTROLS */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* 1. Complimentary Water Bottles */}
                        <div className="p-3.5 rounded-xl bg-[#F4F6F9] border border-[#DCE3EC] flex flex-col justify-between gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-[#263449] block">Complimentary Bottles</span>
                              <span className="text-[10.5px] text-slate-500">Free welcome water • Deducted from stock</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold border border-emerald-200">
                              ₹0 Free
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={complimentaryWaterBottles <= 0}
                                onClick={() => setComplimentaryWaterBottles(prev => Math.max(0, prev - 1))}
                                className="w-8 h-8 rounded-lg border border-[#C2CDD9] bg-white hover:bg-slate-100 disabled:opacity-40 inline-flex items-center justify-center text-[#263449] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={Math.max(0, availableWaterStock - chargeableWaterBottles)}
                                value={complimentaryWaterBottles}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => {
                                  const maxAllowed = Math.max(0, availableWaterStock - chargeableWaterBottles);
                                  const parsed = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                  setComplimentaryWaterBottles(Math.min(maxAllowed, parsed));
                                }}
                                className="w-16 py-1.5 px-2 text-center border border-[#DCE3EC] rounded-lg text-xs font-mono font-extrabold bg-white text-[#263449]"
                              />
                              <button
                                type="button"
                                disabled={totalRequestedWaterBottles >= availableWaterStock}
                                onClick={() =>
                                  setComplimentaryWaterBottles(prev =>
                                    Math.min(Math.max(0, availableWaterStock - chargeableWaterBottles), prev + 1)
                                  )
                                }
                                className="w-8 h-8 rounded-lg border border-[#C2CDD9] bg-white hover:bg-slate-100 disabled:opacity-40 inline-flex items-center justify-center text-[#263449] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="text-[11px] font-mono text-slate-600">
                              Max avail: <strong>{Math.max(0, availableWaterStock - chargeableWaterBottles)}</strong>
                            </span>
                          </div>
                        </div>

                        {/* 2. Chargeable Water Bottles */}
                        <div className="p-3.5 rounded-xl bg-[#FDF8ED]/60 border border-[color:var(--ds-accent,#C49A3A)]/40 flex flex-col justify-between gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-[#263449] block">Chargeable Bottles</span>
                              <span className="text-[10.5px] text-slate-500">Rate auto-fills from Inventory • Editable here</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] text-[10px] font-mono font-extrabold border border-[color:var(--ds-accent,#C49A3A)]/50">
                              Bill: ₹{chargeableWaterTotal.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={chargeableWaterBottles <= 0}
                                onClick={() => setChargeableWaterBottles(prev => Math.max(0, prev - 1))}
                                className="w-8 h-8 rounded-lg border border-[#C2CDD9] bg-white hover:bg-slate-100 disabled:opacity-40 inline-flex items-center justify-center text-[#263449] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={Math.max(0, availableWaterStock - complimentaryWaterBottles)}
                                value={chargeableWaterBottles}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => {
                                  const maxAllowed = Math.max(0, availableWaterStock - complimentaryWaterBottles);
                                  const parsed = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                  setChargeableWaterBottles(Math.min(maxAllowed, parsed));
                                }}
                                className="w-16 py-1.5 px-2 text-center border border-[#DCE3EC] rounded-lg text-xs font-mono font-extrabold bg-white text-[#263449]"
                              />
                              <button
                                type="button"
                                disabled={totalRequestedWaterBottles >= availableWaterStock}
                                onClick={() =>
                                  setChargeableWaterBottles(prev =>
                                    Math.min(Math.max(0, availableWaterStock - complimentaryWaterBottles), prev + 1)
                                  )
                                }
                                className="w-8 h-8 rounded-lg border border-[#C2CDD9] bg-white hover:bg-slate-100 disabled:opacity-40 inline-flex items-center justify-center text-[#263449] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)] uppercase">Rate ₹</span>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={chargeableWaterRateInput}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => {
                                  waterRateManuallyEditedRef.current = true;
                                  setChargeableWaterRateInput(e.target.value);
                                }}
                                placeholder={String(defaultInventoryWaterRate)}
                                className="w-20 py-1.5 px-2 border border-[color:var(--ds-accent,#C49A3A)]/70 rounded-lg text-xs font-mono font-extrabold bg-white text-[#263449]"
                                title="Editable chargeable water bottle price (defaults from Inventory)"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* LIVE INVENTORY DEDUCTION FOOTER */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-slate-600 border-t border-[#DCE3EC]/70">
                        <span>
                          Total Issued: <strong className="text-[#263449]">{totalRequestedWaterBottles}</strong> bottle{totalRequestedWaterBottles === 1 ? '' : 's'} ({complimentaryWaterBottles} Free + {chargeableWaterBottles} Chargeable)
                        </span>
                        <span>
                          Stock after Check-In:{' '}
                          <strong className={availableWaterStock - totalRequestedWaterBottles <= 5 ? 'text-amber-700' : 'text-emerald-700'}>
                            {Math.max(0, availableWaterStock - totalRequestedWaterBottles)}
                          </strong>
                        </span>
                      </div>
                    </section>
                  )}
    </>
  );
}
