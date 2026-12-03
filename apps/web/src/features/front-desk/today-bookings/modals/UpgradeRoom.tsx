import React from 'react';
import { X, ShieldCheck, DollarSign, Check, ArrowUpRight } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function UpgradeRoom({ model }: { model: ScreenModel }) {
  const {
    isUpgradeModalOpen, selectedUpgradeBooking, setIsUpgradeModalOpen, setSelectedUpgradeBooking, rooms,
    selectedUpgradeCheckIn, getUpgradeCalculationDetails, targetRoomNumber, setTargetRoomNumber,
    overrideUpgradeCharge, setOverrideUpgradeCharge, upgradeReason, setUpgradeReason,
    handleConfirmUpgrade,
  } = model;

  return (
    <>
      {isUpgradeModalOpen && selectedUpgradeBooking && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl animate-in fade-in duration-300 my-8">
            {/* Header */}
            <div className="bg-luxury-brown-900 p-5 text-white flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-luxury-gold-500/20 rounded-xl border border-luxury-gold-500/30">
                  <ArrowUpRight className="w-5 h-5 text-luxury-gold-400" />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-luxury-beige-50">
                    Active Stay Room Upgrade / Relocation
                  </h3>
                  <p className="text-[11px] text-luxury-gold-300/90 font-mono mt-0.5">
                    Guest: <strong>{selectedUpgradeBooking.guestName}</strong> • Booking ID: <strong className="text-white">{selectedUpgradeBooking.id}</strong>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsUpgradeModalOpen(false);
                  setSelectedUpgradeBooking(null);
                }}
                className="text-white/80 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 text-xs text-luxury-brown-900 max-h-[75vh] overflow-y-auto">
              {/* Current Stay & Room Info */}
              <div className="grid grid-cols-2 gap-3 bg-luxury-beige-50/80 p-3.5 rounded-2xl border border-luxury-brown-200/50">
                <div>
                  <span className="text-[10px] font-mono text-luxury-brown-400 uppercase block font-bold">Current Occupied Suite</span>
                  <strong className="text-sm font-serif text-luxury-brown-950 block mt-0.5">
                    Suite #{selectedUpgradeBooking.roomNumber} ({selectedUpgradeBooking.roomType})
                  </strong>
                  <span className="text-[11px] text-luxury-brown-600 font-mono">
                    Current Rate: ₹{(rooms.find(r => r.number === selectedUpgradeBooking.roomNumber)?.rate || selectedUpgradeCheckIn?.roomRate || 2500).toLocaleString()}/night
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-luxury-brown-400 uppercase block font-bold">Stay Schedule</span>
                  <strong className="text-xs font-mono text-luxury-brown-950 block mt-0.5">
                    {selectedUpgradeBooking.checkInDate} → {selectedUpgradeBooking.checkOutDate}
                  </strong>
                  <span className="text-[11px] text-emerald-700 font-mono font-bold block mt-0.5">
                    {getUpgradeCalculationDetails().remainingNights} Remaining Night(s) for Rate Diff
                  </span>
                </div>
              </div>

              {/* Select Target Available Room */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-luxury-brown-950 flex items-center justify-between">
                  <span>Select Destination Upgrade Suite *</span>
                  <span className="text-[10px] font-normal text-luxury-brown-500 font-mono">
                    Showing Available Suites Only
                  </span>
                </label>
                <select
                  value={targetRoomNumber}
                  onChange={(e) => setTargetRoomNumber(e.target.value)}
                  className="w-full text-xs font-mono font-bold bg-white border border-luxury-brown-250 rounded-xl px-3.5 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 shadow-2xs"
                >
                  {rooms.filter(r => r.status === 'Available' && r.number !== selectedUpgradeBooking.roomNumber).length === 0 ? (
                    <option value="">No other vacant rooms available for upgrade</option>
                  ) : (
                    rooms
                      .filter(r => r.status === 'Available' && r.number !== selectedUpgradeBooking.roomNumber)
                      .map(r => (
                        <option key={r.id} value={r.number}>
                          Suite #{r.number} — {r.category} (₹{Number(r.rate || 0).toLocaleString()}/night)
                        </option>
                      ))
                  )}
                </select>
                {rooms.filter(r => r.status === 'Available' && r.number !== selectedUpgradeBooking.roomNumber).length === 0 && (
                  <p className="text-[11px] text-rose-600 font-medium pt-1">
                    ⚠️ Warning: No vacant available rooms found. Clear or check out rooms to proceed with upgrade.
                  </p>
                )}
              </div>

              {/* Live Rate Difference Calculation Box */}
              {(() => {
                const calc = getUpgradeCalculationDetails();
                return (
                  <div className="bg-luxury-brown-950 text-white p-4 rounded-2xl space-y-2.5 border border-luxury-gold-500/30">
                    <div className="flex justify-between items-center border-b border-luxury-gold-500/20 pb-2">
                      <span className="text-xs font-serif font-bold text-luxury-gold-300 flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-luxury-gold-400" /> Automatic Remaining Nights Rate Difference Calculator
                      </span>
                      <span className="text-[10px] font-mono text-luxury-brown-300">
                        {calc.remainingNights} Remaining Night(s)
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                      <div>
                        <span className="text-luxury-brown-400 block text-[9px] uppercase">Old Room Rate</span>
                        <p className="text-white font-bold">₹{Number(calc.oldRoomRate || 0).toLocaleString()}/N</p>
                      </div>
                      <div>
                        <span className="text-luxury-brown-400 block text-[9px] uppercase">New Room Rate</span>
                        <p className="text-luxury-gold-300 font-bold">₹{Number(calc.newRoomRate || 0).toLocaleString()}/N</p>
                      </div>
                      <div>
                        <span className="text-luxury-brown-400 block text-[9px] uppercase">Diff / Night</span>
                        <p className="text-emerald-400 font-bold">+₹{Number(calc.rateDiffPerNight || 0).toLocaleString()}/N</p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-luxury-brown-800 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-luxury-gold-400 block font-bold">Total Tariff Addition to Folio</span>
                        <p className="text-[10px] text-luxury-brown-300 font-mono">
                          ₹{Number(calc.rateDiffPerNight || 0).toLocaleString()} × {calc.remainingNights} night(s) remaining
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-serif font-bold text-emerald-400">
                          +₹{Number(calc.totalCalculatedCharge || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Override / Discount Option */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-luxury-brown-800 flex justify-between">
                  <span>Override Rate Difference Amount (Optional)</span>
                  <span className="text-[10px] text-luxury-brown-400 font-normal">Leave blank to charge auto calculated ₹{getUpgradeCalculationDetails().totalCalculatedCharge}</span>
                </label>
                <input
                  type="number"
                  placeholder={`Calculated amount: ${getUpgradeCalculationDetails().totalCalculatedCharge}`}
                  value={overrideUpgradeCharge}
                  onChange={(e) => setOverrideUpgradeCharge(e.target.value)}
                  className="w-full text-xs font-mono bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-luxury-brown-950 focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
                />
              </div>

              {/* Reason for Upgrade */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-luxury-brown-800">Reason for Upgrade / Relocation *</label>
                <input
                  type="text"
                  value={upgradeReason}
                  onChange={(e) => setUpgradeReason(e.target.value)}
                  placeholder="e.g. Guest requested upgrade to Executive Suite, AC maintenance issue"
                  className="w-full text-xs bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-luxury-brown-950 focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
                />
              </div>

              {/* Automatic Status Notice */}
              <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-[11px] text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1 text-amber-950">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" /> Automated System Updates on Upgrade Confirmation:
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-amber-800 text-[10px]">
                  <li>Previous Suite <strong>#{selectedUpgradeBooking.roomNumber}</strong> status automatically changes to <strong>Dirty</strong> for Housekeeping.</li>
                  <li>New Suite <strong>#{targetRoomNumber}</strong> status automatically changes to <strong>Occupied</strong>.</li>
                  <li>Booking ID <strong>{selectedUpgradeBooking.id}</strong> is retained without changes.</li>
                  <li>Rate difference is added to the guest folio and automatically billed on checkout.</li>
                  <li>Complete relocation history is stored in guest audit logs.</li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-luxury-beige-50 p-4 border-t border-luxury-brown-100 flex justify-end gap-2.5">
              <button
                onClick={() => {
                  setIsUpgradeModalOpen(false);
                  setSelectedUpgradeBooking(null);
                }}
                className="px-4 py-2 border border-luxury-brown-250 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-xl transition-colors font-medium text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUpgrade}
                disabled={!targetRoomNumber || rooms.filter(r => r.status === 'Available' && r.number !== selectedUpgradeBooking.roomNumber).length === 0}
                className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 disabled:opacity-50 text-luxury-brown-950 font-bold rounded-xl transition-colors text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Check className="w-4 h-4" /> Confirm Room Upgrade
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
