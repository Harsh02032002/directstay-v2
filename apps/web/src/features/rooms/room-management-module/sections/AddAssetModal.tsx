import React from 'react';
import { QrCode, X, Trash2, Image as ImageIcon } from 'lucide-react';
import { DEFAULT_AMENITIES_LIST } from '../shared';
import { useRoomManagementModule } from '../context';

export const AddAssetModal: React.FC = () => {
  const {
    assetGroups,
    qrRoom,
    setQrRoom,
    showAddAssetModal,
    setShowAddAssetModal,
    editingRoomId,
    newRoomNumber,
    setNewRoomNumber,
    newRoomCategory,
    setNewRoomCategory,
    newRoomFloor,
    setNewRoomFloor,
    newRoomBedType,
    setNewRoomBedType,
    newRoomRate,
    setNewRoomRate,
    newRoomMealsRate,
    setNewRoomMealsRate,
    newRoomOccupancy,
    setNewRoomOccupancy,
    newRoomMaxOccupancy,
    setNewRoomMaxOccupancy,
    newRoomExtraPaxFee,
    setNewRoomExtraPaxFee,
    newRoomAmenities,
    setNewRoomAmenities,
    customAmenityInput,
    setCustomAmenityInput,
    newRoomImage,
    setNewRoomImage,
    newRoomStatus,
    setNewRoomStatus,
    newRoomBlockedReason,
    setNewRoomBlockedReason,
    newRoomAllowExtraBed,
    setNewRoomAllowExtraBed,
    handleRoomImageUpload,
    handleCreateAsset,
  } = useRoomManagementModule();
  return (
    <>
{qrRoom && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-600">In-Room Digital Concierge QR</span>
              <button onClick={() => setQrRoom(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-2">
              <div className="text-lg font-extrabold text-amber-400">{qrRoom.name}</div>
              <div className="text-xs text-slate-300">{qrRoom.category} • In-Room Concierge</div>
              <div className="w-44 h-44 mx-auto bg-white p-4 rounded-2xl flex items-center justify-center">
                <QrCode className="w-32 h-32 text-slate-900" />
              </div>
              <div className="text-[11px] text-slate-400 pt-2">
                Scan to Order Room Service Food, Request Housekeeping, or View Wi-Fi Password
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
            >
              Print Acrylic Tent Card QR
            </button>
          </div>
        </div>
      )}
{/* MODAL 2: FULL ADD / EDIT ROOM ASSET MODAL (ALL ORIGINAL PMS FIELDS + EXTRA PAX FEE) */}
{showAddAssetModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-amber-400">
                  {editingRoomId ? `Edit Room ${newRoomNumber}` : 'Add New Room Asset'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Configure room number, floor, category, occupancy, Extra Pax Fee, amenities & photo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAssetModal(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAsset} className="p-6 space-y-4 overflow-y-auto text-xs">
              {/* Row 1: Room Number & Floor Level */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1">
                    Room Number *
                  </label>
                  <input
                    type="text"
                    value={newRoomNumber}
                    onChange={(e) => setNewRoomNumber(e.target.value)}
                    placeholder="e.g. 101"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-slate-50/60 focus:bg-white focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1">
                    Floor Level
                  </label>
                  <select
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Ground Floor">Ground Floor</option>
                    <option value="1st Floor">1st Floor</option>
                    <option value="2nd Floor">2nd Floor</option>
                    <option value="3rd Floor">3rd Floor</option>
                    <option value="4th Floor">4th Floor</option>
                    <option value="5th Floor">5th Floor</option>
                    <option value="Executive Floor">Executive Floor</option>
                    <option value="Penthouse">Penthouse Tier</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Asset Group / Category & Bed Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1">
                    Category / Room Type *
                  </label>
                  <input
                    type="text"
                    required
                    list="pms-room-category-options"
                    value={newRoomCategory}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewRoomCategory(val);
                      const matchedGrp = assetGroups.find(
                        (g) => g.name.toLowerCase() === val.toLowerCase()
                      );
                      if (matchedGrp) {
                        setNewRoomRate(matchedGrp.basePrice);
                        const mealsPlan = matchedGrp.planPrices.find(
                          (p) => p.planName === 'Meals Included'
                        );
                        setNewRoomMealsRate(
                          mealsPlan ? mealsPlan.price : matchedGrp.basePrice + 500
                        );
                      }
                    }}
                    placeholder="Select or type category (e.g. Deluxe)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white focus:border-amber-500 focus:outline-none"
                  />
                  <datalist id="pms-room-category-options">
                    {Array.from(
                      new Set([
                        ...assetGroups.map((g) => g.name),
                        'Standard',
                        'Deluxe',
                        'Super Deluxe',
                        'Executive Suite',
                        'Family Room',
                        'Royal Suite',
                      ])
                    ).map((catName) => (
                      <option key={catName} value={catName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1">
                    Bed Type
                  </label>
                  <select
                    value={newRoomBedType}
                    onChange={(e) => setNewRoomBedType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white focus:border-amber-500 focus:outline-none"
                  >
                    {newRoomBedType &&
                      !['King Size Bed', 'Queen Size Bed', 'Double Bed', 'Twin Beds', 'Single Bed', 'Suite Bedding'].includes(
                        newRoomBedType
                      ) && <option value={newRoomBedType}>{newRoomBedType}</option>}
                    <option value="King Size Bed">King Size Bed</option>
                    <option value="Queen Size Bed">Queen Size Bed</option>
                    <option value="Double Bed">Double Bed</option>
                    <option value="Twin Beds">Twin Beds</option>
                    <option value="Single Bed">Single Bed</option>
                    <option value="Suite Bedding">Suite Bedding</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Base Price (Only Rooms) & Meals Included Rate */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1">
                    Base Price — Only Rooms (₹ / Night) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newRoomRate}
                    onChange={(e) => {
                      const r = Number(e.target.value) || 0;
                      setNewRoomRate(r);
                      if (!editingRoomId) setNewRoomMealsRate(r + 500);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-extrabold text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-800 uppercase text-[11px] mb-1">
                    Meals Included Rate (₹ / Night)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newRoomMealsRate}
                    onChange={(e) => setNewRoomMealsRate(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/40 font-extrabold text-amber-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 4: Occupancy Capacity & Extra Pax Fee Box */}
              <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider font-extrabold text-slate-800">
                    Occupancy Capacity & Extra Pax Charge
                  </span>
                  <span className="text-[10px] font-semibold text-amber-800">
                    Auto-applied on Extra Adult / Mattress
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                      Base Occ (Adults)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="2"
                      value={newRoomOccupancy === 0 ? '' : String(newRoomOccupancy)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^0-9]/g, '');
                        setNewRoomOccupancy(d === '' ? 0 : parseInt(d, 10));
                      }}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                      Max Occ (With Extra)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="3"
                      value={newRoomMaxOccupancy === 0 ? '' : String(newRoomMaxOccupancy)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^0-9]/g, '');
                        setNewRoomMaxOccupancy(d === '' ? 0 : parseInt(d, 10));
                      }}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold uppercase text-amber-900 mb-1">
                      Extra Pax Fee (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 500"
                      value={newRoomExtraPaxFee}
                      onChange={(e) => setNewRoomExtraPaxFee(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-2 rounded-xl border-2 border-amber-400 bg-white font-extrabold text-slate-900 focus:outline-none"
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
                      onClick={() => setNewRoomAllowExtraBed(true)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                        newRoomAllowExtraBed
                          ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ✓ Yes (Allowed)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewRoomAllowExtraBed(false)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                        !newRoomAllowExtraBed
                          ? 'bg-rose-700 text-white border-rose-800 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      ✕ No (Small Room)
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 5: In-Room Amenities Checklist */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <label className="block text-[11px] font-bold uppercase text-slate-700">
                  In-Room Amenities
                </label>
                <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                  {Array.from(new Set([...DEFAULT_AMENITIES_LIST, ...newRoomAmenities])).map((am) => (
                    <label
                      key={am}
                      className="flex items-center gap-1.5 text-[11px] text-slate-800 font-medium cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newRoomAmenities.includes(am)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewRoomAmenities((prev) => [...prev, am]);
                          } else {
                            setNewRoomAmenities((prev) => prev.filter((item) => item !== am));
                          }
                        }}
                        className="rounded accent-amber-500"
                      />
                      <span>{am}</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customAmenityInput}
                    onChange={(e) => setCustomAmenityInput(e.target.value)}
                    placeholder="Add custom amenity (e.g. Jacuzzi / Bathtub)..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = customAmenityInput.trim();
                      if (trimmed && !newRoomAmenities.includes(trimmed)) {
                        setNewRoomAmenities((prev) => [...prev, trimmed]);
                        setCustomAmenityInput('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-amber-400 font-bold text-[11px]"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* Row 6: Room Photo Upload & Optional URL */}
              <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-slate-700">
                    Room Photo / Picture
                  </label>
                  {newRoomImage && (
                    <button
                      type="button"
                      onClick={() => setNewRoomImage('')}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Remove Photo
                    </button>
                  )}
                </div>

                {newRoomImage && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-32">
                    <img
                      src={newRoomImage}
                      alt="Room Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <label className="flex items-center justify-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-xl text-xs font-bold cursor-pointer transition text-center">
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span>{newRoomImage ? 'Change Room Photo' : 'Upload Room Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleRoomImageUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={newRoomImage.startsWith('data:image/') ? '' : newRoomImage}
                    onChange={(e) => setNewRoomImage(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  />
                </div>
              </div>

              {/* Row 7: Initial Operational PMS Status */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <label className="block text-[11px] font-bold uppercase text-slate-700">
                  Operational PMS Status
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['Available', 'Occupied', 'Confirmed', 'Dirty', 'Out of Service'] as const).map(
                    (st) => (
                      <button
                        type="button"
                        key={st}
                        onClick={() => setNewRoomStatus(st)}
                        className={`py-1.5 px-2 rounded-lg border font-bold text-[10px] transition ${
                          newRoomStatus === st
                            ? 'border-amber-500 bg-amber-500/15 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              {newRoomStatus === 'Out of Service' && (
                <div>
                  <label className="block font-bold text-rose-700 uppercase text-[11px] mb-1">
                    Reason for Out of Service / Block
                  </label>
                  <input
                    type="text"
                    value={newRoomBlockedReason}
                    onChange={(e) => setNewRoomBlockedReason(e.target.value)}
                    placeholder="e.g. AC Repair / Plumbing work"
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-950 font-semibold"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddAssetModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs shadow-sm"
                >
                  {editingRoomId ? 'Update Room Entity' : 'Save & Create Room Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* MODAL 3: ADD ASSET GROUP & PLAN PRICING MODAL */}
    </>
  );
};
