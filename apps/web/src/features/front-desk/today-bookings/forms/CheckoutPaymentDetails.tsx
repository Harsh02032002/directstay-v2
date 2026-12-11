import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { Shield, Plus, Trash2, CreditCard } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CheckoutPaymentDetails({ model }: { model: ScreenModel }) {
  const {
    getCheckoutFinancialSummary, checkoutCheckIn, setCheckoutGstRate, configuredDefaultGst,
    checkoutGstRate, hasRoomDamageFine, setHasRoomDamageFine, setNoDamage, setDamageItemDesc,
    setDamageFineAmount, damageItemDesc, damageFineAmount, handleAddDamageFineToStay, newChargeCategory,
    setNewChargeCategory, newChargeDesc, setNewChargeDesc, newChargeAmount, setNewChargeAmount,
    handleAddLocalExtraCharge, handleRemoveLocalExtraCharge, settleAmount, setSettleAmount, settleMethod,
    setSettleHybridRows, setSettleMethod, settleHybridRows, settleNotes, setSettleNotes,
    handleAddLocalPayment,
  } = model;

  return (
    <>
              <div className="lg:col-span-7 space-y-4">
                
                {/* Live Invoice Financial Ledger */}
                {(() => {
                  const summary = getCheckoutFinancialSummary(checkoutCheckIn);
                  return (
                    <div className="bg-luxury-brown-950 text-white p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-3 font-mono">
                      <div className="flex justify-between items-center border-b border-white/15 pb-2">
                        <span className="font-serif font-bold text-luxury-gold-200 text-xs">STAY LEDGER SUMMARY</span>
                        <span className="text-[10px] text-white/60">Duration: {summary.nights} {summary.nights === 1 ? 'Night' : 'Nights'}</span>
                      </div>

                      <div className="space-y-1.5 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-white/60">Booking Price:</span>
                          <span>₹{Number(summary.bookingPrice || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/60">Extra Charges:</span>
                          <span>₹{Number(summary.extraCharges || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/60">Food Charges:</span>
                          <span>₹{Number(summary.foodCharges || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/60">Water Bottle Charges:</span>
                          <span>₹{Number(summary.waterCharges || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between pb-1.5 border-b border-white/10">
                          <span className="text-white/60">Other Charges:</span>
                          <span>₹{Number(summary.otherCharges || 0).toLocaleString()}</span>
                        </div>

                        <div className="flex justify-between font-bold text-white/90 pt-1">
                          <span>Taxable Subtotal:</span>
                          <span>₹{Number(summary.subtotal || 0).toLocaleString()}</span>
                        </div>

                        {/* Direct With GST vs Without GST Switch */}
                        <div className="py-2 border-y border-white/15 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setCheckoutGstRate(configuredDefaultGst > 0 ? configuredDefaultGst : 5)}
                              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                checkoutGstRate > 0
                                  ? 'bg-emerald-600 text-white border-emerald-500'
                                  : 'bg-white/10 text-white/75 border-white/20 hover:bg-white/20'
                              }`}
                            >
                              With GST
                            </button>
                            <button
                              type="button"
                              onClick={() => setCheckoutGstRate(0)}
                              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                checkoutGstRate === 0
                                  ? 'bg-amber-600 text-white border-amber-500'
                                  : 'bg-white/10 text-white/75 border-white/20 hover:bg-white/20'
                              }`}
                            >
                              Without GST
                            </button>
                          </div>
                          {checkoutGstRate > 0 ? (
                            <>
                              <div className="flex justify-between text-white/75">
                                <span>Add: CGST ({(summary.gstRate / 2).toFixed(1).replace(/\.0$/, '')}%):</span>
                                <span>₹{Number(summary.cgst || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between text-white/75">
                                <span>Add: SGST ({(summary.gstRate / 2).toFixed(1).replace(/\.0$/, '')}%):</span>
                                <span>₹{Number(summary.sgst || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between text-[color:var(--ds-accent,#C49A3A)] font-bold">
                                <span>Total GST ({summary.gstRate}% = CGST + SGST):</span>
                                <span>₹{Number(summary.gst || 0).toLocaleString('en-IN')}</span>
                              </div>
                            </>
                          ) : (
                            <div className="text-[10px] text-amber-300 font-bold">
                              Without GST Active — Printed as ROOM BILL (₹0 Tax)
                            </div>
                          )}
                        </div>

                        <div className="flex justify-between font-bold text-luxury-gold-300 pt-1.5 text-xs">
                          <span>Grand Total Bill:</span>
                          <span>₹{Number(summary.grandTotal || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-emerald-400">
                          <span>Advance Paid:</span>
                          <span>- ₹{Number(summary.advancePaid || 0).toLocaleString()}</span>
                        </div>
                        
                        {/* List payments inside ledger */}
                        {(checkoutCheckIn.payments || []).filter(p => p.paymentType !== 'Advance Deposit').map((payment, i) => (
                          <div key={payment.id || i} className="flex justify-between text-teal-300 text-[10px]">
                            <span className="italic">Additional Payment ({payment.paymentMethod} - {payment.dateTime.split('T')[0]}):</span>
                            <span>- ₹{Number(payment.amount || 0).toLocaleString()}</span>
                          </div>
                        ))}

                        <div className="flex justify-between text-teal-400">
                          <span>Additional Payment (Total):</span>
                          <span>- ₹{Number(summary.additionalPayment || 0).toLocaleString()}</span>
                        </div>

                        <div className="flex justify-between text-emerald-400 font-bold border-t border-white/10 pt-1.5">
                          <span>Total Paid:</span>
                          <span>₹{Number(summary.totalPaid || 0).toLocaleString()}</span>
                        </div>

                        {summary.depositBalance > 0 && (
                          <div className="flex justify-between text-amber-400 font-bold border-t border-white/10 pt-1.5">
                            <span>Refund Balance (Deposit Balance):</span>
                            <span>₹{Number(summary.depositBalance || 0).toLocaleString()}</span>
                          </div>
                        )}

                        <div className={`flex justify-between font-serif font-bold text-sm border-t border-white/20 pt-2 ${summary.dueAmount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          <span>Pending Balance Due:</span>
                          <span>{summary.dueAmount > 0 ? `₹${Number(summary.dueAmount || 0).toLocaleString()}` : '₹0.00 (Cleared)'}</span>
                        </div>
                      </div>

                      {summary.isLateCheckout && (
                        <div className="bg-rose-500/10 text-rose-300 text-[9px] p-2 rounded border border-rose-500/20 leading-relaxed">
                          ⚠️ Late Check-Out (Overstay past 12:00 PM). Automatic 1 additional night stay tariff applied.
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* ROOM INSPECTION & DAMAGE / FINE CONFIRMATION BOX */}
                <div className={`p-4 rounded-xl border-2 space-y-3 transition-all ${hasRoomDamageFine ? 'bg-rose-50/80 border-rose-300 shadow-sm' : 'bg-amber-50/60 border-[color:var(--ds-accent-2,#C5A059)]/40'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-200/60 pb-2">
                    <div>
                      <h4 className="font-serif font-bold text-[color:var(--ds-primary,#17120F)] text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-rose-600" /> Room Inspection & Damage / Fine Confirmation
                      </h4>
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        Record any room damage, breakage, or missing item charges below:
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setHasRoomDamageFine(false);
                          setNoDamage(true);
                        }}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer transition-all ${
                          !hasRoomDamageFine
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        ✓ Room OK (₹0 Fine)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHasRoomDamageFine(true);
                          setNoDamage(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer transition-all ${
                          hasRoomDamageFine
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white text-rose-700 border-rose-300 hover:bg-rose-50'
                        }`}
                      >
                        ⚠️ Add Damage / Fine
                      </button>
                    </div>
                  </div>

                  {/* Quick Fine Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[9.5px] font-mono uppercase font-bold text-slate-500 block">
                      Quick Room Damage / Fine Presets (1-Click Add):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Broken Glass / Cup', amt: 500 },
                        { label: 'Bed Sheet / Towel Stain', amt: 800 },
                        { label: 'Room Key / Card Lost', amt: 500 },
                        { label: 'TV / AC / Furniture Damage', amt: 2000 },
                        { label: 'Smoking / Property Fine', amt: 1500 },
                      ].map(preset => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setHasRoomDamageFine(true);
                            setNoDamage(false);
                            setDamageItemDesc(preset.label);
                            setDamageFineAmount(preset.amt);
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[10px] font-mono font-bold transition cursor-pointer"
                        >
                          + {preset.label} (₹{preset.amt})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Damage Item + Fine Amount Input */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end pt-1">
                    <div className="md:col-span-6 space-y-0.5">
                      <label className="text-[9.5px] uppercase font-mono text-rose-900 font-bold">
                        Damaged Item / Fine Reason
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Broken Glass, Mirror Crack, Key Lost, Stain..."
                        value={damageItemDesc}
                        onChange={(e) => {
                          setDamageItemDesc(e.target.value);
                          if (e.target.value.trim()) {
                            setHasRoomDamageFine(true);
                            setNoDamage(false);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 border border-rose-300 rounded-lg bg-white text-xs text-luxury-brown-950 font-medium"
                      />
                    </div>
                    <div className="md:col-span-3 space-y-0.5">
                      <label className="text-[9.5px] uppercase font-mono text-rose-900 font-bold">
                        Fine Amount (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="₹0"
                        value={damageFineAmount || ''}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setDamageFineAmount(val);
                          if (val > 0) {
                            setHasRoomDamageFine(true);
                            setNoDamage(false);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 border border-rose-300 rounded-lg bg-white text-xs font-mono font-extrabold text-rose-700"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <button
                        type="button"
                        onClick={() => handleAddDamageFineToStay()}
                        className="w-full px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-mono font-bold text-xs transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Fine
                      </button>
                    </div>
                  </div>
                </div>

                {/* Tab: Add Ancillary Extra Charge on-the-fly */}
                <div className="bg-luxury-beige-50/50 p-4 rounded-xl border border-luxury-brown-100 space-y-2">
                  <h4 className="font-serif font-bold text-luxury-brown-950 text-[11px] uppercase tracking-wider flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-[color:var(--ds-accent-2,#C5A059)]" /> Log New Room Service / Ancillary Charge
                  </h4>
                  
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                    <div className="md:col-span-3 space-y-0.5">
                      <label className="text-[9px] uppercase font-mono text-gray-400 font-bold">Category</label>
                      <select
                        value={newChargeCategory}
                        onChange={(e) => setNewChargeCategory(e.target.value as any)}
                        className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded bg-white font-medium text-xs text-luxury-brown-950"
                      >
                        <option value="Damage">Room Damage / Fine</option>
                        <option value="Extra">Extra Charges</option>
                        <option value="Food">Food Charges</option>
                        <option value="Water Bottle">Water Bottle Charges</option>
                        <option value="Other">Other Charges</option>
                      </select>
                    </div>

                    <div className="md:col-span-5 space-y-0.5">
                      <label className="text-[9px] uppercase font-mono text-gray-400 font-bold">Item Description</label>
                      <input
                        type="text"
                        placeholder="e.g. 2x Sandwich & Milkshake"
                        value={newChargeDesc}
                        onChange={(e) => setNewChargeDesc(e.target.value)}
                        className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded bg-white text-xs text-luxury-brown-950"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-0.5">
                      <label className="text-[9px] uppercase font-mono text-gray-400 font-bold">Price (₹)</label>
                      <input
                        type="number"
                        placeholder="0"
                        value={newChargeAmount || ''}
                        onChange={(e) => setNewChargeAmount(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded bg-white text-xs text-luxury-brown-950"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <button
                        type="button"
                        onClick={handleAddLocalExtraCharge}
                        className="w-full px-3 py-2 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white rounded font-serif font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Log
                      </button>
                    </div>
                  </div>

                  {/* Table of active logged extras */}
                  {checkoutCheckIn.extraCharges && checkoutCheckIn.extraCharges.length > 0 && (
                    <div className="pt-2">
                      <table className="w-full text-[10px] text-left border border-luxury-brown-100 rounded overflow-hidden">
                        <thead>
                          <tr className="bg-luxury-beige-100 text-luxury-brown-950 font-bold border-b border-luxury-brown-200">
                            <th className="p-1.5 pl-2">Category</th>
                            <th className="p-1.5">Description</th>
                            <th className="p-1.5 text-right">Price</th>
                            <th className="p-1.5 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-luxury-brown-100/50">
                          {checkoutCheckIn.extraCharges.map((c) => (
                            <tr key={c.id}>
                              <td className="p-1.5 pl-2 font-bold text-luxury-brown-850">{c.category}</td>
                              <td className="p-1.5 text-gray-600">{c.description}</td>
                              <td className="p-1.5 text-right font-mono font-bold text-luxury-brown-900">₹{Number(c.amount || 0).toLocaleString()}</td>
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLocalExtraCharge(c.id)}
                                  className="text-rose-600 hover:text-rose-800 transition cursor-pointer"
                                  title="Remove Charge"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mx-auto" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Settle Outstanding Dues Form */}
                {getCheckoutFinancialSummary(checkoutCheckIn).dueAmount > 0 && (
                  <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200/50 space-y-2">
                    <h4 className="font-serif font-bold text-emerald-950 text-[11px] uppercase tracking-wider flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-700" /> Settle Pending Stay Dues Before Checkout
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                      <div className="md:col-span-3 space-y-0.5">
                        <label className="text-[9px] uppercase font-mono text-emerald-800 font-bold">Paying Amount (₹)</label>
                        <input
                          type="number"
                          placeholder="Amount"
                          value={settleAmount || ''}
                          onChange={(e) => setSettleAmount(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-emerald-300 rounded bg-white text-xs text-luxury-brown-950 font-mono font-bold"
                        />
                      </div>

                      <div className="md:col-span-3 space-y-0.5">
                        <label className="text-[9px] uppercase font-mono text-emerald-800 font-bold">Method</label>
                        <select
                          value={settleMethod}
                          onChange={(e) => {
                            const v = e.target.value as any;
                            if (v === 'Hybrid') {
                              setSettleHybridRows(createInitialHybridRows(Number(settleAmount) || 0, ['Cash', 'UPI', 'Card', 'Bank']));
                            }
                            setSettleMethod(v);
                          }}
                          className="w-full px-2 py-1.5 border border-emerald-300 rounded bg-white text-xs font-bold text-luxury-brown-950"
                        >
                          <option value="UPI">UPI Digital</option>
                          <option value="Cash">Cash Currency</option>
                          <option value="Card">Credit Card</option>
                          <option value="Bank">Bank Wire</option>
                          <option value="Hybrid">⇄ Hybrid / Split</option>
                        </select>
                      </div>
                      {settleMethod === 'Hybrid' && (
                        <div className="md:col-span-12">
                          <HybridSplitPaymentBox
                            rows={settleHybridRows}
                            onChange={(rows) => {
                              setSettleHybridRows(rows);
                              const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                              setSettleAmount(sum);
                            }}
                            modes={['Cash', 'UPI', 'Card', 'Bank']}
                            targetAmount={Number(settleAmount) || 0}
                            compact
                          />
                        </div>
                      )}

                      <div className="md:col-span-4 space-y-0.5">
                        <label className="text-[9px] uppercase font-mono text-emerald-800 font-bold">Payment Note / Reference</label>
                        <input
                          type="text"
                          placeholder="e.g. UPI Ref #4512"
                          value={settleNotes}
                          onChange={(e) => setSettleNotes(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-emerald-300 rounded bg-white text-xs text-luxury-brown-950"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="button"
                          onClick={handleAddLocalPayment}
                          className="w-full px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-serif font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow"
                        >
                          Settle
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>
    </>
  );
}
