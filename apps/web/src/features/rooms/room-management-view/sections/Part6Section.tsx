import React from 'react';
import { AlertCircle } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const Part6Section: React.FC = () => {
  const {
    setIsFormOpen,
    formMode,
    roomNumber,
    category,
    rate,
    floor,
    formError,
    setFormError,
    addCreationMode,
    setAddCreationMode,
    rangeStartNum,
    rangeEndNum,
    bulkStartRoomNum,
    bulkNumFloors,
    bulkRoomsPerFloor,
    bulkStartFloorNum,
    bulkNumberingPattern,
    knownFloorOptions,
    generateRangeDraftRows,
    generateMultiFloorDraftRows,
    isRestrictedRole,
  } = useRoomManagementView();
  return (
    <>
{/* Header */}
<div className="bg-gradient-to-r from-[#FFFDF9] to-[#FDF6E3] p-5 flex justify-between items-center border-b border-[#E6D3A7] shrink-0">
              <div>
                <h3 className="text-base font-serif font-bold text-[#1F2937]">
                  {formMode === 'edit'
                    ? `Configure Room ${roomNumber}`
                    : addCreationMode === 'bulk'
                    ? 'Bulk Add Rooms (Multi-Floor Builder)'
                    : addCreationMode === 'range'
                    ? 'Add Room Range (From → To)'
                    : 'Register New Hotel Room Entity'}
                </h3>
                <p className="text-[10px] text-[#9A7120] uppercase tracking-widest font-mono font-bold">
                  {isRestrictedRole
                    ? 'Status Adjustments Only'
                    : formMode === 'add'
                    ? 'Single Room • Room Range • Multi-Floor Bulk Setup'
                    : 'Database Level Room Definition'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-600 hover:bg-white/80 px-2.5 py-1 text-xs rounded-lg cursor-pointer font-semibold border border-transparent hover:border-[#E5D2A6]"
              >
                ✕ Close
              </button>
            </div>
{/* 3-Tab Mode Switcher (Only in Add Mode) */}
{formMode === 'add' && !isRestrictedRole && (
              <div className="px-6 pt-3.5 pb-2 bg-[#FFFDF9] border-b border-slate-100 shrink-0">
                <div className="grid grid-cols-3 gap-1.5 bg-[#F6EFE0] p-1 rounded-xl border border-[#E6D3A7]/80">
                  {(
                    [
                      { id: 'single', label: 'Single Room', sub: '1 room' },
                      { id: 'range', label: 'Room Range', sub: 'e.g. 101 → 110' },
                      { id: 'bulk', label: 'Bulk Multi-Floor', sub: 'Floors × Rooms' },
                    ] as const
                  ).map(tab => {
                    const active = addCreationMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setAddCreationMode(tab.id);
                          setFormError('');
                          if (tab.id === 'range') {
                            generateRangeDraftRows(rangeStartNum, rangeEndNum, floor, category, rate);
                          } else if (tab.id === 'bulk') {
                            generateMultiFloorDraftRows(
                              bulkStartRoomNum,
                              bulkNumFloors,
                              bulkRoomsPerFloor,
                              bulkStartFloorNum,
                              bulkNumberingPattern,
                              category,
                              rate
                            );
                          }
                        }}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                          active
                            ? 'bg-white text-[#7A5915] shadow-xs border border-[#DFC07A]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className="block leading-tight">{tab.label}</span>
                        <span className="block text-[10px] font-mono font-normal opacity-75">{tab.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
{/* Error messaging */}
{formError && (
              <div className="bg-rose-50 text-rose-700 text-xs p-3 border-b border-rose-100 font-bold text-center flex items-center justify-center gap-1 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0" /> {formError}
              </div>
            )}
{/* Shared Floor Datalist */}
<datalist id="directstay-floor-presets">
              {knownFloorOptions.map(fl => (
                <option key={fl} value={fl} />
              ))}
            </datalist>
{/* Form Scrollable Body */}
    </>
  );
};
