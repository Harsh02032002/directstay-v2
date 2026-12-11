import React from 'react';
import { useRoomManagementView } from '../context';

export const Part7Section: React.FC = () => {
  const {
    inlineNewFloor,
    setInlineNewFloor,
    formMode,
    roomNumber,
    setRoomNumber,
    category,
    rate,
    floor,
    setFloor,
    addCreationMode,
    rangeStartNum,
    setRangeStartNum,
    rangeEndNum,
    setRangeEndNum,
    bulkStartRoomNum,
    setBulkStartRoomNum,
    bulkNumFloors,
    setBulkNumFloors,
    bulkRoomsPerFloor,
    setBulkRoomsPerFloor,
    bulkStartFloorNum,
    setBulkStartFloorNum,
    bulkNumberingPattern,
    setBulkNumberingPattern,
    knownFloorOptions,
    handleQuickAddCustomFloor,
    generateRangeDraftRows,
    generateMultiFloorDraftRows,
    isRestrictedRole,
  } = useRoomManagementView();
  return (
    <>
{/* MODE A: SINGLE ROOM OR EDIT MODE */}
{(formMode === 'edit' || addCreationMode === 'single') && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">
                        Room Number * <span className="text-[10px] font-normal normal-case text-slate-400">(Numbers only)</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        disabled={formMode === 'edit' || isRestrictedRole}
                        value={roomNumber}
                        onChange={(e) => setRoomNumber(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 101"
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 bg-luxury-beige-50/50 disabled:bg-luxury-brown-100/50 font-mono font-bold"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">
                        Floor (Custom / Select) *
                      </label>
                      <input
                        type="text"
                        list="directstay-floor-presets"
                        required
                        disabled={isRestrictedRole}
                        value={floor}
                        onChange={e => setFloor(e.target.value)}
                        placeholder="e.g. Ground Floor, 1st Floor, 6th Floor..."
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500 bg-white text-luxury-brown-950 font-semibold"
                      />
                    </div>
                  </div>
                  {!isRestrictedRole && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-400 font-bold uppercase mr-0.5">Floors:</span>
                        {knownFloorOptions.map(fl => (
                          <button
                            key={fl}
                            type="button"
                            onClick={() => setFloor(fl)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                              floor === fl
                                ? 'bg-[#FDF6E3] border-[color:var(--ds-accent,#C49A3A)] text-[#7A5915]'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {fl}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <input
                          type="text"
                          value={inlineNewFloor}
                          onChange={e => setInlineNewFloor(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddCustomFloor(inlineNewFloor);
                            }
                          }}
                          placeholder="Add custom floor (e.g. Basement, Mezzanine, 6th Floor, Terrace)"
                          className="flex-1 px-2.5 py-1 border border-dashed border-luxury-brown-300 rounded-lg text-[11px] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddCustomFloor(inlineNewFloor)}
                          className="px-2.5 py-1 rounded-lg bg-[#FDF6E3] hover:bg-[#F7E8C4] border border-[#DFC07A] text-[#7A5915] text-[10.5px] font-bold cursor-pointer shrink-0"
                        >
                          + Save Floor
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
{/* MODE B: ROOM RANGE (FROM -> TO ON CUSTOM FLOOR) */}
{formMode === 'add' && addCreationMode === 'range' && (
                <div className="p-4 rounded-2xl bg-[#FFFDF7] border border-[#E5D2A6] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-serif font-bold text-[#263449] block">
                        Generate Rooms by Range (From → To)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Enter starting &amp; ending room numbers and custom floor — edit or remove any room in the list below.
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        From Room No. *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={rangeStartNum}
                        onChange={e => setRangeStartNum(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 101"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        To Room No. *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={rangeEndNum}
                        onChange={e => setRangeEndNum(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 110"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        Floor Name *
                      </label>
                      <input
                        type="text"
                        list="directstay-floor-presets"
                        value={floor}
                        onChange={e => setFloor(e.target.value)}
                        placeholder="e.g. 1st Floor, Terrace..."
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-semibold bg-white text-[#1F2937]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => generateRangeDraftRows(rangeStartNum, rangeEndNum, floor, category, rate)}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] hover:from-[#C49837] hover:to-[#A87D24] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      Generate List ↓
                    </button>
                  </div>
                </div>
              )}
{/* MODE C: BULK MULTI-FLOOR GENERATOR */}
{formMode === 'add' && addCreationMode === 'bulk' && (
                <div className="p-4 rounded-2xl bg-[#FFFDF7] border border-[#E5D2A6] space-y-3">
                  <div>
                    <span className="text-xs font-serif font-bold text-[#263449] block">
                      Bulk Multi-Floor Room Builder
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Enter starting room number, number of floors &amp; rooms per floor — edit any room or remove skipped numbers below.
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        Starting Room No. *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={bulkStartRoomNum}
                        onChange={e => setBulkStartRoomNum(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 101"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        No. of Floors *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={bulkNumFloors}
                        onChange={e => setBulkNumFloors(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 3"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        Rooms per Floor *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={bulkRoomsPerFloor}
                        onChange={e => setBulkRoomsPerFloor(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 5"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-[#7A5915] block">
                        Start Floor (0=Ground)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={bulkStartFloorNum}
                        onChange={e => setBulkStartFloorNum(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 1 (or 0)"
                        className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white text-[#1F2937]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px]">
                      <span className="font-bold text-slate-600">Pattern:</span>
                      <button
                        type="button"
                        onClick={() => setBulkNumberingPattern('floor_series')}
                        className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                          bulkNumberingPattern === 'floor_series'
                            ? 'bg-[#FDF6E3] border-[color:var(--ds-accent,#C49A3A)] text-[#7A5915]'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Floor-wise (101, 201, 301...)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkNumberingPattern('sequential')}
                        className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                          bulkNumberingPattern === 'sequential'
                            ? 'bg-[#FDF6E3] border-[color:var(--ds-accent,#C49A3A)] text-[#7A5915]'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Sequential (101, 102, 103...)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        generateMultiFloorDraftRows(
                          bulkStartRoomNum,
                          bulkNumFloors,
                          bulkRoomsPerFloor,
                          bulkStartFloorNum,
                          bulkNumberingPattern,
                          category,
                          rate
                        )
                      }
                      className="py-2 px-4 rounded-xl bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] hover:from-[#C49837] hover:to-[#A87D24] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      Generate Room List ↓
                    </button>
                  </div>
                </div>
              )}
{/* EDITABLE GENERATED ROOMS LIST (Range & Bulk Modes) */}
    </>
  );
};
