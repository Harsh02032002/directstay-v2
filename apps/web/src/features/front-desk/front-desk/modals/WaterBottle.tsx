import React from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { Droplets, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function WaterBottle({ model }: { model: ScreenModel }) {
  const {
    showWaterBottleModal, getActiveStayForRoom, waterRoomNo, waterUnitPrice, defaultWaterBottleRate,
    waterIsChargeable, waterQuantity, waterBottleInventoryProduct, editingWaterBottleRecord,
    setShowWaterBottleModal, setEditingWaterBottleRecord, setWaterModalTab, waterModalTab,
    setAddWaterSellingRate, setAddWaterCostRate, handleAddWaterStockDirect, addWaterStockQty,
    setAddWaterStockQty, addWaterSellingRate, addWaterCostRate, handleSaveWaterBottle, setWaterRoomNo,
    occupiedRoomsWithStay, setWaterIsChargeable, setWaterUnitPrice, setWaterQuantity,
  } = model;

  return (
    <>
      {showWaterBottleModal && (() => {
        const waterTargetStay = getActiveStayForRoom(waterRoomNo);
        const parsedRate = Number(waterUnitPrice);
        const effectiveRate = Number.isFinite(parsedRate) ? Math.max(0, parsedRate) : defaultWaterBottleRate;
        const totalWaterCharge = waterIsChargeable
          ? r2(Math.max(0, Number(waterQuantity) || 0) * effectiveRate)
          : 0;
        const currentInvStock = Number(waterBottleInventoryProduct?.currentStock ?? 0);
        const effectiveAvailForEdit = currentInvStock + (editingWaterBottleRecord ? Number(editingWaterBottleRecord.quantity || 0) : 0);
        const requestedQty = Math.max(0, Math.floor(Number(waterQuantity) || 0));
        const hasInsufficientStock = effectiveAvailForEdit <= 0 || requestedQty > effectiveAvailForEdit;

        return (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white border border-luxury-brown-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-[#263449] shadow-2xl max-h-[92vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-luxury-brown-200 pb-3">
                <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />{' '}
                  {editingWaterBottleRecord ? 'Edit Water Bottle Allocation' : 'Water Bottle Allocation & Stock'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowWaterBottleModal(false);
                    setEditingWaterBottleRecord(null);
                    setWaterModalTab('allocate');
                  }}
                  className="text-slate-400 hover:text-[#263449] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!editingWaterBottleRecord && (
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4F6F9] rounded-xl border border-luxury-brown-200 text-xs">
                  <button
                    type="button"
                    onClick={() => setWaterModalTab('allocate')}
                    className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer ${
                      waterModalTab === 'allocate'
                        ? 'bg-[#263449] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#263449]'
                    }`}
                  >
                    🛎️ Allocate to Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddWaterSellingRate(defaultWaterBottleRate > 0 ? defaultWaterBottleRate : '');
                      setAddWaterCostRate(
                        Number(waterBottleInventoryProduct?.costPrice || 0) > 0
                          ? Number(waterBottleInventoryProduct?.costPrice)
                          : ''
                      );
                      setWaterModalTab('stock');
                    }}
                    className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer ${
                      waterModalTab === 'stock'
                        ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#263449]'
                    }`}
                  >
                    📦 Add Inventory Stock
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between bg-[#FAFBFD] border border-luxury-brown-200 rounded-lg px-3 py-2 text-[11px]">
                <span className="text-slate-600 font-medium">
                  Inventory Stock ({waterBottleInventoryProduct?.name || 'Packaged Drinking Water (1L)'}):
                </span>
                <span className={`font-mono font-bold ${currentInvStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {currentInvStock} {waterBottleInventoryProduct?.unit || 'Bottles'} Available
                </span>
              </div>

              {waterModalTab === 'stock' && !editingWaterBottleRecord ? (
                <form onSubmit={handleAddWaterStockDirect} className="space-y-3 text-xs">
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-950">
                    Add Water Bottle stock and set your hotel&apos;s own bottle rate. This syncs directly with <strong>Inventory Store</strong>.
                  </div>

                  <div>
                    <label className="text-[#263449] font-bold block mb-1">Add Stock Quantity (Bottles) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={addWaterStockQty}
                      onChange={e => setAddWaterStockQty(Math.max(1, Number(e.target.value) || 0))}
                      placeholder="e.g. 24"
                      className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[#263449] font-bold block mb-1">Guest Selling Rate / Bottle (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={addWaterSellingRate}
                        onChange={e => setAddWaterSellingRate(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Set your rate (e.g. 20)"
                        className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[#263449] font-bold block mb-1">Purchase Cost / Bottle (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={addWaterCostRate}
                        onChange={e => setAddWaterCostRate(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Optional (e.g. 12)"
                        className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-luxury-brown-200">
                    <button
                      type="button"
                      onClick={() => setWaterModalTab('allocate')}
                      className="px-4 py-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#263449] border border-luxury-brown-200 font-semibold rounded-lg cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg shadow cursor-pointer"
                    >
                      + Save Water Stock to Inventory
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSaveWaterBottle} className="space-y-3 text-xs">
                  {hasInsufficientStock && (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2 text-[11px] text-rose-900">
                      <p className="font-bold">
                        ⚠️ Insufficient Water Bottle stock in Inventory! (Available: {effectiveAvailForEdit}, Requested: {requestedQty})
                      </p>
                      <p className="text-rose-700">
                        If water bottles are physically available at your hotel, please add their stock record in Inventory first.
                      </p>
                      {!editingWaterBottleRecord && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddWaterSellingRate(defaultWaterBottleRate > 0 ? defaultWaterBottleRate : '');
                            setWaterModalTab('stock');
                          }}
                          className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                        >
                          + Add Water Bottle Stock in Inventory →
                        </button>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="text-[#263449] font-bold block mb-1">Select Occupied Room *</label>
                    <select
                      required
                      value={waterRoomNo}
                      onChange={e => setWaterRoomNo(e.target.value)}
                      className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-semibold"
                    >
                      <option value="">-- Choose Occupied Room --</option>
                      {occupiedRoomsWithStay.map(r => {
                        const stay = getActiveStayForRoom(r.number);
                        return (
                          <option key={r.id} value={r.number}>
                            Room {r.number} ({r.category}) — {stay?.guestName || 'Occupied'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {waterTargetStay && (
                    <div className="bg-[#FAFBFD] border border-luxury-brown-200 rounded-xl p-2.5 text-[11px] space-y-0.5">
                      <span className="text-[10px] font-mono uppercase text-[color:var(--ds-accent,#C49A3A)] font-bold block">Active Guest Folio</span>
                      <p className="font-bold text-[#263449]">{waterTargetStay.guestName} (Stay #{waterTargetStay.id})</p>
                    </div>
                  )}

                  <div>
                    <label className="text-[#263449] font-bold block mb-1.5">Billing Mode</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWaterIsChargeable(false)}
                        className={`py-2 px-3 rounded-lg font-bold border transition-all cursor-pointer ${
                          !waterIsChargeable
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        Complimentary (₹0)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWaterIsChargeable(true);
                          if (!(Number(waterUnitPrice) > 0) && defaultWaterBottleRate > 0) {
                            setWaterUnitPrice(defaultWaterBottleRate);
                          }
                        }}
                        className={`py-2 px-3 rounded-lg font-bold border transition-all cursor-pointer ${
                          waterIsChargeable
                            ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[#a9822d] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50'
                        }`}
                      >
                        {defaultWaterBottleRate > 0 ? `Chargeable (₹${defaultWaterBottleRate}/bottle)` : 'Chargeable (Set Rate)'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[#263449] font-bold block mb-1">Quantity (Bottles) *</label>
                      <input
                        type="number" min="1" required
                        value={waterQuantity}
                        onChange={e => setWaterQuantity(Number(e.target.value))}
                        className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[#263449] font-bold block mb-1">Rate / Bottle (₹) {waterIsChargeable ? '*' : ''}</label>
                      <input
                        type="number" min="0" step="0.5"
                        disabled={!waterIsChargeable}
                        placeholder={waterIsChargeable ? 'Enter rate (e.g. 20)' : '0'}
                        value={waterIsChargeable ? (waterUnitPrice || '') : 0}
                        onChange={e => setWaterUnitPrice(e.target.value === '' ? 0 : Number(e.target.value))}
                        className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-mono disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="bg-[#FAFBFD] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-xl p-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox" id="chkCharge"
                        checked={waterIsChargeable}
                        onChange={e => {
                          const checked = e.target.checked;
                          setWaterIsChargeable(checked);
                          if (checked && !(Number(waterUnitPrice) > 0) && defaultWaterBottleRate > 0) {
                            setWaterUnitPrice(defaultWaterBottleRate);
                          }
                        }}
                        className="rounded text-[color:var(--ds-accent,#C49A3A)] focus:ring-0 cursor-pointer"
                      />
                      <label htmlFor="chkCharge" className="text-[#263449] font-bold cursor-pointer">
                        Chargeable to Room Folio (₹{totalWaterCharge.toLocaleString('en-IN')})
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-600 pl-5">
                      {waterIsChargeable
                        ? `₹${totalWaterCharge.toLocaleString('en-IN')} will be synced to the guest's active room folio and final checkout invoice.`
                        : 'Complimentary: ₹0 will be charged to the guest. Will appear as Complimentary (₹0) on Guest Slip.'}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-luxury-brown-200">
                    <button type="button" onClick={() => { setShowWaterBottleModal(false); setEditingWaterBottleRecord(null); }} className="px-4 py-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#263449] border border-luxury-brown-200 font-semibold rounded-lg cursor-pointer">Cancel</button>
                    <button
                      type="submit"
                      disabled={hasInsufficientStock}
                      className="px-5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a9822d] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg shadow cursor-pointer"
                    >
                      {editingWaterBottleRecord ? 'Update Log Entry' : 'Save Log Entry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        );
      })()}
    </>
  );
}
