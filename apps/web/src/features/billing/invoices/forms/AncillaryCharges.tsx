import React from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function AncillaryCharges({ model }: { model: ScreenModel }) {
  const {
    setChargeCategory, setChargeDescription, setChargeAmount, chargeCategory, chargeDescription,
    handleAddExtraAncillaryCharge, chargeAmount, activeCheckin, handleDeleteAncillaryCharge,
  } = model;

  return (
    <>
                  <div className="space-y-3 p-4 border-2 border-[#9E2A2B]/25 bg-[#9E2A2B]/5 rounded-xl">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#9E2A2B]/15 pb-2">
                      <div>
                        <h4 className="text-xs uppercase font-mono tracking-wider text-[#9E2A2B] font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" /> Room Inspection & Damage / Fine / Extra Charges Box
                        </h4>
                        <p className="text-[10px] text-slate-600 mt-0.5">
                          Record any room damage, breakage, or extra inspection charges below:
                        </p>
                      </div>
                    </div>

                    {/* Quick Damage / Fine Presets */}
                    <div className="space-y-1">
                      <span className="text-[9.5px] font-mono uppercase font-bold text-slate-500 block">
                        Quick Room Damage / Fine Presets (Click to Fill):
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
                              setChargeCategory('Damage');
                              setChargeDescription(`Damage Fine: ${preset.label}`);
                              setChargeAmount(preset.amt);
                            }}
                            className="px-2.5 py-1 bg-white hover:bg-rose-100 text-[#9E2A2B] border border-rose-200 rounded-lg text-[10px] font-mono font-bold transition cursor-pointer"
                          >
                            + {preset.label} (₹{preset.amt})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Add charge mini-form */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-3 space-y-1">
                        <span className="text-[10px] font-mono text-gray-500 uppercase block">Charge Category</span>
                        <select
                          value={chargeCategory}
                          onChange={(e) => setChargeCategory(e.target.value as any)}
                          className="w-full px-3 py-1.5 border bg-white rounded-lg text-xs font-bold"
                        >
                          <option value="Damage">Damage Penalty / Fine</option>
                          <option value="Food">Food / Room Kitchen</option>
                          <option value="Laundry">Laundry Service</option>
                          <option value="Late Checkout">Late Checkout Fees</option>
                          <option value="Other">Other Miscellaneous</option>
                        </select>
                      </div>

                      <div className="md:col-span-4 space-y-1">
                        <span className="text-[10px] font-mono text-gray-500 uppercase block">Item Description / Note</span>
                        <input
                          type="text"
                          placeholder="e.g. Dinner, Tea, Laundry (Optional)"
                          value={chargeDescription}
                          onChange={(e) => setChargeDescription(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddExtraAncillaryCharge();
                            }
                          }}
                          className="w-full px-3 py-1.5 border bg-white rounded-lg text-xs"
                        />
                      </div>

                      <div className="md:col-span-3 space-y-1">
                        <span className="text-[10px] font-mono text-gray-500 uppercase block">Cost (₹) *</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="Enter cost (₹)"
                          value={chargeAmount > 0 ? chargeAmount : ''}
                          onChange={(e) => setChargeAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddExtraAncillaryCharge();
                            }
                          }}
                          className="w-full px-3 py-1.5 border bg-white rounded-lg text-xs font-mono font-bold text-luxury-brown-950"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="button"
                          onClick={handleAddExtraAncillaryCharge}
                          className="w-full py-1.5 px-3 bg-[#9E2A2B] text-white font-bold rounded-lg hover:bg-[#802223] transition-all cursor-pointer text-xs flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      </div>
                    </div>

                    {/* Active charges list */}
                    {activeCheckin.extraCharges && activeCheckin.extraCharges.length > 0 ? (
                      <div className="border bg-white rounded-lg divide-y overflow-hidden max-h-32 overflow-y-auto">
                        {activeCheckin.extraCharges.map((ec) => (
                          <div key={ec.id} className="p-2 flex justify-between items-center text-xs">
                            <div>
                              <span className="font-bold text-[#9E2A2B] uppercase font-mono text-[9px] mr-2">[{ec.category}]</span>
                              <span className="text-gray-700">{ec.description}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-gray-900">₹{ec.amount}</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteAncillaryCharge(ec.id)}
                                className="text-rose-600 hover:bg-rose-50 p-1 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-gray-400 italic">No extra ancillary charges logged yet for this stay.</p>
                    )}
                  </div>
    </>
  );
}
