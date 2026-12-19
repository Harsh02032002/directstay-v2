import React from 'react';
import { X, Receipt } from 'lucide-react';
import type { ScreenModel } from '../types';
import GuestEditDetails from '../forms/GuestEditDetails';
import GuestEditBilling from '../forms/GuestEditBilling';

export default function EditInHouseGuest({ model }: { model: ScreenModel }) {
  const {
    editingInHouseGuest, editGuestRoomNo, isSavingCheckoutRevision, setEditingInHouseGuest,
    handleSaveEditInHouseGuest, editGuestGstMode, hotelSettings, setEditGuestGstMode, editGuestRoomRate,
    editGuestAddress, setEditGuestAddress, computeEditGuestBill, applyEditInHouseGuestChanges,
    continueStayFrom, editGuestCheckOutDate, setEditGuestCheckOutDate, continueRate, setContinueRate,
  } = model;
  const continueCalc = continueStayFrom && editingInHouseGuest ? computeEditGuestBill() : null;
  const addOneDay = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  return (
    <>
      {editingInHouseGuest && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-luxury-brown-200 rounded-2xl p-6 max-w-2xl w-full space-y-4 shadow-2xl text-[#263449] max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-luxury-brown-200 pb-3">
              <div>
                <h3 className="text-lg font-serif font-bold text-[#263449]">
                  {continueStayFrom ? 'Continue Stay' : 'Edit Checked-In Guest / Stay / Room Transfer'}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Ref: {editingInHouseGuest.id} • Current Room: Room {editingInHouseGuest.roomNumber}
                  {editGuestRoomNo !== editingInHouseGuest.roomNumber && (
                    <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">
                      → Transferring to Room {editGuestRoomNo}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingCheckoutRevision}
                onClick={() => setEditingInHouseGuest(null)}
                className="text-slate-400 hover:text-[#263449] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {continueStayFrom && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 text-emerald-900 text-xs space-y-2">
                <p className="font-bold text-sm">Guest is staying on. No check-out.</p>
                <p>
                  Check-out: <span className="line-through">{continueStayFrom}</span> →{' '}
                  <span className="font-bold">{editGuestCheckOutDate}</span>
                  {continueCalc && (
                    <>
                      {' '}· Nights: <span className="font-bold">{continueCalc.nights}</span> · New total:{' '}
                      <span className="font-bold">₹{Math.round(continueCalc.grandTotal).toLocaleString('en-IN')}</span>
                      {continueCalc.netDue > 0 && (
                        <> · Balance due: <span className="font-bold">₹{Math.round(continueCalc.netDue).toLocaleString('en-IN')}</span></>
                      )}
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span>Extend by:</span>
                  <button
                    type="button"
                    disabled={!editGuestCheckOutDate || addOneDay(editGuestCheckOutDate, -1) <= continueStayFrom}
                    onClick={() => setEditGuestCheckOutDate(addOneDay(editGuestCheckOutDate, -1))}
                    className="px-2.5 py-1 rounded-lg border border-emerald-400 bg-white font-bold disabled:opacity-40 cursor-pointer"
                  >
                    − 1 night
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditGuestCheckOutDate(addOneDay(editGuestCheckOutDate, 1))}
                    className="px-2.5 py-1 rounded-lg border border-emerald-400 bg-white font-bold cursor-pointer"
                  >
                    + 1 night
                  </button>
                  <span className="text-emerald-800">Check the details below and press Save.</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <label htmlFor="continue-rate">Rate for extra nights (₹/night):</label>
                  <input
                    id="continue-rate"
                    type="number"
                    min={0}
                    step="any"
                    placeholder={String(editGuestRoomRate || '')}
                    value={continueRate}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => setContinueRate(e.target.value)}
                    className="w-28 px-2 py-1 border border-emerald-400 rounded-lg bg-white font-mono font-bold"
                  />
                  <span className="text-emerald-800">
                    Blank = same rate (₹{Number(editGuestRoomRate || 0).toLocaleString('en-IN')}). Nights before {continueStayFrom} keep their rate.
                  </span>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveEditInHouseGuest} className="space-y-4 text-xs">
        <GuestEditDetails model={model} />

              {/* 3-Way GST Billing Mode Selector */}
              <div className="bg-[#FFFDF7] border border-luxury-brown-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 block">
                    GST Billing Mode *
                  </label>
                  <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${
                    editGuestGstMode === 'non_gst'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : editGuestGstMode === 'including_gst'
                      ? 'bg-blue-100 text-blue-900 border-blue-300'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  }`}>
                    {editGuestGstMode === 'non_gst'
                      ? 'Non-GST (0% Bill of Supply)'
                      : editGuestGstMode === 'including_gst'
                      ? `Including GST (${Number(hotelSettings?.defaultGstRate ?? 5)}%)`
                      : `GST Extra (+${Number(hotelSettings?.defaultGstRate ?? 5)}%)`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditGuestGstMode('non_gst')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      editGuestGstMode === 'non_gst'
                        ? 'bg-amber-100 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 font-bold shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">1. Non-GST (0%)</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Bill of Supply • No Tax</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditGuestGstMode('gst_extra')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      editGuestGstMode === 'gst_extra'
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">2. GST Extra (+{Number(hotelSettings?.defaultGstRate ?? 5)}%)</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Rate + GST Added on Top</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditGuestGstMode('including_gst')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      editGuestGstMode === 'including_gst'
                        ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">3. Including GST ({Number(hotelSettings?.defaultGstRate ?? 5)}%)</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Tariff Includes GST (Net ₹{editGuestRoomRate})</div>
                  </button>
                </div>
              </div>

              {/* Extra Bed / Mattress & Discount Row */}
        <GuestEditBilling model={model} />

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Address</label>
                <input
                  type="text"
                  value={editGuestAddress}
                  onChange={e => setEditGuestAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449]"
                />
              </div>

              {/* Live Recalculated Stay Summary (Centralized buildStayBill — All Charges Included!) */}
              {(() => {
                const calc = computeEditGuestBill();
                if (!calc) return null;
                return (
                  <div className="bg-[#FFFDF7] text-[#263449] p-3.5 rounded-xl font-mono text-[11px] space-y-2 border-2 border-[#E6D9B3]">
                    <div className="flex justify-between items-center border-b border-[#E6D9B3] pb-1.5">
                      <span className="text-[color:var(--ds-accent-dark,#8B691E)] font-bold uppercase">
                        Live Updated Stay Summary ({calc.nights} Night{calc.nights > 1 ? 's' : ''})
                      </span>
                      <span className="text-[#263449] font-bold bg-[#FBF4E0] px-2 py-0.5 rounded border border-[#E6D9B3]">
                        Room {editGuestRoomNo}
                      </span>
                    </div>
                    <div className={`grid grid-cols-2 ${calc.extraPersonChargeApplied > 0 ? 'sm:grid-cols-6' : 'sm:grid-cols-5'} gap-2`}>
                      <div>
                        <span className="text-[#5A6B82] block text-[9px] uppercase font-semibold">Room + Extra Bed</span>
                        <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{calc.roomAndBed.toLocaleString('en-IN')}</span>
                      </div>
                      {calc.extraPersonChargeApplied > 0 && (
                        <div>
                          <span className="text-purple-700 block text-[9px] uppercase font-semibold">Extra Person</span>
                          <span className="font-bold text-purple-900">₹{calc.extraPersonChargeApplied.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-[#5A6B82] block text-[9px] uppercase font-semibold">Other Stay Charges</span>
                        <span className="font-bold text-[#263449]">₹{Math.max(0, calc.otherStayCharges - calc.extraPersonChargeApplied).toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-[#5A6B82] block text-[9px] uppercase font-semibold">Discount / GST ({calc.gstRate}%)</span>
                        <span className="font-bold text-[color:var(--ds-accent-dark,#8B691E)]">-₹{calc.discountVal.toLocaleString('en-IN')} / +₹{calc.gstAmt.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-[#5A6B82] block text-[9px] uppercase font-semibold">Grand Total</span>
                        <span className="font-extrabold text-[color:var(--ds-primary,#17120F)] text-xs">₹{calc.grandTotal.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-[#5A6B82] block text-[9px] uppercase font-semibold">Paid / Balance Due</span>
                        <span className={`font-extrabold text-xs block ${calc.netDue > 0 ? 'text-[#D92D4B]' : 'text-[#15805D]'}`}>
                          {calc.netDue > 0 ? `₹${calc.netDue.toLocaleString('en-IN')} Due` : '₹0 (Paid)'}
                        </span>
                        <span className="text-[9.5px] text-emerald-700 font-bold">
                          Paid: ₹{calc.totalPaid.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-luxury-brown-200">
                <button
                  type="button"
                  disabled={isSavingCheckoutRevision}
                onClick={() => setEditingInHouseGuest(null)}
                  className="px-4 py-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#263449] border border-luxury-brown-200 font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingCheckoutRevision}
                  onClick={() => applyEditInHouseGuestChanges(true)}
                  className="px-4 py-2 bg-[#263449] hover:bg-slate-800 text-white font-bold rounded-lg shadow cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Save & Open Invoice
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a9822d] text-white font-bold rounded-lg shadow cursor-pointer"
                >
                  {isSavingCheckoutRevision ? 'Saving revision…' : 'Save Updated Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
