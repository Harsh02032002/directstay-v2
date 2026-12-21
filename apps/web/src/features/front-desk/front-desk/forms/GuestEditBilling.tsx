import React from 'react';
import { ExtraCharge } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { SplitMode } from '../utils/paymentTypes';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function GuestEditBilling({ model }: { model: ScreenModel }) {
  const {
    editGuestHasExtraBed, setEditGuestHasExtraBed, editGuestExtraBedCount, setEditGuestExtraBedCount,
    editGuestExtraBedRate, setEditGuestExtraBedRate, editGuestHasExtraPerson, setEditGuestHasExtraPerson,
    editGuestExtraPersonCount, setEditGuestExtraPersonCount, rooms, editGuestRoomNo,
    editGuestExtraPersonRate, setEditGuestExtraPersonRate, editGuestExtraCharges,
    setEditExtraChargesDirty, setEditGuestExtraCharges, editNewSvcCategory, setEditNewSvcCategory,
    editNewSvcDesc, setEditNewSvcDesc, editNewSvcAmount, setEditNewSvcAmount, editGuestCheckInDate,
    editGuestDiscount, setEditGuestDiscount, editHybridPay, editSplitTotal, editGuestAdvance,
    setEditPaymentDirty, setEditGuestAdvance, editGuestPaymentMethod, setEditGuestPaymentMethod,
    editCustomPayLabel, setEditCustomPayLabel, handleToggleHybridPay, getEditGrandTotal, SPLIT_MODES,
    editSplit, setEditSplit, editSplitOtherLabel, setEditSplitOtherLabel,
  } = model;

  return (
    <>
              <div className="bg-[#FAFBFD] border border-luxury-brown-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-bold text-[#263449] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editGuestHasExtraBed}
                      onChange={e => setEditGuestHasExtraBed(e.target.checked)}
                      className="rounded border-luxury-brown-300 text-[color:var(--ds-accent,#C49A3A)] focus:ring-[color:var(--ds-accent,#C49A3A)]"
                    />
                    <span>Add Extra Bed / Mattress Charges</span>
                  </label>
                  {editGuestHasExtraBed && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">Beds:</span>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={editGuestExtraBedCount}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={e => setEditGuestExtraBedCount(Math.max(1, Number(e.target.value) || 1))}
                          className="w-14 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono font-bold text-[#263449]"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">Rate/Night (₹):</span>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={editGuestExtraBedRate}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={e => setEditGuestExtraBedRate(Math.max(0, Number(e.target.value) || 0))}
                          className="w-20 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono font-bold text-[color:var(--ds-accent,#C49A3A)]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Extra Person Row (Auto-synced with Room Base Occupancy + Manual Override) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-luxury-brown-200/60">
                  <label className="inline-flex items-center gap-2 font-bold text-[#263449] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editGuestHasExtraPerson}
                      onChange={e => {
                        const on = e.target.checked;
                        setEditGuestHasExtraPerson(on);
                        if (on && editGuestExtraPersonCount <= 0) {
                          setEditGuestExtraPersonCount(1);
                        }
                        if (!on) {
                          setEditGuestExtraPersonCount(0);
                        }
                      }}
                      className="rounded border-luxury-brown-300 text-[color:var(--ds-accent,#C49A3A)] focus:ring-[color:var(--ds-accent,#C49A3A)]"
                    />
                    <span>Extra Person Charges</span>
                    <span className="text-[10px] font-normal text-slate-500">
                      (Base Occ: {Math.max(1, Number(rooms.find(r => r.number === editGuestRoomNo)?.baseOccupancy) || 2)})
                    </span>
                  </label>
                  {editGuestHasExtraPerson && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">Persons:</span>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={editGuestExtraPersonCount}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={e => setEditGuestExtraPersonCount(Math.max(1, Number(e.target.value) || 1))}
                          className="w-14 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono font-bold text-[#263449]"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-slate-500">Rate/Night (₹):</span>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={editGuestExtraPersonRate}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={e => setEditGuestExtraPersonRate(Math.max(0, Number(e.target.value) || 0))}
                          className="w-20 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono font-bold text-[color:var(--ds-accent,#C49A3A)]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Extra Services (Water, Laundry, Other) Editing */}
                <div className="pt-2 border-t border-luxury-brown-200/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-[#263449]">
                      Extra Service Charges ({editGuestExtraCharges.length})
                    </span>
                  </div>
                  {editGuestExtraCharges.length > 0 && (
                    <div className="space-y-1.5">
                      {editGuestExtraCharges.map((ec, idx) => (
                        <div key={ec.id || idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            value={ec.description}
                            onChange={e => {
                              setEditExtraChargesDirty(true);
                              const val = e.target.value;
                              setEditGuestExtraCharges(prev =>
                                prev.map((item, i) => (i === idx ? { ...item, description: val } : item))
                              );
                            }}
                            className="col-span-7 px-2 py-1 bg-white border border-luxury-brown-200 rounded text-xs text-[#263449]"
                          />
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={ec.amount}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={e => {
                              setEditExtraChargesDirty(true);
                              const amt = Math.max(0, Number(e.target.value) || 0);
                              setEditGuestExtraCharges(prev =>
                                prev.map((item, i) => (i === idx ? { ...item, amount: amt } : item))
                              );
                            }}
                            className="col-span-3 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono font-bold text-xs text-[#263449] text-right"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setEditExtraChargesDirty(true);
                              setEditGuestExtraCharges(prev => prev.filter((_, i) => i !== idx));
                            }}
                            className="col-span-2 px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[10px] font-bold cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-12 gap-1.5 items-center">
                    <select
                      value={editNewSvcCategory}
                      onChange={e => setEditNewSvcCategory(e.target.value as ExtraCharge['category'])}
                      className="col-span-3 px-2 py-1 bg-white border border-luxury-brown-200 rounded text-[11px] text-[#263449]"
                    >
                      <option value="Water Bottle">Water Bottle</option>
                      <option value="Laundry">Laundry</option>
                      <option value="Food">Food</option>
                      <option value="Other">Other</option>
                    </select>
                    <input
                      type="text"
                      value={editNewSvcDesc}
                      onChange={e => setEditNewSvcDesc(e.target.value)}
                      placeholder="Service description"
                      className="col-span-5 px-2 py-1 bg-white border border-luxury-brown-200 rounded text-xs text-[#263449]"
                    />
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={editNewSvcAmount}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={e => setEditNewSvcAmount(e.target.value)}
                      placeholder="₹"
                      className="col-span-2 px-2 py-1 bg-white border border-luxury-brown-200 rounded font-mono text-xs text-[#263449]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = r2(Math.max(0, Number(editNewSvcAmount) || 0));
                        if (amt <= 0) return;
                        setEditExtraChargesDirty(true);
                        setEditGuestExtraCharges(prev => [
                          ...prev,
                          {
                            id: `ec-edit-${Date.now()}-${prev.length}`,
                            category: editNewSvcCategory,
                            description: editNewSvcDesc.trim() || editNewSvcCategory,
                            amount: amt,
                            dateTime: editGuestCheckInDate || getTodayIst(),
                          },
                        ]);
                        setEditNewSvcDesc('');
                        setEditNewSvcAmount('');
                      }}
                      className="col-span-2 px-2 py-1 bg-[#FDF8ED] hover:bg-[#FBF4E0] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded text-[11px] font-bold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-luxury-brown-200/60">
                  <div>
                    <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Discount (₹)</label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={editGuestDiscount}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={e => setEditGuestDiscount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-rose-700 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                      Advance / Amount Paid (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={editHybridPay ? editSplitTotal : editGuestAdvance}
                      readOnly={editHybridPay}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={e => {
                        setEditPaymentDirty(true);
                        setEditGuestAdvance(Math.max(0, Number(e.target.value) || 0));
                      }}
                      className={`w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-emerald-700 font-mono font-bold ${
                        editHybridPay ? 'bg-emerald-50 cursor-not-allowed' : 'bg-white'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Payment Mode</label>
                    {editHybridPay ? (
                      <div className="w-full px-3 py-2 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 font-bold">
                        Hybrid (Split)
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <select
                          value={editGuestPaymentMethod}
                          onChange={e => {
                            setEditPaymentDirty(true);
                            setEditGuestPaymentMethod(e.target.value as any);
                          }}
                          className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-bold"
                        >
                          <option value="UPI">UPI / QR Scan</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Online">Online / NEFT</option>
                          <option value="Custom">Custom / Type Manually...</option>
                        </select>
                        {editGuestPaymentMethod === 'Custom' && (
                          <input
                            type="text"
                            value={editCustomPayLabel}
                            onChange={e => {
                              setEditPaymentDirty(true);
                              setEditCustomPayLabel(e.target.value);
                            }}
                            placeholder="Type how guest paid (e.g. Paytm, Cheque, Wallet)"
                            className="w-full px-3 py-1.5 bg-white border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs text-[#263449] font-semibold"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Hybrid / Split Payment */}
                  <div className="sm:col-span-3 space-y-2.5">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none font-bold text-[#263449] text-xs bg-[#FDF8ED] px-3 py-2 rounded-lg border border-[color:var(--ds-accent,#C49A3A)]/50">
                      <input
                        type="checkbox"
                        checked={editHybridPay}
                        onChange={e => handleToggleHybridPay(e.target.checked)}
                        className="w-4 h-4 accent-[color:var(--ds-accent,#C49A3A)] cursor-pointer"
                      />
                      Hybrid / Split Payment
                      <span className="font-normal text-slate-600">(e.g. ₹2000 Cash + baaki UPI / Card / Custom)</span>
                    </label>

                    {editHybridPay && (() => {
                      const grand = getEditGrandTotal();
                      const remaining = Math.max(0, r2(grand - editSplitTotal));
                      const over = editSplitTotal > grand;
                      return (
                        <div className="p-3 bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-xl space-y-2.5">
                          <p className="text-[11px] text-slate-600">
                            Enter the exact total amount collected from the guest across Cash, UPI, Card, Bank, or Custom payment modes below:
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {SPLIT_MODES.map(m => (
                              <div key={m}>
                                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                                  {m === 'Bank' ? 'Bank / Online' : m === 'Other' ? 'Custom / Other' : m} (₹)
                                </label>
                                <input
                                  type="number"
                                  step="any"
                                  min={0}
                                  value={editSplit[m]}
                                  placeholder="0"
                                  onChange={e => {
                                    setEditPaymentDirty(true);
                                    setEditSplit(prev => ({
                                      ...prev,
                                      [m]: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0),
                                    }));
                                  }}
                                  className="w-full px-2.5 py-2 bg-white border border-luxury-brown-200 rounded-lg font-mono font-bold text-[#263449]"
                                />
                              </div>
                            ))}
                          </div>
                          <div>
                            <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                              Custom Payment Mode / Detail (e.g. GPay, PhonePe, Cheque, Voucher)
                            </label>
                            <input
                              type="text"
                              value={editSplitOtherLabel}
                              onChange={e => {
                                setEditPaymentDirty(true);
                                setEditSplitOtherLabel(e.target.value);
                              }}
                              placeholder="e.g. Paytm QR / Cheque / Company Transfer..."
                              className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="font-bold text-emerald-800">
                              Total Paid: ₹{editSplitTotal.toLocaleString('en-IN')}
                              {SPLIT_MODES.filter(m => (Number(editSplit[m]) || 0) > 0).length > 0 && (
                                <span className="text-slate-600 font-normal">
                                  {' '}(
                                  {SPLIT_MODES.filter(m => (Number(editSplit[m]) || 0) > 0)
                                    .map(m => `${m === 'Other' ? (editSplitOtherLabel.trim() || 'Other') : m} ₹${Number(editSplit[m])}`)
                                    .join(' + ')}
                                  )
                                </span>
                              )}
                            </span>
                            <span className={`font-bold ${over ? 'text-rose-700' : remaining > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                              {over
                                ? `Paid is ₹${r2(editSplitTotal - grand).toLocaleString('en-IN')} more than the bill`
                                : remaining > 0
                                ? `Remaining: ₹${remaining.toLocaleString('en-IN')}`
                                : 'Fully paid'}
                            </span>
                          </div>
                          {remaining > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              <span className="text-[10px] text-slate-600 self-center font-semibold">Baaki ₹{remaining.toLocaleString('en-IN')} daalo:</span>
                              {(['Cash', 'UPI', 'Card', 'Bank'] as SplitMode[]).map(m => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setEditPaymentDirty(true);
                                    setEditSplit(prev => ({ ...prev, [m]: (Number(prev[m]) || 0) + remaining }));
                                  }}
                                  className="px-2.5 py-1 bg-white hover:bg-[#FBF4E0] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-lg text-[11px] font-bold text-[#263449] cursor-pointer"
                                >
                                  + {m === 'Bank' ? 'Bank / Online' : m}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
    </>
  );
}
