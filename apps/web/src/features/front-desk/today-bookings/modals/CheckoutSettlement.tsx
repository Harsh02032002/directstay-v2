import React from 'react';
import { User, Receipt, Shield } from 'lucide-react';
import type { ScreenModel } from '../types';
import CheckoutPaymentDetails from '../forms/CheckoutPaymentDetails';

export default function CheckoutSettlement({ model }: { model: ScreenModel }) {
  const {
    isCheckoutModalOpen, checkoutCheckIn, checkoutBooking, setIsCheckoutModalOpen, setCheckoutCheckIn,
    setCheckoutBooking, getCheckoutFinancialSummary, roomChecked, setRoomChecked, noDamage,
    hasRoomDamageFine, setNoDamage, setHasRoomDamageFine, minibarChecked, setMinibarChecked,
    waterBottlesVerified, setWaterBottlesVerified, laundryVerified, setLaundryVerified, verifierName,
    setVerifierName, staff, verificationStatus, setVerificationStatus, markAsDue, setMarkAsDue,
    handleCompleteUnifiedCheckout,
  } = model;

  return (
    <>
      {isCheckoutModalOpen && checkoutCheckIn && checkoutBooking && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-5xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl my-4 animate-in fade-in duration-200">
            
            {/* Modal Header */}
            <div className="bg-luxury-brown-950 p-5 text-white flex justify-between items-center border-b border-luxury-gold-500/20 gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="text-sm font-serif font-bold text-luxury-gold-200">
                  Guest Payment Settlement & Checkout Ledger (Suite {checkoutCheckIn.roomNumber})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    setIsCheckoutModalOpen(false);
                    setCheckoutCheckIn(null);
                    setCheckoutBooking(null);
                  }}
                  className="text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Double-Column Layout */}
            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto text-xs font-sans">
              
              {/* LEFT COLUMN (Housekeeping & Authorizations) - 5 Cols */}
              <div className="lg:col-span-5 space-y-4 border-r border-luxury-brown-100 lg:pr-6">
                
                {/* Comprehensive Guest & Reservation Particulars Summary */}
                {(() => {
                  const summary = getCheckoutFinancialSummary(checkoutCheckIn);
                  return (
                    <div className="bg-luxury-beige-50/80 p-4 rounded-xl border border-luxury-gold-500/20 space-y-3 shadow-2xs">
                      <h4 className="font-serif font-bold text-luxury-brown-950 border-b border-luxury-gold-500/20 pb-1.5 uppercase text-[10px] tracking-wider flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-luxury-gold-600" /> Stay & Reservation Summary
                      </h4>
                      
                      {/* Guest Details */}
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-bold">Guest Details</span>
                        <div className="pl-2 border-l border-luxury-gold-500/30 text-luxury-brown-900 leading-relaxed font-medium text-[11px]">
                          <p className="font-bold text-xs">{checkoutCheckIn.guestName}</p>
                          <p>Mobile: {checkoutCheckIn.mobile}</p>
                          <p>ID Proof: {checkoutCheckIn.aadhaarNumber || 'Not provided'}</p>
                          <p>Address: {checkoutCheckIn.address || 'Not provided'}</p>
                        </div>
                      </div>

                      {/* Room Details */}
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-bold">Room Assigned</span>
                        <div className="pl-2 border-l border-luxury-gold-500/30 text-luxury-brown-900 font-medium text-[11px]">
                          <p className="font-bold">Suite {checkoutCheckIn.roomNumber}</p>
                          <p className="text-luxury-brown-600">{checkoutCheckIn.roomType || 'Standard Category'}</p>
                          <p>Daily Base Rate: ₹{Number(checkoutCheckIn.roomRate || 0).toLocaleString()}/night</p>
                        </div>
                      </div>

                      {/* Timeline Details */}
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="space-y-1">
                          <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-bold">Check-In</span>
                          <p className="font-mono text-luxury-brown-900 font-bold">{checkoutCheckIn.checkInDate}</p>
                          <span className="text-[9px] text-luxury-brown-500 font-mono block">Time: {checkoutCheckIn.dateTime ? new Date(checkoutCheckIn.dateTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '12:00 PM'}</span>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-bold">Check-Out</span>
                          <p className="font-mono text-luxury-brown-900 font-bold">{checkoutCheckIn.checkOutDate}</p>
                          <span className="text-[9px] text-luxury-brown-500 font-mono block">Time: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} (Live)</span>
                        </div>
                      </div>

                      {/* Summary Particulars Checklist for User */}
                      <div className="bg-white p-3 rounded-lg border border-luxury-brown-100 space-y-1.5 text-[11px]">
                        <span className="text-[9.5px] uppercase font-mono text-luxury-brown-400 block font-bold border-b pb-0.5">Summary Particulars Checklist</span>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-luxury-brown-900 font-medium font-mono text-[10px]">
                          <span className="text-luxury-brown-500">Booking Price:</span>
                          <span className="text-right">₹{Number(summary.bookingPrice || 0).toLocaleString()}</span>
                          
                          <span className="text-luxury-brown-500">Extra Charges:</span>
                          <span className="text-right">₹{Number(summary.extraCharges || 0).toLocaleString()}</span>

                          <span className="text-luxury-brown-500">Food Charges:</span>
                          <span className="text-right">₹{Number(summary.foodCharges || 0).toLocaleString()}</span>

                          <span className="text-luxury-brown-500">Water Bottle Charges:</span>
                          <span className="text-right">₹{Number(summary.waterCharges || 0).toLocaleString()}</span>

                          <span className="text-luxury-brown-500">Other Charges:</span>
                          <span className="text-right">₹{Number(summary.otherCharges || 0).toLocaleString()}</span>
                          
                          <span className="text-luxury-brown-500 font-bold border-t border-luxury-brown-100 pt-0.5 mt-0.5">Total Bill:</span>
                          <span className="text-right font-bold text-luxury-brown-950 border-t border-luxury-brown-100 pt-0.5 mt-0.5">₹{Number(summary.grandTotal || 0).toLocaleString()}</span>
                          
                          <span className="text-emerald-700">Advance Paid:</span>
                          <span className="text-right text-emerald-700 font-bold">₹{Number(summary.advancePaid || 0).toLocaleString()}</span>

                          <span className="text-teal-700">Additional Payment:</span>
                          <span className="text-right text-teal-700 font-bold">₹{Number(summary.additionalPayment || 0).toLocaleString()}</span>

                          <span className="text-teal-700 font-bold border-t border-luxury-brown-100 pt-0.5 mt-0.5">Total Paid:</span>
                          <span className="text-right text-teal-700 font-bold border-t border-luxury-brown-100 pt-0.5 mt-0.5">₹{Number(summary.totalPaid || 0).toLocaleString()}</span>

                          <span className={`font-bold border-t border-luxury-brown-100 pt-0.5 mt-0.5 ${summary.dueAmount > 0 ? "text-rose-700" : "text-emerald-700"}`}>Pending Balance Due:</span>
                          <span className={`text-right font-bold border-t border-luxury-brown-100 pt-0.5 mt-0.5 ${summary.dueAmount > 0 ? "text-rose-700" : "text-emerald-700"}`}>₹{Number(summary.dueAmount || 0).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Housekeeping Checklist */}
                <div className="space-y-2">
                  <h4 className="font-serif font-bold text-luxury-brown-950 border-b border-luxury-brown-100/60 pb-1 uppercase text-[10px] tracking-wider flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-[color:var(--ds-accent-2,#C5A059)]" /> Housekeeping Room Verification
                  </h4>

                  <div className="space-y-1.5 select-none font-medium">
                    <label className="flex items-center gap-2.5 p-2 bg-luxury-beige-50/10 hover:bg-luxury-beige-50/30 rounded-lg border border-luxury-brown-100 cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={roomChecked}
                        onChange={(e) => setRoomChecked(e.target.checked)}
                        className="w-4 h-4 rounded accent-luxury-brown-950"
                      />
                      <span>Room physically inspected & certified</span>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-luxury-beige-50/10 hover:bg-luxury-beige-50/30 rounded-lg border border-luxury-brown-100 cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={noDamage && !hasRoomDamageFine}
                        onChange={(e) => {
                          setNoDamage(e.target.checked);
                          setHasRoomDamageFine(!e.target.checked);
                        }}
                        className="w-4 h-4 rounded accent-luxury-brown-950"
                      />
                      <span>No damages detected to suite inventory</span>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-luxury-beige-50/10 hover:bg-luxury-beige-50/30 rounded-lg border border-luxury-brown-100 cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={minibarChecked}
                        onChange={(e) => setMinibarChecked(e.target.checked)}
                        className="w-4 h-4 rounded accent-luxury-brown-950"
                      />
                      <span>Mini Bar checked & consumption accounted</span>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-luxury-beige-50/10 hover:bg-luxury-beige-50/30 rounded-lg border border-luxury-brown-100 cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={waterBottlesVerified}
                        onChange={(e) => setWaterBottlesVerified(e.target.checked)}
                        className="w-4 h-4 rounded accent-luxury-brown-950"
                      />
                      <span>Water bottles tally verified</span>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-luxury-beige-50/10 hover:bg-luxury-beige-50/30 rounded-lg border border-luxury-brown-100 cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={laundryVerified}
                        onChange={(e) => setLaundryVerified(e.target.checked)}
                        className="w-4 h-4 rounded accent-luxury-brown-950"
                      />
                      <span>Bed linens, towels, robes matched</span>
                    </label>
                  </div>

                  {/* Verifier Name */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="space-y-1">
                      <label className="font-mono text-[9px] uppercase font-bold text-gray-400">Inspected By</label>
                      <select
                        value={verifierName}
                        onChange={(e) => setVerifierName(e.target.value)}
                        className="w-full px-2 py-1 border border-luxury-brown-200 rounded bg-white text-luxury-brown-950"
                      >
                        {staff.map(s => (
                          <option key={s.id} value={`${s.name} (${s.designation})`}>
                            {s.name} ({s.designation})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono text-[9px] uppercase font-bold text-gray-400">Approval Status</label>
                      <select
                        value={verificationStatus}
                        onChange={(e) => setVerificationStatus(e.target.value as any)}
                        className="w-full px-2 py-1 border border-luxury-brown-200 rounded bg-white font-bold"
                      >
                        <option value="Approved" className="text-emerald-700 font-bold">Approved</option>
                        <option value="Pending" className="text-amber-700 font-bold">Pending</option>
                        <option value="Issue Found" className="text-rose-700 font-bold">Issue Found</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Mark as Due Option (Triggered only if dues exist) */}
                {(() => {
                  const summary = getCheckoutFinancialSummary(checkoutCheckIn);
                  if (summary.dueAmount <= 0) return null;
                  return (
                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-200/60 space-y-3">
                      <div className="flex items-start gap-1.5">
                        <span className="text-amber-800 text-sm">⚠️</span>
                        <div>
                          <p className="font-serif font-bold text-amber-900 text-xs">Unsettled Outstanding Dues (₹{Number(summary.dueAmount || 0).toLocaleString()})</p>
                          <p className="text-[10px] text-amber-700">Dues must be fully settled or marked as due in order to authorize check-out completion.</p>
                        </div>
                      </div>

                      <label className="flex items-center gap-2.5 select-none font-bold text-amber-950 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={markAsDue}
                          onChange={(e) => setMarkAsDue(e.target.checked)}
                          className="w-4.5 h-4.5 rounded border-amber-400 accent-amber-800 cursor-pointer"
                        />
                        <span>Mark as Due (Save balance & create pending record)</span>
                      </label>
                    </div>
                  );
                })()}

              </div>

              {/* RIGHT COLUMN (Stay Financial Ledger & Live Settlement) - 7 Cols */}
        <CheckoutPaymentDetails model={model} />

            </div>

            {/* Modal Footer */}
            <div className="bg-luxury-beige-50/50 p-4 border-t flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={handleCompleteUnifiedCheckout}
                className="px-6 py-3 bg-teal-700 hover:bg-teal-600 text-white font-serif font-bold rounded-lg transition shadow-md cursor-pointer flex items-center gap-1.5"
              >
                ✓ Complete Check-Out & Generate Invoice
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCheckoutModalOpen(false);
                  setCheckoutCheckIn(null);
                  setCheckoutBooking(null);
                }}
                className="px-5 py-3 border border-luxury-brown-200 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-lg transition cursor-pointer"
              >
                Cancel Checkout Panel
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
