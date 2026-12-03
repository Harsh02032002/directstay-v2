import React from 'react';
import { RoomStatus } from '@directstay/shared/types/pms';
import { Trash2, Image as ImageIcon } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const Part9Section: React.FC = () => {
  const {
    rooms,
    setIsFormOpen,
    formMode,
    status,
    setStatus,
    selectedRoomAmenities,
    setSelectedRoomAmenities,
    roomImages,
    setRoomImages,
    outOfOrderReason,
    setOutOfOrderReason,
    addCreationMode,
    bulkDraftRows,
    amenities,
    customAmenityInput,
    setCustomAmenityInput,
    handleAddCustomAmenityToRoom,
    isRestrictedRole,
    handleRoomImageFileUpload,
  } = useRoomManagementView();
  return (
    <>
<div className="space-y-2 bg-luxury-beige-50 p-3.5 rounded-2xl border border-luxury-brown-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">In-Room Amenities</label>
                  <span className="text-[10px] text-luxury-gold-700 font-bold">{selectedRoomAmenities.length} selected</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto text-xs p-1">
                  {amenities.map(am => (
                    <label key={am.id} className="flex items-center gap-1.5 text-[11px] text-luxury-brown-900 cursor-pointer hover:text-black">
                      <input
                        type="checkbox"
                        checked={selectedRoomAmenities.includes(am.name)}
                        onChange={e => {
                          if (e.target.checked) {
                            setSelectedRoomAmenities([...selectedRoomAmenities, am.name]);
                          } else {
                            setSelectedRoomAmenities(selectedRoomAmenities.filter(a => a !== am.name));
                          }
                        }}
                        className="rounded text-luxury-gold-500 focus:ring-0"
                      />
                      <span>{am.name}</span>
                    </label>
                  ))}
                </div>

                {/* Custom Amenity Adder */}
                <div className="pt-2 border-t border-luxury-brown-200/60 flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Add custom amenity (e.g. Jacuzzi, Smart TV)..."
                    value={customAmenityInput}
                    onChange={(e) => setCustomAmenityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomAmenityToRoom();
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomAmenityToRoom}
                    className="px-3 py-1.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs"
                  >
                    + Add
                  </button>
                </div>
              </div>
{/* Room Photo Upload & Optional URL */}
<div className="space-y-2.5 bg-luxury-beige-50/70 p-3.5 rounded-2xl border border-luxury-brown-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono text-luxury-brown-800 block uppercase font-bold">
                    Room Photo / Picture
                  </label>
                  {roomImages && !isRestrictedRole && (
                    <button
                      type="button"
                      onClick={() => setRoomImages('')}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Remove Photo
                    </button>
                  )}
                </div>

                {roomImages && (
                  <div className="relative rounded-xl overflow-hidden border border-luxury-brown-200 bg-black/5 h-36">
                    <img
                      src={roomImages}
                      alt="Room Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#FDF6E3] hover:bg-[#F5E7C1] text-[#7A5915] border border-[#DFC07A] rounded-xl text-xs font-bold cursor-pointer transition-all shadow-2xs text-center">
                    <ImageIcon className="w-4 h-4 text-[#B5822D] shrink-0" />
                    <span>{roomImages ? 'Change Room Photo' : 'Upload Room Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isRestrictedRole}
                      onChange={handleRoomImageFileUpload}
                      className="hidden"
                    />
                  </label>

                  <input
                    type="text"
                    disabled={isRestrictedRole}
                    value={roomImages.startsWith('data:image/') ? '' : roomImages}
                    onChange={e => setRoomImages(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs bg-white text-luxury-brown-950 focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>
{/* Status Selector */}
<div className="space-y-1 bg-luxury-beige-100/30 p-3 rounded-2xl border border-luxury-gold-500/10">
                <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold mb-1.5">Initial Operational PMS Status</label>
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {['Available', 'Occupied', 'Reserved', 'Maintenance', 'Dirty', 'Clean', 'Inspection', 'Out of Order', 'Blocked'].map((st) => (
                    <label 
                      key={st}
                      className={`flex items-center gap-1.5 p-1.5 rounded-lg border cursor-pointer font-bold text-[10px] ${
                        status === st 
                          ? 'border-luxury-gold-500 bg-luxury-gold-500/10 text-luxury-brown-950' 
                          : 'border-luxury-brown-200 bg-white text-luxury-brown-600 hover:bg-luxury-beige-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="room_status_modal_radio"
                        checked={status === st}
                        onChange={() => setStatus(st as RoomStatus)}
                        className="hidden"
                      />
                      <span>{st}</span>
                    </label>
                  ))}
                </div>
              </div>
{(status === 'Out of Order' || status === 'Maintenance' || status === 'Blocked') && (
                <div className="space-y-1">
                  <label className="text-xs font-mono text-rose-800 block uppercase font-bold">Reason for Out of Order / Block</label>
                  <input
                    type="text"
                    value={outOfOrderReason}
                    onChange={e => setOutOfOrderReason(e.target.value)}
                    placeholder="e.g. AC Repair / Plumbing leakage"
                    className="w-full px-3 py-2 border border-rose-300 bg-rose-50 rounded-xl text-xs text-rose-950"
                  />
                </div>
              )}
<div className="flex gap-2.5 justify-end pt-3 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] hover:from-[#C49837] hover:to-[#A87D24] text-white font-extrabold text-xs rounded-xl shadow-sm cursor-pointer"
                >
                  {(() => {
                    if (formMode === 'add' && (addCreationMode === 'range' || addCreationMode === 'bulk')) {
                      const existingSet = new Set(rooms.map(r => String(r.number).trim()));
                      const counts = new Map<string, number>();
                      bulkDraftRows.forEach(r => {
                        const k = String(r.number || '').trim();
                        if (k) counts.set(k, (counts.get(k) || 0) + 1);
                      });
                      const validCnt = bulkDraftRows.filter(r => {
                        const k = String(r.number || '').trim();
                        return k && !existingSet.has(k) && (counts.get(k) || 0) === 1 && Number(r.rate) > 0;
                      }).length;
                      return `Create ${validCnt} Valid Room${validCnt === 1 ? '' : 's'}`;
                    }
                    return 'Save Room Entity';
                  })()}
                </button>
              </div>
    </>
  );
};
