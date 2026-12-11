import React from 'react';
import { Users, Plus, Trash2 } from 'lucide-react';
import { getIdInputHint, sanitizeIdNumberInput } from '@directstay/shared/validation/idValidation';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function LegacyAdditionalGuests({ model }: { model: ScreenModel }) {
  const {
    handleAddSecondaryGuest, secondaryGuests, handleRemoveSecondaryGuest, handleSecondaryGuestChange,
  } = model;

  return (
    <>
            <div className="space-y-4 border-t border-luxury-brown-100/40 pt-5">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-luxury-brown-100/60 pb-1.5">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#9E2A2B]" />
                  <h3 className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold">III. Secondary Roommates / Companions</h3>
                </div>
                <button
                  type="button"
                  onClick={handleAddSecondaryGuest}
                  className="px-3.5 py-1.5 bg-luxury-brown-900 border border-luxury-gold-450 hover:bg-luxury-brown-800 text-luxury-gold-300 font-bold rounded-lg text-xs flex items-center gap-1 shadow-xs transition-transform active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Guest
                </button>
              </div>

              {secondaryGuests.length === 0 ? (
                <div className="bg-slate-50 border border-dashed border-slate-300 p-6 text-center text-xs italic text-slate-500 rounded-xl">
                  No additional companions appended yet. Under-occupancy rules represent single check-in defaults.
                </div>
              ) : (
                <div className="space-y-4 animate-fade-in pr-1">
                  {secondaryGuests.map((sg, idx) => (
                    <div key={idx} className="bg-luxury-beige-50/20 border border-luxury-brown-200 rounded-xl p-4 space-y-3 relative">
                      <div className="flex justify-between items-center border-b pb-1.5 border-dashed border-luxury-brown-200">
                        <span className="font-serif text-xs font-bold text-luxury-brown-950">Companion Profile #{idx + 2}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSecondaryGuest(idx)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div className="space-y-0.5 col-span-2">
                          <label className="text-[10px] font-mono text-luxury-brown-550 uppercase font-bold block">First & Last Name *</label>
                          <input
                            type="text"
                            required
                            value={sg.fullName}
                            onChange={(e) => handleSecondaryGuestChange(idx, 'fullName', e.target.value)}
                            placeholder="Full Companion Name"
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-950 font-bold"
                          />
                        </div>

                        <div className="space-y-0.5">
                          <label className="text-[10px] font-mono text-luxury-brown-550 uppercase font-bold block">Nationality *</label>
                          <input
                            type="text"
                            required
                            value={sg.nationality}
                            onChange={(e) => handleSecondaryGuestChange(idx, 'nationality', e.target.value)}
                            placeholder="Indian / Foreigner"
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-950 font-bold uppercase font-mono"
                          />
                        </div>

                        <div className="space-y-0.5">
                          <label className="text-[10px] font-mono text-luxury-brown-555 block uppercase font-bold">ID Document Type *</label>
                          <CustomizableSelect
                            value={sg.idType || 'Aadhaar'}
                            onChange={(e) => handleSecondaryGuestChange(idx, 'idType', e.target.value)}
                            className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900 font-semibold"
                          >
                            <option value="Aadhaar">Aadhaar Card</option>
                            <option value="Passport">Passport</option>
                            <option value="Driving License">Driving License</option>
                            <option value="Voter ID">Voter ID</option>
                            <option value="Other">Other ID</option>
                          </CustomizableSelect>
                        </div>

                        <div className="space-y-0.5 col-span-4 md:col-span-2">
                          <label className="text-[10px] font-mono text-luxury-brown-555 block uppercase font-bold">ID Certificate Number *</label>
                          <input
                            type="text"
                            required
                            inputMode={getIdInputHint(sg.idType || 'Aadhaar').inputMode}
                            maxLength={getIdInputHint(sg.idType || 'Aadhaar').maxLength}
                            value={sg.idNumber || ''}
                            onChange={(e) =>
                              handleSecondaryGuestChange(
                                idx,
                                'idNumber',
                                sanitizeIdNumberInput(sg.idType || 'Aadhaar', e.target.value)
                              )
                            }
                            placeholder={getIdInputHint(sg.idType || 'Aadhaar').placeholder}
                            className="w-full px-3 py-1.5 border border-luxury-brown-250 rounded-lg text-xs bg-white text-luxury-brown-950 font-mono font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
    </>
  );
}
