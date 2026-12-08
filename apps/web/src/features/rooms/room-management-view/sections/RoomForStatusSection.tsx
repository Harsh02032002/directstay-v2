import React from 'react';
import { Edit2, Check, X, QrCode, Printer } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const RoomForStatusSection: React.FC = () => {
  const {
    rooms,
    bookings,
    hotelSettings,
    qrModalRoom,
    setQrModalRoom,
    viewRoomDetails,
    setViewRoomDetails,
    activeHotelId,
    selectedRoomForStatus,
    setSelectedRoomForStatus,
    blockReasonInput,
    setBlockReasonInput,
    isRestrictedRole,
    handleEditRoomClick,
    handleUpdateRoomStatusDirect,
  } = useRoomManagementView();
  return (
    <>
{/* --- QUICK ROOM STATUS SWITCH / BLOCK MODAL --- */}
{selectedRoomForStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl border border-luxury-gold-500/30 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-serif font-bold text-luxury-brown-950 text-base">Quick Status Update • Room {selectedRoomForStatus.number}</h3>
                <p className="text-xs text-luxury-brown-500">Current Status: <strong>{selectedRoomForStatus.status}</strong></p>
              </div>
              <button onClick={() => setSelectedRoomForStatus(null)} className="text-luxury-brown-400 hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-luxury-brown-800 block">Select Operational Status</label>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Available', 'Clean')}
                  className="p-2.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-xl text-left border border-emerald-300"
                >
                  ✓ Available & Clean
                </button>
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Dirty', 'Dirty')}
                  className="p-2.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl text-left border border-amber-300"
                >
                  🧹 Dirty (Needs Housekeeping)
                </button>
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Inspection', 'Needs Inspection')}
                  className="p-2.5 bg-purple-100 hover:bg-purple-200 text-purple-900 rounded-xl text-left border border-purple-300"
                >
                  🔍 Ready For Inspection
                </button>
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Maintenance', 'In Progress', 'Scheduled Maintenance')}
                  className="p-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-xl text-left border border-amber-300"
                >
                  🛠 Maintenance
                </button>
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Out of Order', 'Dirty', blockReasonInput || 'Out of Order')}
                  className="p-2.5 bg-red-100 hover:bg-red-200 text-red-950 rounded-xl text-left border border-red-300"
                >
                  ⚠️ Out of Order (OOO)
                </button>
                <button
                  onClick={() => handleUpdateRoomStatusDirect(selectedRoomForStatus.id, 'Blocked', 'Clean', blockReasonInput || 'Blocked for VIP')}
                  className="p-2.5 bg-zinc-200 hover:bg-zinc-300 text-zinc-900 rounded-xl text-left border border-zinc-400"
                >
                  🔒 Block Room
                </button>
              </div>
            </div>

            <div className="space-y-1 pt-2 border-t">
              <label className="text-[10px] font-bold text-luxury-brown-600 uppercase block">Block / Maintenance Reason Note</label>
              <input
                type="text"
                value={blockReasonInput}
                onChange={e => setBlockReasonInput(e.target.value)}
                placeholder="Optional reason e.g. Plumbing issue / VIP hold"
                className="w-full bg-luxury-beige-50 border rounded-xl p-2 text-xs text-luxury-brown-950"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedRoomForStatus(null)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-xl text-xs font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
{/* --- ROOM QR CODE DOWNLOAD & PRINT MODAL --- */}
{qrModalRoom && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-5 text-center">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <div className="text-left">
                <span className="text-[10px] font-bold uppercase tracking-widest text-luxury-gold-600 block">
                  Smart Room QR Standee
                </span>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-900">
                  Room {qrModalRoom.number} — {qrModalRoom.category || (qrModalRoom as any).type || 'Room'}
                </h3>
              </div>
              <button
                onClick={() => setQrModalRoom(null)}
                className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {(() => {
              const targetHotelId = qrModalRoom.hotelId || activeHotelId;
              const bookingUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/?hotelBooking=${encodeURIComponent(targetHotelId)}&room=${encodeURIComponent(qrModalRoom.number)}`;
              const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(bookingUrl)}`;
              return (
                <>
                  <div id="printable-room-qr-card" className="bg-luxury-beige-50/70 border-2 border-dashed border-luxury-gold-400/60 rounded-2xl p-6 flex flex-col items-center space-y-3">
                    <div className="px-3 py-1 rounded-full bg-luxury-brown-950 text-luxury-gold-400 text-[10px] font-bold uppercase tracking-widest">
                      {hotelSettings?.name || 'Hotel Direct Check-In & Service'}
                    </div>
                    <div className="text-2xl font-serif font-bold text-luxury-brown-950">
                      ROOM {qrModalRoom.number}
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-md border border-luxury-brown-100">
                      <img
                        src={qrImgUrl}
                        alt={`QR Code Room ${qrModalRoom.number}`}
                        className="w-48 h-48 object-contain mx-auto"
                        crossOrigin="anonymous"
                      />
                    </div>
                    <p className="text-xs font-bold text-luxury-brown-800 max-w-xs">
                      Scan this QR Code with your phone camera for Direct Guest Check-In, Room Availability & Express Services
                    </p>
                    <span className="text-[10px] font-mono text-luxury-brown-500 break-all px-2">
                      {bookingUrl}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <a
                      href={qrImgUrl}
                      download={`Room-${qrModalRoom.number}-QR.png`}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-4 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" /> Download QR
                    </a>
                    <button
                      onClick={() => window.print()}
                      className="py-2.5 px-4 bg-luxury-brown-950 hover:bg-black text-luxury-gold-400 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Printer className="w-4 h-4" /> Print QR Standee
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
{/* --- ROOM DETAILS & ACTIVE GUEST VIEW MODAL --- */}
{viewRoomDetails && (() => {
        const liveViewRoom = rooms.find((r: any) => r.id === viewRoomDetails.id) || viewRoomDetails;
        return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-luxury-brown-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-luxury-gold-600 bg-luxury-gold-50 px-2 py-0.5 rounded-full border border-luxury-gold-200">
                    Room Overview & Inspection
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                    liveViewRoom.status === 'Available' ? 'bg-emerald-100 text-emerald-800' :
                    liveViewRoom.status === 'Occupied' ? 'bg-rose-100 text-rose-800' :
                    liveViewRoom.status === 'Reserved' ? 'bg-amber-100 text-amber-800' :
                    'bg-slate-100 text-slate-800'
                  }`}>
                    {liveViewRoom.status}
                  </span>
                </div>
                <h3 className="text-2xl font-serif font-bold text-luxury-brown-950 mt-1">
                  Room {liveViewRoom.number} — {liveViewRoom.category || (liveViewRoom as any).type || 'Standard'}
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Floor: {liveViewRoom.floor || '1st Floor'} • Bed: {liveViewRoom.bedType || 'King Size Bed'} • Tariff: ₹{(liveViewRoom.rate || 0).toLocaleString('en-IN')}/night
                </p>
              </div>
              <button
                onClick={() => setViewRoomDetails(null)}
                className="text-gray-400 hover:text-gray-700 p-2 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Room Photo Gallery if present */}
            {liveViewRoom.images && liveViewRoom.images.filter(Boolean).length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-brown-600">Room Photos</span>
                <div className="grid grid-cols-3 gap-2">
                  {liveViewRoom.images.filter(Boolean).slice(0, 3).map((img: string, idx: number) => (
                    <div key={idx} className="h-28 rounded-xl overflow-hidden border border-luxury-brown-200 bg-slate-100">
                      <img src={img} alt={`Room ${liveViewRoom.number} photo ${idx + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Room Specifications Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-luxury-beige-50/60 p-4 rounded-2xl border border-luxury-beige-200">
              <div className="bg-white p-3 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-luxury-brown-400 block">Nightly Tariff</span>
                <span className="text-base font-bold font-serif text-luxury-brown-900">₹{(liveViewRoom.rate || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-luxury-brown-400 block">Housekeeping</span>
                <span className={`text-sm font-bold block ${liveViewRoom.cleaningStatus === 'Dirty' ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {liveViewRoom.cleaningStatus || 'Clean'}
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-luxury-brown-400 block">Occupancy</span>
                <span className="text-sm font-bold text-luxury-brown-900">
                  {liveViewRoom.baseOccupancy || 2} Base / {liveViewRoom.maxOccupancy || 3} Max
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-luxury-brown-400 block">Extra Bed</span>
                <span className={`text-sm font-bold block ${liveViewRoom.allowExtraBed !== false ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {liveViewRoom.allowExtraBed !== false ? `Allowed (+₹${liveViewRoom.extraPersonCharge ?? 0})` : 'Not Allowed'}
                </span>
              </div>
            </div>

            {/* Active Guest Info if Occupied or Booked */}
            {(() => {
              const activeBooking = bookings?.find(b =>
                (b.status === 'Checked-In' || b.status === 'Confirmed') &&
                (b.roomNumber === liveViewRoom.number || (Array.isArray((b as any).assignedRooms) && (b as any).assignedRooms.includes(liveViewRoom.number)))
              );

              if (activeBooking) {
                return (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <h4 className="font-serif font-bold text-sm text-luxury-brown-950">
                          Active In-House Guest Details
                        </h4>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {activeBooking.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Guest Name</span>
                        <span className="font-bold text-luxury-brown-900">{activeBooking.guestName || 'Guest'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Contact</span>
                        <span className="font-bold text-luxury-brown-900">{activeBooking.mobile || activeBooking.email || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Booking ID</span>
                        <span className="font-mono text-luxury-gold-700 font-bold">{activeBooking.id}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Stay Dates</span>
                        <span className="font-medium text-slate-700">{activeBooking.checkInDate} to {activeBooking.checkOutDate}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Advance Paid</span>
                        <span className="font-bold text-emerald-700">₹{(activeBooking.advanceAmount || (activeBooking as any).advancePaid || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-luxury-brown-500 uppercase font-bold block">Total Amount</span>
                        <span className="font-bold text-luxury-brown-900">₹{(activeBooking.bookingAmount || (activeBooking as any).totalAmount || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-center text-xs text-slate-500">
                  No active stay or booking assigned to Room {liveViewRoom.number} right now. Room is ready for assignment.
                </div>
              );
            })()}

            {/* Amenities Library */}
            {liveViewRoom.amenities && liveViewRoom.amenities.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-brown-600 block">
                  Configured Amenities
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {liveViewRoom.amenities.map((am: string, i: number) => (
                    <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-luxury-beige-100 text-luxury-brown-900 text-xs font-medium border border-luxury-brown-200">
                      <Check className="w-3 h-3 text-emerald-600" /> {am}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-luxury-brown-100">
              <button
                onClick={() => setViewRoomDetails(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const r = liveViewRoom;
                    setViewRoomDetails(null);
                    setSelectedRoomForStatus(r);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Update Status
                </button>
                {!isRestrictedRole && (
                  <button
                    onClick={() => {
                      const r = liveViewRoom;
                      setViewRoomDetails(null);
                      handleEditRoomClick(r);
                    }}
                    className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-600 text-luxury-brown-950 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Edit Room
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </>
  );
};
