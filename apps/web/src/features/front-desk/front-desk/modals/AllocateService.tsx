import React from 'react';
import { Sparkles, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function AllocateService({ model }: { model: ScreenModel }) {
  const {
    showAllocateServiceModal, setShowAllocateServiceModal, handleAllocateServiceToRoom,
    selectedServiceRoomNo, setSelectedServiceRoomNo, occupiedRoomsWithStay, getActiveStayForRoom,
    selectedRoomActiveStay, selectedServiceId, setSelectedServiceId, savedServices,
    selectedServiceAmountVal, chargeServiceToGuest, setChargeServiceToGuest, isAllocatingService,
    selectedServiceConfig,
  } = model;

  return (
    <>
      {showAllocateServiceModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-luxury-brown-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-[#263449] shadow-2xl">
            <div className="flex justify-between items-center border-b border-luxury-brown-200 pb-3">
              <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" /> Add/Allocate Service to Room
              </h3>
              <button
                type="button"
                onClick={() => setShowAllocateServiceModal(false)}
                className="text-slate-400 hover:text-[#263449] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAllocateServiceToRoom} className="space-y-3.5 text-xs">
              <div>
                <label className="text-[#263449] font-bold block mb-1">Select Occupied Room *</label>
                <select
                  required
                  value={selectedServiceRoomNo}
                  onChange={e => setSelectedServiceRoomNo(e.target.value)}
                  className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-semibold"
                >
                  <option value="">-- Choose Occupied Room --</option>
                  {occupiedRoomsWithStay.map(r => {
                    const stay = getActiveStayForRoom(r.number);
                    return (
                      <option key={r.id} value={r.number}>
                        Room {r.number} ({r.category}) — {stay?.guestName || 'Occupied'}
                      </option>
                    );
                  })}
                </select>
                {occupiedRoomsWithStay.length === 0 && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">
                    No occupied rooms with an active guest stay found for this hotel.
                  </p>
                )}
              </div>

              {/* Automatically Identified Guest & Active Stay */}
              <div className="bg-[#FAFBFD] border border-luxury-brown-200 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[color:var(--ds-accent,#C49A3A)] font-bold block">
                  Identified Guest & Active Stay
                </span>
                {selectedRoomActiveStay ? (
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#263449]">{selectedRoomActiveStay.guestName}</p>
                    <p className="text-[11px] font-mono text-slate-600">
                      Stay ID: {selectedRoomActiveStay.id} • Room {selectedServiceRoomNo}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      Check-In: {selectedRoomActiveStay.checkInDate} → Check-Out: {selectedRoomActiveStay.checkOutDate}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 italic">
                    Select an occupied room above to automatically identify the guest and active stay.
                  </p>
                )}
              </div>

              <div>
                <label className="text-[#263449] font-bold block mb-1">Select Service *</label>
                <select
                  required
                  value={selectedServiceId}
                  onChange={e => setSelectedServiceId(e.target.value)}
                  className="w-full bg-white border border-luxury-brown-200 rounded-lg p-2.5 text-[#263449] font-semibold"
                >
                  <option value="">-- Choose Saved Service --</option>
                  {savedServices.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.serviceName} (₹{Number(s.configuredAmount ?? s.chargeAmount ?? 0).toLocaleString()})
                    </option>
                  ))}
                </select>
                {savedServices.length === 0 && (
                  <p className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                    No saved services yet. Add one first (e.g. "Extra Bed ₹500", "Extra Pillow", "Heater") with{' '}
                    <span className="font-bold">Add Service</span> in Front Office → Guest Services.
                  </p>
                )}
              </div>

              {/* Display Service Amount */}
              <div className="flex items-center justify-between bg-[#FAFBFD] border border-luxury-brown-200 rounded-lg p-2.5">
                <span className="text-[#263449] font-bold">Configured Service Amount:</span>
                <span className="font-mono font-bold text-sm text-[color:var(--ds-accent,#C49A3A)]">
                  ₹{selectedServiceAmountVal.toLocaleString()}
                </span>
              </div>

              {/* Checkbox: Charge this service to the guest? */}
              <div className="bg-[#FAFBFD] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-xl p-3 space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    id="chkChargeServiceToGuest"
                    checked={chargeServiceToGuest}
                    onChange={e => setChargeServiceToGuest(e.target.checked)}
                    className="w-4 h-4 rounded text-[color:var(--ds-accent,#C49A3A)] focus:ring-0 cursor-pointer"
                  />
                  <label htmlFor="chkChargeServiceToGuest" className="text-[#263449] font-bold cursor-pointer select-none">
                    Charge this service to the guest?
                  </label>
                </div>
                <p className="text-[11px] text-slate-600 pl-6">
                  {chargeServiceToGuest
                    ? `Chargeable: ₹${selectedServiceAmountVal.toLocaleString()} will be added once to the guest's active room folio and final checkout invoice.`
                    : `Complimentary: ₹0 will be charged to the guest. The service will appear on the guest slip as Complimentary (₹0), and no amount will be added to the folio or invoice.`}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-luxury-brown-200">
                <button
                  type="button"
                  onClick={() => setShowAllocateServiceModal(false)}
                  className="px-4 py-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#263449] border border-luxury-brown-200 font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAllocatingService || !selectedRoomActiveStay || !selectedServiceConfig}
                  className="px-5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a9822d] disabled:opacity-50 text-white font-bold rounded-lg shadow cursor-pointer"
                >
                  {isAllocatingService ? 'Saving...' : 'Save Service Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
