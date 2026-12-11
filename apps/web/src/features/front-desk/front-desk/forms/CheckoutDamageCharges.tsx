import React from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function CheckoutDamageCharges({ model }: { model: ScreenModel }) {
  const {
    coHasDamageFine, setCoHasDamageFine, setCoDamageDesc, setCoDamageAmount, coDamageDesc, coDamageAmount,
    handleAddFineToConfirmGuest, checkoutConfirmGuest, handleRemoveChargeFromConfirmGuest,
    onUpdateLostAndFoundItems, setCoLfOpen, coLfOpen, coLfItemName, setCoLfItemName, coLfCategory,
    setCoLfCategory, coLfStorage, setCoLfStorage, handleLogFoundItemAtCheckout, coLfNotes, setCoLfNotes,
  } = model;

  return (
    <>
                <div className={`p-4 rounded-xl border-2 space-y-3 transition-all ${coHasDamageFine ? 'bg-rose-50/85 border-rose-300' : 'bg-[#FFFDF7] border-[color:var(--ds-accent,#C49A3A)]/50'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-200/60 pb-2.5">
                    <div>
                      <h4 className="font-serif font-bold text-[color:var(--ds-primary,#17120F)] text-sm flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-[#D92D4B]" /> 2. Room Damage & Breakage Fine Box
                      </h4>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        If any room property was damaged or broken during the stay, add the applicable fine below:
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCoHasDamageFine(false);
                          setCoDamageDesc('');
                          setCoDamageAmount(0);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-all ${
                          !coHasDamageFine
                            ? 'bg-[#15805D] text-white border-[#15805D] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        ✓ Room OK (₹0 Fine)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCoHasDamageFine(true)}
                        className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-all ${
                          coHasDamageFine
                            ? 'bg-[#D92D4B] text-white border-[#D92D4B] shadow-xs'
                            : 'bg-white text-[#D92D4B] border-rose-300 hover:bg-rose-50'
                        }`}
                      >
                        ⚠️ Add Damage Fine
                      </button>
                    </div>
                  </div>

                  {/* Quick Fine Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">
                      Quick Damage / Fine Presets (Click to Fill):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Broken Glass / Crockery', amt: 500 },
                        { label: 'Bed Sheet / Towel Stain', amt: 800 },
                        { label: 'Room Key / Card Lost', amt: 500 },
                        { label: 'TV / Remote / AC Damage', amt: 2000 },
                        { label: 'Smoking / Property Fine', amt: 1500 },
                      ].map(preset => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setCoHasDamageFine(true);
                            setCoDamageDesc(preset.label);
                            setCoDamageAmount(preset.amt);
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[10.5px] font-mono font-bold transition cursor-pointer"
                        >
                          + {preset.label} (₹{preset.amt})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Fine Description + Amount Input */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-rose-900 block">
                        Damaged Item / Fine Reason
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Broken Glass, Towel Stain, Key Lost..."
                        value={coDamageDesc}
                        onChange={e => {
                          setCoDamageDesc(e.target.value);
                          if (e.target.value.trim()) setCoHasDamageFine(true);
                        }}
                        className="w-full px-3 py-2 border border-rose-300 rounded-lg bg-white text-xs text-[color:var(--ds-primary,#17120F)] font-medium focus:outline-none focus:border-[#D92D4B]"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-rose-900 block">
                        Fine Amount (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="₹0"
                        value={coDamageAmount || ''}
                        onChange={e => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setCoDamageAmount(val);
                          if (val > 0) setCoHasDamageFine(true);
                        }}
                        className="w-full px-3 py-2 border border-rose-300 rounded-lg bg-white text-xs font-mono font-extrabold text-[#D92D4B] focus:outline-none focus:border-[#D92D4B]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleAddFineToConfirmGuest}
                        className="w-full px-3 py-2 bg-[#D92D4B] hover:bg-[#B4223B] text-white font-mono font-bold rounded-lg text-xs flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add to Bill
                      </button>
                    </div>
                  </div>

                  {/* List of added Fines / Extra Charges */}
                  {(checkoutConfirmGuest.extraCharges || []).filter(ec => Number(ec.amount) > 0).length > 0 && (
                    <div className="pt-2">
                      <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block mb-1">
                        Logged Extra Charges & Damage Fines on Bill:
                      </span>
                      <div className="border border-rose-200 rounded-lg bg-white divide-y divide-slate-100 max-h-28 overflow-y-auto">
                        {(checkoutConfirmGuest.extraCharges || [])
                          .filter(ec => Number(ec.amount) > 0)
                          .map(ec => (
                            <div key={ec.id} className="px-3 py-1.5 flex justify-between items-center text-xs">
                              <div>
                                <span className="font-mono font-bold text-[#D92D4B] text-[10px] uppercase mr-2">
                                  [{ec.category || 'Charge'}]
                                </span>
                                <span className="font-medium text-[#263449]">{ec.description}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[color:var(--ds-primary,#17120F)]">₹{Number(ec.amount).toLocaleString('en-IN')}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveChargeFromConfirmGuest(ec.id)}
                                  className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer"
                                  title="Remove Charge"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                  {/* Lost & Found Quick Registration during Checkout */}
                  {onUpdateLostAndFoundItems && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-amber-950">
                          🧳 Item Left Behind in Room {checkoutConfirmGuest.roomNumber}?
                        </span>
                        <button
                          type="button"
                          onClick={() => setCoLfOpen((v) => !v)}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[10.5px] cursor-pointer"
                        >
                          {coLfOpen ? 'Hide Form' : '+ Register Found Item'}
                        </button>
                      </div>
                      {coLfOpen && (
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={coLfItemName}
                              onChange={(e) => setCoLfItemName(e.target.value)}
                              placeholder="Item Name (e.g., Charger, Watch)"
                              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                            />
                            <CustomizableSelect
                              value={coLfCategory}
                              onChange={(e) => setCoLfCategory(e.target.value)}
                              className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold"
                            >
                              <option value="Electronics">Electronics</option>
                              <option value="Documents/Wallet">Documents/Wallet</option>
                              <option value="Jewelry">Jewelry</option>
                              <option value="Clothing">Clothing</option>
                              <option value="Bags & Luggage">Bags &amp; Luggage</option>
                              <option value="Keys & Cards">Keys &amp; Cards</option>
                              <option value="Others">Others</option>
                            </CustomizableSelect>
                            <input
                              type="text"
                              value={coLfStorage}
                              onChange={(e) => setCoLfStorage(e.target.value)}
                              placeholder="Storage Location"
                              className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleLogFoundItemAtCheckout(checkoutConfirmGuest)}
                              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-400 font-bold text-xs cursor-pointer"
                            >
                              + Save
                            </button>
                          </div>
                          <input
                            type="text"
                            value={coLfNotes}
                            onChange={(e) => setCoLfNotes(e.target.value)}
                            placeholder="Optional notes (where found, color, brand...)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
    </>
  );
}
