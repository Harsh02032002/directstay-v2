import React from 'react';
import { Trash2 } from 'lucide-react';
import { useRoomManagementView } from '../context';
import { STANDARD_BED_TYPES } from '../shared';

export const Part8Section: React.FC = () => {
  const {
    rooms,
    formMode,
    isCustomCategoryMode,
    setIsCustomCategoryMode,
    category,
    setCategory,
    rate,
    baseOccupancy,
    setBaseOccupancy,
    maxOccupancy,
    setMaxOccupancy,
    extraPersonCharge,
    setExtraPersonCharge,
    floor,
    bedType,
    allowExtraBed,
    setAllowExtraBed,
    addCreationMode,
    bulkDraftRows,
    setBulkDraftRows,
    knownFloorOptions,
    categories,
    isRestrictedRole,
    handleCategoryChangeInForm,
    handleCustomCategoryInputInForm,
    handleBedTypeChangeInForm,
    handleRateChangeInForm,
  } = useRoomManagementView();
  return (
    <>
{formMode === 'add' && (addCreationMode === 'range' || addCreationMode === 'bulk') && (() => {
                const existingNums = new Set(rooms.map(r => String(r.number).trim()));
                const batchCounts = new Map<string, number>();
                bulkDraftRows.forEach(r => {
                  const k = String(r.number || '').trim();
                  if (k) batchCounts.set(k, (batchCounts.get(k) || 0) + 1);
                });
                const existingSkipCount = bulkDraftRows.filter(r => {
                  const k = String(r.number || '').trim();
                  return Boolean(k && existingNums.has(k));
                }).length;
                const batchDupCount = bulkDraftRows.filter(r => {
                  const k = String(r.number || '').trim();
                  return Boolean(k && !existingNums.has(k) && (batchCounts.get(k) || 0) > 1);
                }).length;
                const invalidCount = bulkDraftRows.filter(r => {
                  const k = String(r.number || '').trim();
                  const isSkipped = Boolean(k && existingNums.has(k));
                  if (isSkipped) return false;
                  return !k || !String(r.floor || '').trim() || !String(r.category || '').trim() || Number(r.rate) <= 0;
                }).length;
                const readyCount = bulkDraftRows.filter(r => {
                  const k = String(r.number || '').trim();
                  return (
                    k &&
                    !existingNums.has(k) &&
                    (batchCounts.get(k) || 0) === 1 &&
                    Boolean(String(r.floor || '').trim()) &&
                    Boolean(String(r.category || '').trim()) &&
                    Number(r.rate) > 0
                  );
                }).length;
                const allCategoryChoices = Array.from(
                  new Set([
                    ...categories.map(c => c.name),
                    ...bulkDraftRows.map(r => String(r.category || '').trim()).filter(Boolean),
                    'Standard',
                    'Deluxe',
                    'Executive',
                    'Suite',
                  ])
                );

                return (
                  <div className="rounded-2xl border border-[#E5D2A6] bg-white overflow-hidden shadow-2xs">
                    <div className="px-4 py-2.5 bg-[#FBF6E9] border-b border-[#E5D2A6] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-serif font-bold text-[#263449]">
                          Generated Rooms Preview ({bulkDraftRows.length})
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-mono font-bold">
                          {readyCount} Ready
                        </span>
                        {existingSkipCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-mono font-bold">
                            {existingSkipCount} Existing (Skip)
                          </span>
                        )}
                        {batchDupCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-mono font-bold">
                            {batchDupCount} Duplicate
                          </span>
                        )}
                        {invalidCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-mono font-bold">
                            {invalidCount} Incomplete
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setBulkDraftRows(prev =>
                              prev.map(r => ({
                                ...r,
                                floor: addCreationMode === 'range' && floor.trim() ? floor.trim() : r.floor,
                                category: category.trim() || r.category,
                                rate: Number(rate) > 0 ? Number(rate) : r.rate,
                                bedType: String(bedType || '').trim() || r.bedType || 'King Size Bed',
                                customCategory: false,
                                customRate: false,
                                customBedType: false,
                              }))
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#FDF6E3] border border-[#DFC07A] text-[#7A5915] text-[10.5px] font-bold cursor-pointer"
                          title="Explicitly apply default Category, Bed Type, Base Price (and Floor in Range mode) to all preview rows"
                        >
                          Apply Defaults to All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const last = bulkDraftRows[bulkDraftRows.length - 1];
                            const nextNum = last && /^\d+$/.test(last.number) ? String(parseInt(last.number, 10) + 1) : '';
                            setBulkDraftRows(prev => [
                              ...prev,
                              {
                                draftId: `man-${Date.now()}-${prev.length}`,
                                number: nextNum,
                                floor: last?.floor || floor || knownFloorOptions[0] || '1st Floor',
                                category: category.trim() || categories[0]?.name || 'Standard',
                                rate: Number(rate) || categories[0]?.rate || 2000,
                                bedType: String(bedType || '').trim() || 'King Size Bed',
                              },
                            ]);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10.5px] font-bold cursor-pointer"
                        >
                          + Add Row
                        </button>
                      </div>
                    </div>

                    {bulkDraftRows.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Enter your range or floor counts above and click <strong>Generate List ↓</strong> to preview, edit, or remove rooms.
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        <div className="grid grid-cols-12 gap-2 px-3 py-1.5 bg-slate-50 text-[10px] font-mono font-bold uppercase text-slate-500 sticky top-0 z-10 border-b border-slate-200">
                          <span className="col-span-2">Room No.</span>
                          <span className="col-span-2">Floor</span>
                          <span className="col-span-3">Category</span>
                          <span className="col-span-2">Bed Type</span>
                          <span className="col-span-2 text-right">Price (₹)</span>
                          <span className="col-span-1 text-center">Del</span>
                        </div>
                        {bulkDraftRows.map(row => {
                          const cleanN = String(row.number || '').trim();
                          const isExistingDup = Boolean(cleanN && existingNums.has(cleanN));
                          const isBatchDup = Boolean(cleanN && (batchCounts.get(cleanN) || 0) > 1);
                          const isInvalidRow = !isExistingDup && (!cleanN || !String(row.floor || '').trim() || !String(row.category || '').trim() || Number(row.rate) <= 0);
                          const rowBedVal = String(row.bedType || bedType || '').trim() || 'King Size Bed';
                          return (
                            <div
                              key={row.draftId}
                              className={`grid grid-cols-12 gap-2 px-3 py-1.5 items-center text-xs ${
                                isExistingDup
                                  ? 'bg-amber-50/70'
                                  : isBatchDup || isInvalidRow
                                  ? 'bg-rose-50/70'
                                  : 'hover:bg-[#FFFDF7]'
                              }`}
                            >
                              <div className="col-span-2">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={row.number}
                                  placeholder="e.g. 101"
                                  onChange={e => {
                                    const digits = e.target.value.replace(/\D/g, '');
                                    setBulkDraftRows(prev =>
                                      prev.map(item =>
                                        item.draftId === row.draftId ? { ...item, number: digits } : item
                                      )
                                    );
                                  }}
                                  className={`w-full px-2 py-1 border rounded-lg font-mono font-bold text-xs bg-white ${
                                    isExistingDup || isBatchDup || !cleanN
                                      ? 'border-rose-400 text-rose-800'
                                      : 'border-slate-200 text-[#1F2937]'
                                  }`}
                                />
                                {isExistingDup && (
                                  <span className="text-[9px] text-amber-700 font-bold block leading-tight mt-0.5">
                                    Exists (skip)
                                  </span>
                                )}
                                {!isExistingDup && isBatchDup && (
                                  <span className="text-[9px] text-rose-700 font-bold block leading-tight mt-0.5">
                                    Duplicate
                                  </span>
                                )}
                                {!cleanN && (
                                  <span className="text-[9px] text-rose-600 font-bold block leading-tight mt-0.5">
                                    Required
                                  </span>
                                )}
                              </div>
                              <div className="col-span-2">
                                <input
                                  type="text"
                                  list="directstay-floor-presets"
                                  value={row.floor}
                                  placeholder="e.g. 1st Floor"
                                  onChange={e => {
                                    const val = e.target.value;
                                    setBulkDraftRows(prev =>
                                      prev.map(item =>
                                        item.draftId === row.draftId ? { ...item, floor: val } : item
                                      )
                                    );
                                  }}
                                  className={`w-full px-2 py-1 border rounded-lg text-xs bg-white text-[#1F2937] ${
                                    !String(row.floor || '').trim() ? 'border-rose-400' : 'border-slate-200'
                                  }`}
                                />
                              </div>
                              <div className="col-span-3">
                                <select
                                  value={row.category}
                                  onChange={e => {
                                    const nextCat = e.target.value;
                                    const matchedCat = categories.find(
                                      c => String(c.name || '').trim().toLowerCase() === nextCat.trim().toLowerCase()
                                    );
                                    setBulkDraftRows(prev =>
                                      prev.map(item =>
                                        item.draftId === row.draftId
                                          ? {
                                              ...item,
                                              category: nextCat,
                                              customCategory: true,
                                              rate: !item.customRate && matchedCat && matchedCat.rate > 0 ? matchedCat.rate : item.rate,
                                              bedType: !item.customBedType && matchedCat?.bedType ? matchedCat.bedType : item.bedType,
                                            }
                                          : item
                                      )
                                    );
                                  }}
                                  className={`w-full px-2 py-1 border rounded-lg text-xs bg-white text-[#1F2937] font-medium ${
                                    !String(row.category || '').trim() ? 'border-rose-400' : 'border-slate-200'
                                  }`}
                                >
                                  {allCategoryChoices.map(catOpt => (
                                    <option key={catOpt} value={catOpt}>{catOpt}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <select
                                  value={rowBedVal}
                                  onChange={e => {
                                    const nextBed = e.target.value;
                                    setBulkDraftRows(prev =>
                                      prev.map(item =>
                                        item.draftId === row.draftId
                                          ? { ...item, bedType: nextBed, customBedType: true }
                                          : item
                                      )
                                    );
                                  }}
                                  className="w-full px-1.5 py-1 border border-slate-200 rounded-lg text-[11px] bg-white text-[#1F2937]"
                                >
                                  {!(STANDARD_BED_TYPES as readonly string[]).includes(rowBedVal) && (
                                    <option value={rowBedVal}>{rowBedVal}</option>
                                  )}
                                  {STANDARD_BED_TYPES.map(bt => (
                                    <option key={bt} value={bt}>{bt}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={row.rate === 0 ? '' : String(row.rate)}
                                  placeholder="2000"
                                  onChange={e => {
                                    const d = e.target.value.replace(/[^0-9]/g, '');
                                    setBulkDraftRows(prev =>
                                      prev.map(item =>
                                        item.draftId === row.draftId
                                          ? { ...item, rate: d === '' ? 0 : parseInt(d, 10), customRate: true }
                                          : item
                                      )
                                    );
                                  }}
                                  className={`w-full px-2 py-1 border rounded-lg font-mono font-bold text-xs text-right bg-white text-[#1F2937] ${
                                    Number(row.rate) <= 0 ? 'border-rose-400 text-rose-700' : 'border-slate-200'
                                  }`}
                                />
                              </div>
                              <div className="col-span-1 flex justify-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBulkDraftRows(prev => prev.filter(item => item.draftId !== row.draftId))
                                  }
                                  className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer"
                                  title={`Remove Room ${row.number || ''} from batch`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
<div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Category / Type *</label>
                    {categories.length > 0 && !isRestrictedRole && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isCustomCategoryMode) {
                            setIsCustomCategoryMode(false);
                            if (!category.trim() && categories[0]) {
                              handleCategoryChangeInForm(categories[0].name);
                            }
                          } else {
                            setIsCustomCategoryMode(true);
                            setCategory('');
                          }
                        }}
                        className="text-[10px] font-bold text-[#C49A3A] hover:underline cursor-pointer"
                      >
                        {isCustomCategoryMode ? '← Choose Existing' : '+ New Category'}
                      </button>
                    )}
                  </div>
                  {categories.length > 0 && !isCustomCategoryMode ? (
                    <select
                      required={formMode === 'edit' || addCreationMode === 'single'}
                      disabled={isRestrictedRole}
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW_CATEGORY__') {
                          setIsCustomCategoryMode(true);
                          setCategory('');
                          return;
                        }
                        handleCategoryChangeInForm(e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 bg-white text-luxury-brown-950 font-semibold"
                    >
                      {!categories.some(cat => cat.name === category) && category && (
                        <option value={category}>{category}</option>
                      )}
                      {categories.map(cat => (
                        <option key={cat.name} value={cat.name}>
                          {cat.name} (₹{cat.rate.toLocaleString('en-IN')}/Night)
                        </option>
                      ))}
                      <option value="__ADD_NEW_CATEGORY__">+ Add New Custom Category...</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      required={formMode === 'edit' || addCreationMode === 'single'}
                      disabled={isRestrictedRole}
                      value={category}
                      onChange={(e) => handleCustomCategoryInputInForm(e.target.value)}
                      placeholder="Type new category name (e.g. Royal Suite)"
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 bg-white text-luxury-brown-950 font-semibold"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Bed Type</label>
                  <select
                    disabled={isRestrictedRole}
                    value={bedType}
                    onChange={e => handleBedTypeChangeInForm(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 bg-white text-luxury-brown-950"
                  >
                    {bedType && !(STANDARD_BED_TYPES as readonly string[]).includes(bedType) && (
                      <option value={bedType}>{bedType}</option>
                    )}
                    {STANDARD_BED_TYPES.map(bt => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </div>
              </div>
<div className="space-y-1">
                <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Base Price (₹ / Night) *</label>
                <input
                  type="text" inputMode="numeric" required={formMode === 'edit' || addCreationMode === 'single'} placeholder="0"
                  disabled={isRestrictedRole}
                  value={rate === 0 ? '' : String(rate)}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^0-9]/g, '');
                    handleRateChangeInForm(d === '' ? 0 : parseInt(d, 10));
                  }}
                  className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono font-bold"
                />
              </div>
<div className="bg-luxury-beige-100/30 p-3.5 rounded-2xl border border-luxury-gold-500/10 space-y-3">
                <span className="text-[11px] uppercase font-mono tracking-wider font-bold text-luxury-brown-700 block">Occupancy Capacity</span>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono text-luxury-brown-600 block uppercase font-bold">Base Occ</label>
                    <input
                      type="text" inputMode="numeric" required placeholder="2" disabled={isRestrictedRole}
                      value={baseOccupancy === 0 ? '' : String(baseOccupancy)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^0-9]/g, '');
                        setBaseOccupancy(d === '' ? 0 : parseInt(d, 10));
                      }}
                      className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono text-luxury-brown-600 block uppercase font-bold">Max Occ</label>
                    <input
                      type="text" inputMode="numeric" required placeholder="3" disabled={isRestrictedRole}
                      value={maxOccupancy === 0 ? '' : String(maxOccupancy)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^0-9]/g, '');
                        setMaxOccupancy(d === '' ? 0 : parseInt(d, 10));
                      }}
                      className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono text-luxury-brown-600 block uppercase font-bold">Extra Pax Fee</label>
                    <input
                      type="text" inputMode="numeric" placeholder="0" disabled={isRestrictedRole}
                      value={extraPersonCharge === 0 ? '' : String(extraPersonCharge)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^0-9]/g, '');
                        setExtraPersonCharge(d === '' ? 0 : parseInt(d, 10));
                      }}
                      className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-950"
                    />
                  </div>
                </div>
              </div>
{/* Extra Bed Capability Configuration */}
<div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/80 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-mono text-amber-950 block uppercase font-bold">
                      Extra Bed / Mattress Allowed?
                    </label>
                    <span className="text-[10px] text-amber-800/80 block">
                      Does this room physically have space to fit an extra mattress/bed?
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 self-start sm:self-auto">
                    <button
                      type="button"
                      disabled={isRestrictedRole}
                      onClick={() => setAllowExtraBed(true)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                        allowExtraBed
                          ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ✓ Yes (Allowed)
                    </button>
                    <button
                      type="button"
                      disabled={isRestrictedRole}
                      onClick={() => setAllowExtraBed(false)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                        !allowExtraBed
                          ? 'bg-rose-700 text-white border-rose-800 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ✕ No (Small Room)
                    </button>
                  </div>
                </div>
              </div>
{/* In-Room Amenities Checklist */}
    </>
  );
};
