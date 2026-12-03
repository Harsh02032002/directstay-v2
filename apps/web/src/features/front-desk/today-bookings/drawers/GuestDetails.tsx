import React from 'react';
import { User, Sparkles, X, ArrowUpRight, TrendingUp } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function GuestDetails({ model }: { model: ScreenModel }) {
  const {
    selectedGuestDetails, setSelectedGuestDetails, bookings, isBookingCheckedIn, handleOpenUpgradeModal,
  } = model;

  return (
    <>
      {selectedGuestDetails && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl animate-in fade-in duration-300">
            {/* Modal Header */}
            <div className="bg-luxury-brown-900 p-5 text-white flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-luxury-gold-400" />
                <h2 className="text-md font-serif font-bold text-luxury-beige-50">Grand Pavilion Resident Profiles</h2>
              </div>
              <button 
                onClick={() => setSelectedGuestDetails(null)}
                className="text-luxury-brown-300 hover:text-white transition-colors p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
              {/* Profile card summary */}
              <div className="flex items-start gap-4 p-4 bg-luxury-beige-50 rounded-xl border border-luxury-gold-500/10">
                <div className="w-20 h-20 bg-luxury-gold-200/40 border border-luxury-gold-300 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                  {selectedGuestDetails.guestPhotoData ? (
                    <img src={selectedGuestDetails.guestPhotoData} alt="portrait" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-8 h-8 text-luxury-brown-500" />
                  )}
                </div>
                <div>
                  <h3 className="text-md font-serif font-bold text-luxury-brown-900">{selectedGuestDetails.guestName}</h3>
                  <p className="text-xs text-luxury-brown-500 mt-1">Primary Guest / Occupying Room <strong>{selectedGuestDetails.roomNumber}</strong></p>
                  <div className="flex gap-4 text-xs font-mono text-luxury-brown-500 mt-2">
                    <p>Phone: <strong>{selectedGuestDetails.mobile}</strong></p>
                    <p>Nationality: <strong>{selectedGuestDetails.nationality}</strong></p>
                  </div>
                </div>
              </div>

              {/* Personal and ID coordinates */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <h4 className="font-semibold text-luxury-brown-950 uppercase tracking-wide border-b pb-1 mb-2">Staying Logistics</h4>
                  <p className="text-luxury-brown-500 mt-1">Check-in Date: <strong className="text-luxury-brown-900">{selectedGuestDetails.checkInDate}</strong></p>
                  <p className="text-luxury-brown-500 mt-1">Check-out Date: <strong className="text-luxury-brown-900">{selectedGuestDetails.checkOutDate}</strong></p>
                  <p className="text-luxury-brown-500 mt-1">Assigned Base Tariff: <strong className="text-luxury-brown-900">₹{Number(selectedGuestDetails.roomRate || 0).toLocaleString()}/night</strong></p>
                  {Number(selectedGuestDetails.extraPersonChargeApplied || selectedGuestDetails.extraPersonChargesApplied || 0) > 0 && (
                    <p className="text-purple-800 mt-1">
                      Extra Person Charges:{' '}
                      <strong className="text-purple-950 font-mono">
                        ₹{Number(selectedGuestDetails.extraPersonChargeApplied || selectedGuestDetails.extraPersonChargesApplied || 0).toLocaleString('en-IN')}
                        {selectedGuestDetails.extraPersonCount && selectedGuestDetails.extraPersonRate
                          ? ` (${selectedGuestDetails.extraPersonCount} × ₹${selectedGuestDetails.extraPersonRate} × ${selectedGuestDetails.extraPersonNights || 1}N)`
                          : ''}
                      </strong>
                    </p>
                  )}
                  <p className="text-luxury-brown-500 mt-1">Checked-In By: <strong className="text-luxury-brown-900">{selectedGuestDetails.checkedInBy || 'Duty Officer'}</strong></p>
                  <p className="text-luxury-brown-500 mt-1">Logged Time: <strong className="text-luxury-brown-900">{selectedGuestDetails.registrationLoggedTime || selectedGuestDetails.checkInTime || 'Auto-Detected'}</strong></p>
                </div>
                <div>
                  <h4 className="font-semibold text-luxury-brown-950 uppercase tracking-wide border-b pb-1 mb-2">Legal Coordinates</h4>
                  <p className="text-luxury-brown-500 mt-1">Government ID Proof: <strong className="text-luxury-brown-900">{selectedGuestDetails.aadhaarNumber}</strong></p>
                  <p className="text-luxury-brown-500 mt-1">Permanent Address: <strong className="text-luxury-brown-900">{selectedGuestDetails.address}</strong></p>
                  <p className="text-luxury-brown-500 mt-1">Nationality Category: <strong className="text-luxury-brown-900">{selectedGuestDetails.nationality}</strong></p>
                </div>
              </div>

              {/* Companion details */}
              <div>
                <h4 className="font-semibold text-luxury-brown-950 uppercase tracking-wide border-b pb-1 mb-2">Companion Occupants (Multiple Occupancy)</h4>
                {!selectedGuestDetails.secondaryGuests || selectedGuestDetails.secondaryGuests.length === 0 ? (
                  <p className="text-xs text-luxury-brown-300 italic pt-1">No secondary companion registered for this room occupancy.</p>
                ) : (
                  <div className="space-y-3 mt-2 pr-1">
                    {selectedGuestDetails.secondaryGuests.map((sg, sidx) => (
                      <div key={sidx} className="p-3 bg-white border border-luxury-brown-200/50 rounded-lg shadow-2xs">
                        <div className="flex justify-between items-center mb-1 bg-luxury-beige-100/50 p-1 px-2.5 rounded font-serif font-bold text-luxury-brown-900">
                          <span>Companion Guest #{sidx + 1}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-luxury-brown-650 mt-1 p-1">
                          <p>Full Name: <strong>{sg.fullName}</strong></p>
                          <p>Mobile: <strong>{sg.mobile || 'Not Registered'}</strong></p>
                          <p>National ID: <strong>{sg.aadhaarNumber || 'Not Registered'}</strong></p>
                          <p>Permanent Address: <strong className="truncate block">{sg.address || 'Same as primary'}</strong></p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Room Upgrade & Relocation History */}
              {selectedGuestDetails.upgradeHistory && selectedGuestDetails.upgradeHistory.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="font-semibold text-luxury-brown-950 uppercase tracking-wide border-b pb-1 text-xs flex items-center gap-1.5">
                    <TrendingUp className="w-3 h-3 text-luxury-gold-600" /> Room Upgrade & Relocation History
                  </h4>
                  <div className="space-y-2">
                    {selectedGuestDetails.upgradeHistory.map((upg, idx) => (
                      <div key={upg.id || idx} className="p-3 bg-luxury-beige-50 border border-luxury-gold-500/20 rounded-xl text-xs space-y-1">
                        <div className="flex justify-between items-center text-luxury-brown-950 font-bold font-serif">
                          <span>Suite #{upg.oldRoomNumber} ({upg.oldRoomCategory}) → Suite #{upg.newRoomNumber} ({upg.newRoomCategory})</span>
                          <span className="text-emerald-700 font-mono">+₹{Number(upg.totalUpgradeCharge || 0).toLocaleString()}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-luxury-brown-600 font-mono pt-1">
                          <p>Remaining Nights: <strong>{upg.remainingNights}</strong></p>
                          <p>Rate Difference: <strong>₹{Number(upg.rateDifferencePerNight || 0).toLocaleString()}/night</strong></p>
                          <p>Upgraded Date: <strong>{new Date(upg.upgradedAt).toLocaleDateString()}</strong></p>
                          <p>Authorized By: <strong>{upg.upgradedBy || 'Reception'}</strong></p>
                        </div>
                        {upg.reason && (
                          <p className="text-[11px] text-luxury-brown-700 italic border-t border-luxury-brown-100 pt-1 mt-1">
                            Reason: "{upg.reason}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-luxury-beige-50 p-4 border-t flex justify-between items-center gap-2 text-xs">
              <div>
                {(() => {
                  const b = bookings.find(item => item.id === selectedGuestDetails.id || item.roomNumber === selectedGuestDetails.roomNumber);
                  if (b && isBookingCheckedIn(b)) {
                    return (
                      <button
                        onClick={() => {
                          setSelectedGuestDetails(null);
                          handleOpenUpgradeModal(b);
                        }}
                        className="px-3.5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <ArrowUpRight className="w-4 h-4" /> Upgrade Guest Room
                      </button>
                    );
                  }
                  return null;
                })()}
              </div>

              <button
                onClick={() => setSelectedGuestDetails(null)}
                className="px-4 py-2 border border-luxury-brown-250 bg-white text-luxury-brown-850 hover:bg-luxury-beige-50 rounded-lg transition-colors font-medium cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
