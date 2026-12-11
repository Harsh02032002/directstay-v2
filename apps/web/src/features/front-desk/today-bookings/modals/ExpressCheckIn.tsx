import React from 'react';
import { FileText, UserCheck, ShieldCheck, Check, MapPin } from 'lucide-react';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function ExpressCheckIn({ model }: { model: ScreenModel }) {
  const {
    isCheckInModalOpen, selectedCheckInBooking, setIsCheckInModalOpen, setSelectedCheckInBooking,
    checkInForm, setCheckInForm, handleConfirmExpressCheckIn,
  } = model;

  return (
    <>
      {isCheckInModalOpen && selectedCheckInBooking && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl my-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="bg-luxury-brown-950 p-5 text-white flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="text-sm font-serif font-bold text-luxury-gold-200">
                  Guest Registration & Express Check-In
                </h3>
              </div>
              <button 
                onClick={() => {
                  setIsCheckInModalOpen(false);
                  setSelectedCheckInBooking(null);
                }}
                className="text-white/85 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 text-xs font-sans max-h-[70vh] overflow-y-auto">
              <div className="bg-luxury-beige-50 p-3.5 rounded-xl border border-luxury-brown-100 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Guest Name</span>
                  <strong className="text-sm text-luxury-brown-900 font-serif">{selectedCheckInBooking.guestName}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Assigned Unit</span>
                  <strong className="text-sm text-luxury-brown-900 font-serif">Suite {selectedCheckInBooking.roomNumber} ({selectedCheckInBooking.roomType})</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Stay Dates</span>
                  <span className="font-mono text-luxury-brown-850 font-bold">{selectedCheckInBooking.checkInDate} to {selectedCheckInBooking.checkOutDate}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Advance Deposited</span>
                  <span className="font-mono text-[color:var(--ds-accent-2,#C5A059)] font-bold">₹{Number(selectedCheckInBooking.advanceAmount || 0).toLocaleString()}</span>
                </div>
              </div>

              {/* ID Proof Fields */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-[color:var(--ds-accent-2,#C5A059)]" /> Government ID Verification *
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">ID Document Type *</label>
                    <CustomizableSelect
                      value={checkInForm.idType}
                      onChange={(e) => setCheckInForm({ ...checkInForm, idType: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                    >
                      <option value="Aadhaar">Aadhaar Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Driving License">Driving License</option>
                      <option value="Voter ID">Voter ID</option>
                    </CustomizableSelect>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">ID Document Number *</label>
                    <input
                      type="text"
                      placeholder="e.g. 5642 1245 9852"
                      value={checkInForm.idNumber}
                      onChange={(e) => setCheckInForm({ ...checkInForm, idNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Address Fields */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-[color:var(--ds-accent-2,#C5A059)]" /> Contact Address Particulars
                </h4>
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Street Address</label>
                    <input
                      type="text"
                      placeholder="Plot No, Street, Locality"
                      value={checkInForm.address}
                      onChange={(e) => setCheckInForm({ ...checkInForm, address: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">City</label>
                      <input
                        type="text"
                        value={checkInForm.city}
                        onChange={(e) => setCheckInForm({ ...checkInForm, city: e.target.value })}
                        className="w-full px-2 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">State</label>
                      <input
                        type="text"
                        value={checkInForm.state}
                        onChange={(e) => setCheckInForm({ ...checkInForm, state: e.target.value })}
                        className="w-full px-2 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Nationality</label>
                      <input
                        type="text"
                        value={checkInForm.nationality}
                        onChange={(e) => setCheckInForm({ ...checkInForm, nationality: e.target.value })}
                        className="w-full px-2 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Corporate Billing */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1">
                  <FileText className="w-4 h-4 text-[color:var(--ds-accent-2,#C5A059)]" /> Corporate Invoice Setup (Optional)
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Company Name</label>
                    <input
                      type="text"
                      placeholder="Corporate Name"
                      value={checkInForm.companyName}
                      onChange={(e) => setCheckInForm({ ...checkInForm, companyName: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Company GSTIN</label>
                    <input
                      type="text"
                      placeholder="15-character GST"
                      value={checkInForm.gstNumber}
                      onChange={(e) => setCheckInForm({ ...checkInForm, gstNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-luxury-beige-50/50 p-4 border-t flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={handleConfirmExpressCheckIn}
                className="px-5 py-2.5 bg-[color:var(--ds-accent-2,#C5A059)] hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold rounded-lg transition shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Issue Room & Activate Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCheckInModalOpen(false);
                  setSelectedCheckInBooking(null);
                }}
                className="px-5 py-2.5 border border-luxury-brown-200 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-lg transition cursor-pointer"
              >
                Cancel Registration
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
