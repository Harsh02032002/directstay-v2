import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel } from '../../../billing/HybridSplitPaymentBox';
import { User, Calendar, Pencil, DollarSign, Key } from 'lucide-react';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function EditBooking({ model }: { model: ScreenModel }) {
  const {
    isEditModalOpen, selectedEditBooking, setIsEditModalOpen, setSelectedEditBooking, editForm,
    setEditForm, rooms, calcNights, setEditHybridRows, editHybridRows, handleSaveEditForm,
  } = model;

  return (
    <>
      {isEditModalOpen && selectedEditBooking && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl my-8 animate-in fade-in duration-300">
            {/* Modal Header */}
            <div className="bg-luxury-brown-900 p-5 text-white flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2">
                <Pencil className="w-5 h-5 text-luxury-gold-400" />
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-gold-200">
                    Edit Front-Desk Reservation Particulars
                  </h3>
                  <p className="text-[10px] text-luxury-gold-300/80 font-mono mt-0.5">Booking ID: {selectedEditBooking.id}</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsEditModalOpen(false);
                  setSelectedEditBooking(null);
                }}
                className="text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Form Body */}
            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-xs font-sans">
              
              {/* Part 1: Primary Guest Details */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-4 h-4 text-luxury-gold-500" /> 1. Guest Registration Info
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Guest Name *</label>
                    <input
                      type="text"
                      value={editForm.guestName}
                      onChange={(e) => setEditForm({ ...editForm, guestName: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Mobile Number *</label>
                    <input
                      type="text"
                      value={editForm.mobile}
                      onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Email Address</label>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Aadhaar / Passport ID Proof</label>
                    <input
                      type="text"
                      value={editForm.aadhaarNumber}
                      onChange={(e) => setEditForm({ ...editForm, aadhaarNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Permanent Address</label>
                  <textarea
                    rows={2}
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              {/* Part 2: Room Inventory Assignment */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-4 h-4 text-luxury-gold-500" /> 2. Room Unit & Category Setup
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Assigned Room Unit *</label>
                    <select
                      value={editForm.roomNumber}
                      onChange={(e) => {
                        const selectedNum = e.target.value;
                        const matchingRoom = rooms.find(r => r.number === selectedNum);
                        const rate = matchingRoom ? matchingRoom.rate : 2500;
                        const cat = matchingRoom ? matchingRoom.category : 'Standard';
                        
                        // Calculate nights
                        const calculatedNights = calcNights(editForm.checkInDate, editForm.checkOutDate);
                        
                        setEditForm({
                          ...editForm,
                          roomNumber: selectedNum,
                          roomType: cat,
                          bookingAmount: rate * calculatedNights
                        });
                      }}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="">Select Room Number</option>
                      {rooms.map(room => (
                        <option key={room.id} value={room.number}>
                          Suite {room.number} - {room.category} (₹{Number(room.rate || 0).toLocaleString()}/N)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Derived Room Category</label>
                    <input
                      type="text"
                      value={editForm.roomType}
                      onChange={(e) => setEditForm({ ...editForm, roomType: e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-luxury-beige-50 text-luxury-brown-850 text-xs focus:outline-none cursor-not-allowed"
                      readOnly
                    />
                  </div>
                </div>
              </div>

              {/* Part 3: Stay Dates & Duration */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-luxury-gold-500" /> 3. Timeline & Duration
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Check-In Date *</label>
                    <input
                      type="date"
                      value={editForm.checkInDate}
                      onChange={(e) => {
                        const inDate = e.target.value;
                        const calculatedNights = calcNights(inDate, editForm.checkOutDate);
                        const room = rooms.find(r => r.number === editForm.roomNumber);
                        const rate = room ? room.rate : 2500;
                        
                        setEditForm({
                          ...editForm,
                          checkInDate: inDate,
                          bookingAmount: rate * calculatedNights
                        });
                      }}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Check-Out Date *</label>
                    <input
                      type="date"
                      value={editForm.checkOutDate}
                      onChange={(e) => {
                        const outDate = e.target.value;
                        const calculatedNights = calcNights(editForm.checkInDate, outDate);
                        const room = rooms.find(r => r.number === editForm.roomNumber);
                        const rate = room ? room.rate : 2500;
                        
                        setEditForm({
                          ...editForm,
                          checkOutDate: outDate,
                          bookingAmount: rate * calculatedNights
                        });
                      }}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 bg-luxury-beige-50 rounded-xl border border-luxury-brown-100 flex justify-between items-center">
                  <span className="font-serif font-bold text-luxury-brown-900">Total Calculated Stay Duration:</span>
                  <strong className="font-mono text-xs text-luxury-brown-950 bg-[color:var(--ds-accent-2,#C5A059)]/20 px-3 py-1 rounded-md">
                    {calcNights(editForm.checkInDate, editForm.checkOutDate)} Nights
                  </strong>
                </div>
              </div>

              {/* Part 4: Financial particulars */}
              <div className="space-y-3.5">
                <h4 className="font-serif font-bold text-luxury-brown-950 text-xs border-b border-luxury-brown-100 pb-1 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-luxury-gold-500" /> 4. Financial & Tariff Details
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Total Room Amount (Tariff)</label>
                    <input
                      type="number"
                      value={editForm.bookingAmount}
                      onChange={(e) => setEditForm({ ...editForm, bookingAmount: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Advance Amount Paid</label>
                    <input
                      type="number"
                      value={editForm.advanceAmount}
                      onChange={(e) => setEditForm({ ...editForm, advanceAmount: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Booking Source</label>
                    <CustomizableSelect
                      value={editForm.bookingSource}
                      onChange={(e) => setEditForm({ ...editForm, bookingSource: e.target.value as any })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="Walk-in">Walk-in (Direct)</option>
                      <option value="OYO">OYO Rooms</option>
                      <option value="Agoda">Agoda</option>
                      <option value="Booking.com">Booking.com</option>
                      <option value="Goibibo">Goibibo</option>
                      <option value="MakeMyTrip">MakeMyTrip</option>
                    </CustomizableSelect>
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Payment Method</label>
                    <select
                      value={editForm.paymentMethod}
                      onChange={(e) => {
                        const val = e.target.value as any;
                        if (val === 'Hybrid') {
                          setEditHybridRows(createInitialHybridRows(Number((editForm as any).advanceAmount) || 0, ['Cash', 'UPI', 'Card', 'Online']));
                        }
                        setEditForm({ ...editForm, paymentMethod: val });
                      }}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="Cash">Cash Currency</option>
                      <option value="Online">Online Bank Transfer</option>
                      <option value="Card">Credit/Debit Card</option>
                      <option value="UPI">UPI Digital Payment</option>
                      <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                    </select>
                    {editForm.paymentMethod === 'Hybrid' && (
                      <HybridSplitPaymentBox
                        rows={editHybridRows}
                        onChange={(rows) => {
                          setEditHybridRows(rows);
                          setEditForm({ ...editForm, transactionId: formatHybridLabel(rows) });
                        }}
                        modes={['Cash', 'UPI', 'Card', 'Online']}
                        compact
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Transaction Reference ID</label>
                    <input
                      type="text"
                      value={editForm.transactionId}
                      onChange={(e) => setEditForm({ ...editForm, transactionId: e.target.value })}
                      placeholder="e.g. UPI-992384918"
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Payment Status</label>
                    <select
                      value={editForm.paymentStatus}
                      onChange={(e) => setEditForm({ ...editForm, paymentStatus: e.target.value as any })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="Unpaid">Unpaid / Pending</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Fully Paid">Fully Paid</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Adults</label>
                      <input
                        type="number"
                        min={1}
                        value={editForm.adults}
                        onChange={(e) => setEditForm({ ...editForm, adults: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Children</label>
                      <input
                        type="number"
                        min={0}
                        value={editForm.children}
                        onChange={(e) => setEditForm({ ...editForm, children: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-500">Reception Notes & Directives</label>
                  <input
                    type="text"
                    value={editForm.notes}
                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-900 text-xs focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer buttons */}
            <div className="bg-luxury-beige-50/50 p-4 border-t flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={handleSaveEditForm}
                className="px-5 py-2.5 bg-[color:var(--ds-accent-2,#C5A059)] hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold rounded-lg transition shadow-md cursor-pointer"
              >
                ✓ Save Changes
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setSelectedEditBooking(null);
                }}
                className="px-5 py-2.5 border border-luxury-brown-200 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-lg transition cursor-pointer"
              >
                Cancel Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
