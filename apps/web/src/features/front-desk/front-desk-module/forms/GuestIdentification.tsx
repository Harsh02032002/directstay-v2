import React from 'react';
import { Trash2, Users, Upload } from 'lucide-react';
import { getIdInputHint, sanitizeIdNumberInput } from '@directstay/shared/validation/idValidation';
import type { ScreenModel } from '../types';

export default function GuestIdentification({ model }: { model: ScreenModel }) {
  const {
    additionalOccupants, setAdditionalOccupants,
  } = model;

  return (
    <>
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-600" />
                    Additional Occupants ({additionalOccupants.length}) — Auto-Carries to Check-In
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAdditionalOccupants((prev) => [
                        ...prev,
                        {
                          id: `occ-${Date.now()}`,
                          name: '',
                          age: 26,
                          gender: 'Female',
                          idNumber: '',
                          docType: 'Aadhaar Card',
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                  >
                    + Add Co-Occupant
                  </button>
                </div>

                {additionalOccupants.map((occ, idx) => (
                  <div
                    key={occ.id}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <input
                      type="text"
                      value={occ.name}
                      onChange={(e) =>
                        setAdditionalOccupants((prev) =>
                          prev.map((o) => (o.id === occ.id ? { ...o, name: e.target.value } : o))
                        )
                      }
                      placeholder={`Co-Guest #${idx + 2} Name`}
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                    <input
                      type="number"
                      value={occ.age}
                      onChange={(e) =>
                        setAdditionalOccupants((prev) =>
                          prev.map((o) =>
                            o.id === occ.id ? { ...o, age: Number(e.target.value) } : o
                          )
                        )
                      }
                      placeholder="Age"
                      className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                    <select
                      value={occ.gender}
                      onChange={(e) =>
                        setAdditionalOccupants((prev) =>
                          prev.map((o) =>
                            o.id === occ.id ? { ...o, gender: e.target.value as any } : o
                          )
                        )
                      }
                      className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                    </select>
                    <input
                      type="text"
                      inputMode={getIdInputHint(occ.docType || 'Aadhaar Card').inputMode}
                      maxLength={getIdInputHint(occ.docType || 'Aadhaar Card').maxLength}
                      value={occ.idNumber}
                      onChange={(e) =>
                        setAdditionalOccupants((prev) =>
                          prev.map((o) =>
                            o.id === occ.id
                              ? {
                                  ...o,
                                  idNumber: sanitizeIdNumberInput(
                                    o.docType || 'Aadhaar Card',
                                    e.target.value
                                  ),
                                }
                              : o
                          )
                        )
                      }
                      placeholder={getIdInputHint(occ.docType || 'Aadhaar Card').placeholder}
                      className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                    <label className="col-span-2 px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3 shrink-0" />
                      <span>{occ.docImage ? 'ID Added ✓' : 'Upload ID'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              const imgData = reader.result;
                              setAdditionalOccupants((prev) =>
                                prev.map((o) =>
                                  o.id === occ.id ? { ...o, docImage: imgData } : o
                                )
                              );
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setAdditionalOccupants((prev) => prev.filter((o) => o.id !== occ.id))
                      }
                      className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
    </>
  );
}
