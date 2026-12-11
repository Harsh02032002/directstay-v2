import React from 'react';
import { CalendarCheck } from 'lucide-react';
import type { ScreenModel } from '../types';
import ReservationGuestDetails from '../forms/ReservationGuestDetails';
import ReservationStayDetails from '../forms/ReservationStayDetails';

export default function ReservationForm({ model }: { model: ScreenModel }) {
  const {
    isFormOpen, editingBooking, handleCloseForm, formError, handleCreateBooking, guestName, setGuestName,
    mobile, setMobile, email, setEmail, address, setAddress, nationality, setNationality, companyName,
    setCompanyName, gstNumber, setGstNumber, purposeOfVisit, setPurposeOfVisit,
  } = model;

  return (
    <>
      {isFormOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-luxury-gold-500/20 shadow-2xl max-w-3xl w-full overflow-hidden animate-fadeIn max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#FFFDF7] to-[#FBF4E0] text-[#263449] p-5 flex justify-between items-center border-b border-[color:var(--ds-accent,#C49A3A)]/30 shrink-0">
              <div>
                <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />
                  {editingBooking ? `Edit Booking (${editingBooking.id})` : 'New Advance Booking'}
                </h3>
              </div>
              <button
                onClick={handleCloseForm}
                className="text-[#263449] bg-white hover:bg-[#FBF4E0] border border-[#DCE3EC] px-2.5 py-1 text-xs rounded-md font-mono cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="bg-rose-50 text-rose-700 text-xs p-3.5 border-b border-rose-100 font-semibold text-center shrink-0">
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleCreateBooking} className="p-5 space-y-4 overflow-y-auto">
              {/* (A) RESERVATION INFORMATION */}
        <ReservationGuestDetails model={model} />

              {/* (B) GUEST INFORMATION */}
              <div className="p-3.5 rounded-xl bg-white border border-luxury-brown-200/70 space-y-3">
                <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] block border-b border-slate-100 pb-1.5">
                  (B) Guest Information :-
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Guest Name *</label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Rahul Sen"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900 font-semibold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Mobile No. *</label>
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit mobile"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900 font-semibold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="guest@example.com"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Guest full address or city"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Nationality</label>
                    <input
                      type="text"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      placeholder="Indian"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Company Name</label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Corporate / Firm Name"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">GSTIN</label>
                    <input
                      type="text"
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                      placeholder="22AAAAA0000A1Z5"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono uppercase bg-white text-luxury-brown-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Purpose of Visit</label>
                    <input
                      type="text"
                      value={purposeOfVisit}
                      onChange={(e) => setPurposeOfVisit(e.target.value)}
                      placeholder="Personal / Business / Official"
                      className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900"
                    />
                  </div>
                </div>
              </div>

              {/* (C) STAY & ROOM DETAILS — EXACT SIR SHEET ORDER */}
        <ReservationStayDetails model={model} />

              {/* Direct Save Actions */}
              <div className="flex gap-2 justify-end pt-3 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2 border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-700 text-xs rounded-lg transition-colors font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 !text-[color:var(--ds-primary,#17120F)] font-bold text-xs rounded-lg transition-all shadow-md cursor-pointer"
                >
                  {editingBooking ? 'Update Advance Booking' : 'Save Advance Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
