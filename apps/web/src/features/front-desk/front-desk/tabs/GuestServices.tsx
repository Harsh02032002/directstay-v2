import React from 'react';
import { AllocatedGuestService } from '@directstay/shared/types/pms';
import { Sparkles, FileCheck, Search, Plus, Calendar, Trash2, ShoppingBag, Droplets, Edit } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function GuestServices({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, waterOnlyRecords, posOrders, savedServices, serviceAllocationRecords,
    handleOpenAddServiceModal, handleOpenAllocateServiceModal, applyGuestServiceDatePreset,
    guestServiceDatePreset, guestServiceFromDate, setGuestServiceDatePreset, setGuestServiceFromDate,
    guestServiceToDate, setGuestServiceToDate, guestServiceSearch, setGuestServiceSearch, checkins,
    matchesGuestServiceDate, setViewingGrc, handleDeleteAllocatedService, setEditingWaterBottleRecord,
    setWaterQuantity, setWaterIsChargeable, setWaterUnitPrice, defaultWaterBottleRate,
    setShowWaterBottleModal, handleStartEditWaterBottle, handleDeleteWaterBottle,
  } = model;

  return (
    <>
      {currentSubTab === 'services' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs flex items-center gap-4">
              <div className="p-3 bg-blue-100 text-blue-800 rounded-xl">
                <Droplets className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-luxury-brown-400 font-bold uppercase">Water Bottle Issue Log</span>
                <h4 className="text-xl font-bold font-mono text-luxury-brown-900">
                  {waterOnlyRecords.reduce((s, w) => s + (Number(w.quantity) || 0), 0)} Bottles
                </h4>
              </div>
            </div>

            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs flex items-center gap-4">
              <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-luxury-brown-400 font-bold uppercase">Room Service Orders</span>
                <h4 className="text-xl font-bold font-mono text-luxury-brown-900">{posOrders.length} Orders</h4>
              </div>
            </div>

            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs flex items-center gap-4">
              <div className="p-3 bg-purple-100 text-purple-800 rounded-xl">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-luxury-brown-400 font-bold uppercase">Guest Services</span>
                <h4 className="text-xl font-bold font-mono text-luxury-brown-900">
                  {savedServices.length} Saved • {serviceAllocationRecords.length} Allocated
                </h4>
              </div>
            </div>
          </div>

          {/* ADD SERVICE & ALLOCATE SERVICE TO ROOM PANEL */}
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-luxury-gold-600" /> Guest Services & Room Allocation
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Add hotel services with a configured amount (₹) and allocate them to occupied guest rooms as complimentary (₹0) or chargeable.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAddServiceModal}
                  className="px-4 py-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Service
                </button>
                <button
                  type="button"
                  onClick={handleOpenAllocateServiceModal}
                  className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" /> Add/Allocate Service
                </button>
              </div>
            </div>

            {/* Saved Services Catalog Bar */}
            <div className="bg-luxury-beige-50/70 border border-luxury-brown-100 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-luxury-brown-700">
                  Configured Hotel Services ({savedServices.length})
                </span>
                <span className="text-[11px] text-luxury-brown-500">
                  Available for selection when allocating to an occupied room
                </span>
              </div>
              {savedServices.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {savedServices.map(srv => (
                    <div
                      key={srv.id}
                      className="px-3 py-1.5 bg-white border border-luxury-brown-200 rounded-lg text-xs flex items-center gap-2 shadow-2xs"
                    >
                      <span className="font-bold text-luxury-brown-950">{srv.serviceName}</span>
                      <span className="px-2 py-0.5 bg-luxury-gold-500/20 text-luxury-brown-900 font-mono font-bold rounded text-[11px]">
                        ₹{Number(srv.configuredAmount ?? srv.chargeAmount ?? 0).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-luxury-brown-400 italic">
                  No services configured yet. Click "Add Service" to add a service name and amount (₹).
                </p>
              )}
            </div>

            {/* Guest Services Date-Wise Filter Bar (Asia/Kolkata timezone, Default: Today) */}
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1 mr-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  Date Filter:
                </span>
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'all', label: 'All Dates' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyGuestServiceDatePreset(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      guestServiceDatePreset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white hover:bg-amber-100/80 text-slate-700 border border-amber-200/80'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-slate-600">From → To:</span>
                <input
                  type="date"
                  value={guestServiceFromDate}
                  onChange={(e) => {
                    setGuestServiceDatePreset('custom');
                    setGuestServiceFromDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={guestServiceToDate}
                  onChange={(e) => {
                    setGuestServiceDatePreset('custom');
                    setGuestServiceToDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => applyGuestServiceDatePreset('today')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                >
                  Reset to Today
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={guestServiceSearch}
                    onChange={(e) => setGuestServiceSearch(e.target.value)}
                    placeholder="Search room, guest..."
                    className="pl-8 pr-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs w-36 focus:w-48 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Allocated Room Services Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-luxury-beige-100/70 border-b border-luxury-brown-200 text-luxury-brown-700 font-serif font-bold">
                    <th className="p-3">Room</th>
                    <th className="p-3">Guest & Stay</th>
                    <th className="p-3">Service Name</th>
                    <th className="p-3">Service Price</th>
                    <th className="p-3">Billing Status</th>
                    <th className="p-3">Charged to Guest</th>
                    <th className="p-3">Date & Time</th>
                    <th className="p-3 text-right">Guest Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100">
                  {(() => {
                    // Combine allocations from active/past checkins and serviceAllocationRecords (deduplicated by id)
                    const combinedMap = new Map<string, AllocatedGuestService>();
                    checkins.forEach(c => {
                      (c.allocatedServices || []).forEach(s => {
                        if (s && s.id) combinedMap.set(s.id, s);
                      });
                    });
                    serviceAllocationRecords.forEach(r => {
                      if (r && r.id && !combinedMap.has(r.id)) {
                        combinedMap.set(r.id, {
                          id: r.id,
                          requestId: r.requestId,
                          hotelId: r.hotelId,
                          serviceId: r.serviceId || r.id,
                          serviceName: r.serviceName || 'Service',
                          configuredAmount: Number(r.configuredAmount ?? r.chargeAmount ?? 0),
                          chargedAmount: r.isChargeable ? Number(r.chargeAmount ?? r.configuredAmount ?? 0) : 0,
                          isChargeable: Boolean(r.isChargeable),
                          roomNumber: r.roomNumber,
                          checkInId: r.checkInId || '',
                          guestName: r.guestName || 'In-House Guest',
                          allocatedBy: r.deliveredBy,
                          dateTime: r.dateTime || r.date
                        });
                      }
                    });
                    const allocationsList = Array.from(combinedMap.values());
                    const filteredAllocations = allocationsList.filter(alloc => {
                      if (!matchesGuestServiceDate(alloc.dateTime)) return false;
                      if (guestServiceSearch.trim()) {
                        const q = guestServiceSearch.trim().toLowerCase();
                        const matchRoom = String(alloc.roomNumber || '').toLowerCase().includes(q);
                        const matchGuest = String(alloc.guestName || '').toLowerCase().includes(q);
                        const matchService = String(alloc.serviceName || '').toLowerCase().includes(q);
                        if (!matchRoom && !matchGuest && !matchService) return false;
                      }
                      return true;
                    });

                    if (filteredAllocations.length === 0) {
                      return (
                        <tr>
                          <td colSpan={8} className="p-6 text-center text-luxury-brown-400 italic">
                            {allocationsList.length === 0
                              ? 'No room services allocated yet. Click "Add/Allocate Service" to assign a service to an occupied room.'
                              : 'No service allocations match the selected date or search filter. Try selecting "All Dates" or "Reset to Today".'}
                          </td>
                        </tr>
                      );
                    }

                    return filteredAllocations.map(alloc => {
                      const guestRecord =
                        checkins.find(c => c.id === alloc.checkInId) ||
                        checkins.find(c => c.roomNumber === alloc.roomNumber && !c.checkedOutDateTime);

                      return (
                        <tr key={alloc.id} className="hover:bg-luxury-beige-50/80">
                          <td className="p-3 font-mono font-bold text-luxury-gold-700">Room {alloc.roomNumber}</td>
                          <td className="p-3">
                            <span className="font-bold text-luxury-brown-950 block">{alloc.guestName}</span>
                            {alloc.checkInId && (
                              <span className="text-[10px] font-mono text-luxury-brown-400">Stay #{alloc.checkInId}</span>
                            )}
                          </td>
                          <td className="p-3 font-bold text-luxury-brown-900">{alloc.serviceName}</td>
                          <td className="p-3 font-mono text-gray-600">₹{Number(alloc.configuredAmount || 0).toLocaleString()}</td>
                          <td className="p-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                alloc.isChargeable
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {alloc.isChargeable ? 'Chargeable' : 'Complimentary'}
                            </span>
                          </td>
                          <td className="p-3 font-mono font-bold">
                            {alloc.isChargeable ? (
                              <span className="text-amber-900">₹{Number(alloc.chargedAmount || 0).toLocaleString()}</span>
                            ) : (
                              <span className="text-emerald-700">₹0 (Complimentary)</span>
                            )}
                          </td>
                          <td className="p-3 font-mono text-gray-500">{alloc.dateTime}</td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {guestRecord && (
                                <button
                                  type="button"
                                  onClick={() => setViewingGrc(guestRecord)}
                                  className="px-2 py-1 bg-luxury-brown-100 hover:bg-luxury-brown-200 text-luxury-brown-900 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <FileCheck className="w-3.5 h-3.5 text-luxury-gold-600" /> View Slip
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteAllocatedService(alloc.id)}
                                className="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition-colors cursor-pointer border border-rose-200"
                                title="Remove Allocated Service"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-luxury-gold-600" /> Water Bottle & Guest Amenity Dispatch Log
                </h3>
                <p className="text-xs text-luxury-brown-500">Record complimentary / chargeable water bottle distributions to room guests.</p>
              </div>
              <button
                onClick={() => {
                  setEditingWaterBottleRecord(null);
                  setWaterQuantity(2);
                  setWaterIsChargeable(false);
                  setWaterUnitPrice(defaultWaterBottleRate);
                  setShowWaterBottleModal(true);
                }}
                className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Water Bottle Log
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-luxury-beige-100/70 border-b border-luxury-brown-200 text-luxury-brown-700 font-serif font-bold">
                    <th className="p-3">Room</th>
                    <th className="p-3">Quantity</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Charge Amount</th>
                    <th className="p-3">Delivered By</th>
                    <th className="p-3">Date & Time</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100">
                  {waterOnlyRecords.length > 0 ? (
                    waterOnlyRecords.map(wb => (
                      <tr key={wb.id} className="hover:bg-luxury-beige-50/80">
                        <td className="p-3 font-mono font-bold text-luxury-gold-700">Room {wb.roomNumber}</td>
                        <td className="p-3 font-bold font-mono text-gray-900">{Number(wb.quantity) || 1} Bottles</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            wb.isChargeable ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {wb.isChargeable ? 'Chargeable' : 'Complimentary'}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-gray-700">₹{wb.chargeAmount || 0}</td>
                        <td className="p-3 text-gray-800">{wb.deliveredBy || 'Staff'}</td>
                        <td className="p-3 font-mono text-gray-500">{wb.dateTime || wb.date}</td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEditWaterBottle(wb)}
                              className="px-2.5 py-1 rounded-lg bg-luxury-gold-50 hover:bg-luxury-gold-100 text-luxury-brown-900 font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer border border-luxury-gold-500/40 shadow-xs"
                              title="Edit Water Bottle Log"
                            >
                              <Edit className="w-3.5 h-3.5 text-luxury-gold-700" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWaterBottle(wb.id)}
                              className="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition-colors cursor-pointer border border-rose-200"
                              title="Delete Water Bottle Log"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400 italic">
                        No water bottle records logged yet today.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
