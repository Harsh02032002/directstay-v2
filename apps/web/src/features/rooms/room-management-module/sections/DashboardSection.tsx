import React from 'react';
import { Plus, QrCode, Ban, Calendar, IndianRupee, History, CheckCircle2, Sparkles, Layers, Trash2, Sliders, Edit2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { SUB_TABS } from '../shared';
import { useRoomManagementModule } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    rooms,
    assetGroups,
    roomBlocks,
    priceHistory,
    onToggleRoomLive,
    onDeleteRoomAsset,
    onRemoveRoomBlock,
    calendarNode,
    setQrRoom,
    setShowAddGroupModal,
    setShowBlockModal,
    setShowBulkPriceModal,
    openAddRoomModal,
    openEditRoomModal,
    setBulkGroupId,
    next7Days,
  } = useRoomManagementModule();
  return (
    <>
{/* Header & Sub-Tabs */}
<div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              Room & Asset Inventory Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Asset Groups • Plan Pricing (`Only Rooms` / `Meals Included`) • Block Assets • Bulk Pricing & QR Codes
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
            <button
              onClick={() => setShowAddGroupModal(true)}
              className="px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 shrink-0" />
              <span>+ Add Asset Group</span>
            </button>
            <button
              onClick={() => setShowBlockModal(true)}
              className="px-3 sm:px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>+ Block Asset</span>
            </button>
            <button
              onClick={openAddRoomModal}
              className="col-span-2 sm:col-span-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>+ Add Asset (Room)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onSubTabChange(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold truncate text-center sm:whitespace-nowrap transition ${
                activeSubTab === tab.id
                  ? 'bg-slate-900 text-amber-400'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
{/* SUB-TAB 1: ASSETS DIRECTORY (WITH IS LIVE TOGGLE & QR CODE) */}
{(activeSubTab === 'dashboard' || activeSubTab === 'status') && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3.5 px-4">Asset Name</th>
                  <th className="py-3.5 px-4">Asset Group</th>
                  <th className="py-3.5 px-4">Floor & Bed</th>
                  <th className="py-3.5 px-4">Only Rooms Rate</th>
                  <th className="py-3.5 px-4">Meals Included Rate</th>
                  <th className="py-3.5 px-4">Occupancy & Extra Pax</th>
                  <th className="py-3.5 px-4">Live Status</th>
                  <th className="py-3.5 px-4">IS LIVE (OTA/Booking)</th>
                  <th className="py-3.5 px-4 text-right">Actions & QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-extrabold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        {room.images?.[0] && (
                          <img
                            src={room.images[0]}
                            alt={room.name}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <div>{room.name}</div>
                          {room.amenities?.length > 0 && (
                            <div className="text-[10px] font-normal text-slate-400 truncate max-w-[160px]">
                              {room.amenities.slice(0, 3).join(' • ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">{room.category}</td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {room.floor} • {room.bedType}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{formatCurrency(room.rate)}</td>
                    <td className="py-3.5 px-4 font-bold text-amber-700">{formatCurrency(room.mealsRate)}</td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-semibold text-slate-800">
                        Base {room.baseOccupancy} • Max {room.maxOccupancy}
                      </div>
                      <div className="text-[11px] font-bold text-amber-700">
                        Extra Pax: {formatCurrency(room.extraPersonCharge || 0)}/night
                      </div>
                      <div className={`text-[10px] font-bold ${room.allowExtraBed !== false ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {room.allowExtraBed !== false ? '✓ Extra Bed Allowed' : '✕ No Extra Bed'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          room.status === 'Available'
                            ? 'bg-emerald-100 text-emerald-800'
                            : room.status === 'Occupied'
                            ? 'bg-blue-100 text-blue-800'
                            : room.status === 'Dirty'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {room.status} ({room.cleaningStatus})
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => onToggleRoomLive(room.id)}
                        className={`w-11 h-6 rounded-full p-0.5 transition flex items-center ${
                          room.isLive ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow" />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEditRoomModal(room)}
                          title="Edit Room Details & Extra Pax Fee"
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-amber-50 text-slate-700 hover:text-amber-700 transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {onDeleteRoomAsset && (
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete ${room.name} (${room.category})?`)) {
                                onDeleteRoomAsset(room.id);
                              }
                            }}
                            title="Delete Room"
                            className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => setQrRoom(room)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR Code
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* SUB-TAB 2: ASSET GROUPS & PLAN PRICING (Video Exact Match) */}
{activeSubTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {assetGroups.map((grp) => (
            <div
              key={grp.id}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                      {grp.pricingMode}
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900 mt-1">{grp.name}</h3>
                    <p className="text-xs text-slate-500">{grp.description}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-slate-900 text-amber-400 font-bold text-xs">
                    {rooms.filter((r) => r.category === grp.name).length} Rooms
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold uppercase text-slate-400">Configured Rate Plans</div>
                  {grp.planPrices.map((p) => (
                    <div
                      key={p.planName}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                    >
                      <span className="font-bold text-slate-800">{p.planName}</span>
                      <span className="font-extrabold text-amber-700">{formatCurrency(p.price)} / night</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  setBulkGroupId(grp.id);
                  setShowBulkPriceModal(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <IndianRupee className="w-3.5 h-3.5 text-amber-400" />
                Configure Plan Prices
              </button>
            </div>
          ))}
        </div>
      )}
{/* SUB-TAB 3: BLOCK ASSETS (OUT OF SERVICE / MAINTENANCE) */}
{activeSubTab === 'blockAssets' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Blocked Assets Register (Out-of-Order Rooms)</h3>
              <p className="text-xs text-slate-500">
                Blocked rooms are automatically excluded from Walk-In, Website, and OTA inventory
              </p>
            </div>
            <button
              onClick={() => setShowBlockModal(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <Ban className="w-4 h-4" />
              + Add Block Assets
            </button>
          </div>
          <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Asset Category</th>
                <th className="py-3 px-4">Blocked Room</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">End Date</th>
                <th className="py-3 px-4">Maintenance Reason</th>
                <th className="py-3 px-4">Blocked By</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roomBlocks.map((blk) => (
                <tr key={blk.id}>
                  <td className="py-3.5 px-4 font-semibold">{blk.category}</td>
                  <td className="py-3.5 px-4 font-extrabold text-rose-600">{blk.roomName}</td>
                  <td className="py-3.5 px-4">{formatDate(blk.startDate)}</td>
                  <td className="py-3.5 px-4">{formatDate(blk.endDate)}</td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">{blk.reason}</td>
                  <td className="py-3.5 px-4 text-slate-500">{blk.createdBy}</td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => onRemoveRoomBlock(blk.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                    >
                      Unblock & Release Room
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
{/* SUB-TAB 4: ROOM CALENDAR MATRIX (`availability`) */}
{activeSubTab === 'availability' && calendarNode && (
        <div className="space-y-4">{calendarNode}</div>
      )}
{/* SUB-TAB 5: BULK PRICE CONFIGURATION & PRICE HISTORY (Video Exact Match) */}
{(activeSubTab === 'priceHistory' || (activeSubTab === 'availability' && !calendarNode)) && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  7-Day Date-Wise Plan Price Matrix & Bulk Configuration
                </h3>
                <p className="text-xs text-slate-500">
                  Compare `Only Rooms`, `Meals Included`, and `EP(SG)` rates across upcoming dates
                </p>
              </div>
              <button
                onClick={() => setShowBulkPriceModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
              >
                <Calendar className="w-4 h-4" />
                Bulk Price Configuration
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="p-3 text-left rounded-tl-xl">Asset Group</th>
                    <th className="p-3 text-left">Meal Plan</th>
                    {next7Days.map((d) => (
                      <th key={d.label} className="p-3 text-center border-l border-slate-800">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assetGroups.map((grp) =>
                    grp.planPrices.slice(0, 2).map((plan) => (
                      <tr key={`${grp.id}-${plan.planName}`} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{grp.name}</td>
                        <td className="p-3 font-semibold text-amber-700">{plan.planName}</td>
                        {next7Days.map((d, dayIdx) => {
                          const weekendBump = d.isWknd ? 300 : 0;
                          return (
                            <td key={dayIdx} className="p-3 text-center border-l border-slate-100 font-bold">
                              {formatCurrency(plan.price + weekendBump)}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Asset Price History Log Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <History className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">Asset Price History Audit Log</h3>
            </div>
            <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-4">Added On</th>
                  <th className="py-3 px-4">Asset Group</th>
                  <th className="py-3 px-4">Plan Name</th>
                  <th className="py-3 px-4">Revised Price</th>
                  <th className="py-3 px-4">Effective Start Date</th>
                  <th className="py-3 px-4">Effective End Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {priceHistory.map((ph) => (
                  <tr key={ph.id}>
                    <td className="py-3 px-4 text-slate-500">{ph.addedOn}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{ph.groupName}</td>
                    <td className="py-3 px-4 font-semibold text-amber-700">{ph.planName}</td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">{formatCurrency(ph.price)}</td>
                    <td className="py-3 px-4">{formatDate(ph.startDate)}</td>
                    <td className="py-3 px-4">{formatDate(ph.endDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}
{/* SUB-TAB 6 & 8: AMENITIES & TARIFF RULES */}
{(activeSubTab === 'amenities' || activeSubTab === 'settings') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Standard Room Amenities Master
            </h3>
            <div className="flex flex-wrap gap-2">
              {[
                'Daikin Split AC',
                'High-Speed Fiber Wi-Fi',
                '43" 4K Smart TV',
                '24x7 Solar + Electric Geyser',
                'Tea / Coffee Kettle Maker',
                'Electronic Safe Locker',
                'Mini Fridge',
                'Orthopedic King Mattress',
                'Work Desk & Lamp',
                'Complimentary 2x 1L Bisleri',
              ].map((item) => (
                <span
                  key={item}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-500" />
              Extra Mattress & Dynamic GST Slabs
            </h3>
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span>Room Tariff ≤ ₹7,500 / night</span>
                <strong className="text-slate-900">12% GST (6% CGST + 6% SGST)</strong>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span>Room Tariff &gt; ₹7,500 / night</span>
                <strong className="text-slate-900">18% GST (9% CGST + 9% SGST)</strong>
              </div>
              <div className="flex justify-between py-2">
                <span>Extra Adult Mattress Charge</span>
                <strong className="text-amber-700">₹500 / night (AC) • ₹350 / night (Non-AC)</strong>
              </div>
            </div>
          </div>
        </div>
      )}
{/* MODAL 1: ROOM QR CODE PREVIEW */}
    </>
  );
};
