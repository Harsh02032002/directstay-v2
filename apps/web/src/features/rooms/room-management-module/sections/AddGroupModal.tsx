import React from 'react';
import { X } from 'lucide-react';
import { MealPlanType } from '@directstay/shared/types/hub';
import { useRoomManagementModule } from '../context';

export const AddGroupModal: React.FC = () => {
  const {
    rooms,
    assetGroups,
    showAddGroupModal,
    setShowAddGroupModal,
    showBlockModal,
    setShowBlockModal,
    showBulkPriceModal,
    setShowBulkPriceModal,
    groupName,
    setGroupName,
    pricingMode,
    setPricingMode,
    onlyRoomsPrice,
    setOnlyRoomsPrice,
    mealsPrice,
    setMealsPrice,
    epSgPrice,
    setEpSgPrice,
    blockRoomNumber,
    setBlockRoomNumber,
    blockStart,
    setBlockStart,
    blockEnd,
    setBlockEnd,
    blockReason,
    setBlockReason,
    bulkGroupId,
    setBulkGroupId,
    bulkPlan,
    setBulkPlan,
    bulkPrice,
    setBulkPrice,
    bulkStart,
    setBulkStart,
    bulkEnd,
    setBulkEnd,
    handleCreateGroup,
    handleCreateBlock,
    handleCreateBulkPrice,
  } = useRoomManagementModule();
  return (
    <>
{showAddGroupModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Add Asset Group & Meal Plan Rates</h3>
              <button type="button" onClick={() => setShowAddGroupModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Group Name *</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Royal Suite Rooms"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  required
                />
              </div>
              <div className="flex items-center gap-3">
                {(['Match Pricing', 'Diff Pricing'] as const).map((m) => (
                  <label key={m} className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="radio"
                      checked={pricingMode === m}
                      onChange={() => setPricingMode(m)}
                      className="accent-amber-500"
                    />
                    {m}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Only Rooms (₹)</label>
                  <input
                    type="number"
                    value={onlyRoomsPrice}
                    onChange={(e) => setOnlyRoomsPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Meals Incl. (₹)</label>
                  <input
                    type="number"
                    value={mealsPrice}
                    onChange={(e) => setMealsPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">EP(SG) (₹)</label>
                  <input
                    type="number"
                    value={epSgPrice}
                    onChange={(e) => setEpSgPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-extrabold text-xs"
            >
              Create Asset Group
            </button>
          </form>
        </div>
      )}
{/* MODAL 4: BLOCK ASSETS MODAL */}
{showBlockModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateBlock}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-rose-700">Block Room Asset (Maintenance)</h3>
              <button type="button" onClick={() => setShowBlockModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Select Room to Block</label>
                <select
                  value={blockRoomNumber}
                  onChange={(e) => setBlockRoomNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      {r.name} ({r.category})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">End Date</label>
                  <input
                    type="date"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Maintenance / Block Reason</label>
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs"
            >
              Confirm Block Asset
            </button>
          </form>
        </div>
      )}
{/* MODAL 5: BULK PRICE CONFIGURATION MODAL */}
{showBulkPriceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateBulkPrice}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Bulk Price Configuration</h3>
              <button type="button" onClick={() => setShowBulkPriceModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Select Asset Group</label>
                <select
                  value={bulkGroupId}
                  onChange={(e) => setBulkGroupId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                >
                  {assetGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Meal Plan</label>
                  <select
                    value={bulkPlan}
                    onChange={(e) => setBulkPlan(e.target.value as MealPlanType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  >
                    <option value="Only Rooms">Only Rooms</option>
                    <option value="Meals Included">Meals Included</option>
                    <option value="EP(SG)">EP(SG)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">New Tariff (₹)</label>
                  <input
                    type="number"
                    value={bulkPrice}
                    onChange={(e) => setBulkPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">From Date</label>
                  <input
                    type="date"
                    value={bulkStart}
                    onChange={(e) => setBulkStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">To Date</label>
                  <input
                    type="date"
                    value={bulkEnd}
                    onChange={(e) => setBulkEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs"
            >
              Apply Bulk Price Update
            </button>
          </form>
        </div>
      )}
    </>
  );
};
