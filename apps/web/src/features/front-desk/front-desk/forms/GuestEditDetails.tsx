import React from 'react';
import { computeExtraPersonForOccupancy } from '../utils/guestDraft';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function GuestEditDetails({ model }: { model: ScreenModel }) {
  const {
    editGuestName, setEditGuestName, editGuestMobile, setEditGuestMobile, editGuestEmail,
    setEditGuestEmail, editGuestRoomNo, setEditGuestRoomNo, rooms, editingInHouseGuest,
    setEditGuestRoomRate, editGuestRoomRate, checkins, editGuestIdType, setEditGuestIdType,
    editGuestIdNumber, setEditGuestIdNumber, editGuestBookingType, setEditGuestBookingType,
    editGuestBookingSource, setEditGuestBookingSource, editGuestCompanyName, setEditGuestCompanyName,
    editGuestGstNumber, setEditGuestGstNumber, editGuestCheckInDate, setEditGuestCheckInDate,
    editGuestCheckOutDate, setEditGuestCheckOutDate, editGuestNumGuests, setEditGuestNumGuests,
    editGuestExtraPersonRate, setEditGuestHasExtraPerson, setEditGuestExtraPersonCount,
    setEditGuestExtraPersonRate,
  } = model;

  return (
    <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Guest Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editGuestName}
                    onChange={e => setEditGuestName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Mobile Number *</label>
                  <input
                    type="text"
                    required
                    value={editGuestMobile}
                    onChange={e => setEditGuestMobile(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Email Address</label>
                  <input
                    type="email"
                    value={editGuestEmail}
                    onChange={e => setEditGuestEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449]"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Allocated Room (Room Transfer) *</label>
                  <select
                    required
                    value={editGuestRoomNo}
                    onChange={e => {
                      const nextRoomNo = e.target.value;
                      setEditGuestRoomNo(nextRoomNo);
                      const nextRoomObj = rooms.find(r => r.number === nextRoomNo);
                      if (nextRoomObj && nextRoomNo !== editingInHouseGuest.roomNumber) {
                        setEditGuestRoomRate(nextRoomObj.rate || editGuestRoomRate);
                      }
                    }}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-bold"
                  >
                    {rooms.map(r => {
                      const isCurrent = r.number === editingInHouseGuest.roomNumber;
                      const hasActiveGuest = checkins.some(
                        c =>
                          c.id !== editingInHouseGuest.id &&
                          !c.checkedOutDateTime &&
                          c.status !== 'Checked-Out' &&
                          c.status !== 'Departed' &&
                          (c.roomNumber === r.number || (c.bookedRooms || []).some(br => br.roomNumber === r.number))
                      );
                      const isOcc = !isCurrent && hasActiveGuest;
                      return (
                        <option key={r.number} value={r.number} disabled={isOcc}>
                          Room {r.number} — {r.category} {isCurrent ? '(Current Room)' : isOcc ? '(Occupied)' : `(Available • ₹${r.rate}/night)`}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">ID Document Type</label>
                  <CustomizableSelect
                    value={editGuestIdType}
                    onChange={e => setEditGuestIdType(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449]"
                  >
                    <option value="Aadhaar">Aadhaar Card</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Voter ID">Voter ID</option>
                    <option value="Other">Other ID</option>
                  </CustomizableSelect>
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">ID Proof Number</label>
                  <input
                    type="text"
                    value={editGuestIdNumber}
                    onChange={e => setEditGuestIdNumber(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Booking Type</label>
                  <select
                    value={editGuestBookingType}
                    onChange={e => setEditGuestBookingType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-bold"
                  >
                    <option value="Individual">Individual</option>
                    <option value="Group">Group</option>
                    <option value="Corporate">Corporate</option>
                    <option value="Event / Banquet">Event / Banquet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Booking Source</label>
                  <CustomizableSelect
                    value={editGuestBookingSource}
                    onChange={e => setEditGuestBookingSource(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-semibold"
                  >
                    <option value="Walk-in">Walk-in / Direct</option>
                    <option value="Direct">Direct</option>
                    <option value="Phone">Phone</option>
                    <option value="Website">Website</option>
                    <option value="Corporate">Corporate</option>
                    <option value="Travel Agent">Travel Agent</option>
                    <option value="MakeMyTrip">MakeMyTrip</option>
                    <option value="Goibibo">Goibibo</option>
                    <option value="Booking.com">Booking.com</option>
                    <option value="Agoda">Agoda</option>
                    <option value="OYO">OYO</option>
                    <option value="Airbnb">Airbnb</option>
                  </CustomizableSelect>
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Company Name (Optional GST Bill)</label>
                  <input
                    type="text"
                    value={editGuestCompanyName}
                    onChange={e => setEditGuestCompanyName(e.target.value)}
                    placeholder="Corporate / Company Name"
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449]"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Customer GSTIN Number</label>
                  <input
                    type="text"
                    value={editGuestGstNumber}
                    onChange={e => setEditGuestGstNumber(e.target.value.toUpperCase())}
                    placeholder="22AAAAA0000A1Z5"
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Check-In Date *</label>
                  <input
                    type="date"
                    required
                    value={editGuestCheckInDate}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={e => setEditGuestCheckInDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Expected Check-Out Date (Early / Extend) *</label>
                  <input
                    type="date"
                    required
                    value={editGuestCheckOutDate}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={e => setEditGuestCheckOutDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Occupants (Guests)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={editGuestNumGuests}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={e => {
                      const nextCount = Math.max(1, Number(e.target.value) || 1);
                      setEditGuestNumGuests(nextCount);
                      const rmObj = rooms.find(r => r.number === editGuestRoomNo);
                      const epCalc = computeExtraPersonForOccupancy(nextCount, rmObj, editGuestExtraPersonRate || 500);
                      setEditGuestHasExtraPerson(epCalc.hasExtraPerson);
                      setEditGuestExtraPersonCount(epCalc.extraPersonCount);
                      if (epCalc.hasExtraPerson) {
                        setEditGuestExtraPersonRate(epCalc.extraPersonRate);
                      }
                    }}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[#263449] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">Agreed Room Rate / Night (₹)</label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={editGuestRoomRate}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={e => setEditGuestRoomRate(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-[color:var(--ds-accent,#C49A3A)] font-mono font-bold"
                  />
                </div>
              </div>
    </>
  );
}
