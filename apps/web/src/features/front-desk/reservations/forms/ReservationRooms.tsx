import React from 'react';
import type { ScreenModel } from '../types';

export default function ReservationRooms({ model }: { model: ScreenModel }) {
  const {
    selectedRoomList, setSelectedRoomNumber, setIsMultiRoomMode, setMultiRoomSelections, setNumberOfRooms,
    rooms, setRoomType, setRoomPrice, setBookingPrice, computeAutoPriceForStay, calNights, adults,
    children, categoriesForPicker, isRoomAvailableForReservation, checkInDate, checkOutDate,
    editingBooking, handleToggleRoom,
  } = model;

  return (
    <>
                <div className="space-y-2.5 p-3 rounded-xl bg-amber-50/30 border border-amber-200/80">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-[11px] font-mono text-luxury-brown-800 uppercase font-bold tracking-wide">
                        Choose Rooms (Category-Wise)
                      </span>
                      <span className="text-[10px] text-luxury-brown-500 font-sans ml-2">
                        (Click room numbers to allocate)
                      </span>
                    </div>
                    {selectedRoomList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoomNumber('');
                          setIsMultiRoomMode(false);
                          setMultiRoomSelections([]);
                          setNumberOfRooms(1);
                          if (rooms[0]) {
                            setRoomType(rooms[0].category);
                            setRoomPrice(rooms[0].rate);
                            setBookingPrice(computeAutoPriceForStay(rooms[0].rate, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, rooms[0]));
                          }
                        }}
                        className="text-[10px] font-mono font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                      >
                        Reset Selection
                      </button>
                    )}
                  </div>

                  {/* Category Groups with Room Number Pills */}
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {categoriesForPicker.length === 0 ? (
                      <div className="text-xs text-luxury-brown-500 italic p-2">
                        No rooms configured yet in Room Management.
                      </div>
                    ) : (
                      categoriesForPicker.map(cat => {
                        const catRooms = rooms.filter(r => r.category === cat);
                        if (catRooms.length === 0) return null;
                        const availCount = catRooms.filter(r => isRoomAvailableForReservation(r, checkInDate, checkOutDate, editingBooking?.id)).length;
                        return (
                          <div key={cat} className="p-2.5 rounded-lg bg-white border border-luxury-brown-200/80 shadow-2xs space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-luxury-brown-900 tracking-wide">
                                {cat}
                              </span>
                              <span className="text-[10px] font-mono text-luxury-brown-600">
                                {availCount} of {catRooms.length} Available
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {catRooms.map(rm => {
                                const rmNum = String(rm.number).trim();
                                const isPicked = selectedRoomList.includes(rmNum);
                                const isAvail = isRoomAvailableForReservation(rm, checkInDate, checkOutDate, editingBooking?.id);
                                return (
                                  <button
                                    key={rm.id || rm.number}
                                    type="button"
                                    disabled={!isAvail && !isPicked}
                                    onClick={() => handleToggleRoom(rm)}
                                    title={
                                      !isAvail && !isPicked
                                        ? `Room ${rm.number} is occupied / reserved`
                                        : `Click to ${isPicked ? 'remove' : 'select'} Room ${rm.number} (₹${rm.rate}/night)`
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                      isPicked
                                        ? 'bg-[#7B1123] text-white border-2 border-[#5a0c1a] shadow-xs'
                                        : isAvail
                                        ? 'bg-amber-50/60 text-luxury-brown-900 border border-luxury-brown-300 hover:border-[#7B1123] hover:bg-amber-100'
                                        : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-50 line-through'
                                    }`}
                                  >
                                    <span>Room {rm.number}</span>
                                    {isPicked && <span className="text-[11px] font-black">✓</span>}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Selected Room Numbers Summary Display */}
                  {selectedRoomList.length > 0 ? (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-950">
                          Allocated Room Numbers:
                        </span>
                        {selectedRoomList.map(num => {
                          const rmObj = rooms.find(r => String(r.number).trim() === num);
                          return (
                            <span
                              key={num}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-xs font-mono font-bold text-emerald-900 shadow-2xs"
                            >
                              <span>Room {num}</span>
                              {rmObj && <span className="text-[10px] text-slate-500 font-sans font-normal">({rmObj.category})</span>}
                              <button
                                type="button"
                                onClick={() => rmObj && handleToggleRoom(rmObj)}
                                className="text-slate-400 hover:text-rose-600 font-bold ml-1 cursor-pointer"
                                title="Remove room"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                      <span className="text-[10px] font-mono font-bold text-emerald-700">
                        Total {selectedRoomList.length} Room{selectedRoomList.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-white border border-dashed border-amber-300 text-[11px] text-luxury-brown-700">
                      <span className="font-bold text-luxury-brown-900">Auto-allocation:</span> Leave empty to auto-allocate upon check-in, or click room numbers above to allocate.
                    </div>
                  )}
                </div>
    </>
  );
}
