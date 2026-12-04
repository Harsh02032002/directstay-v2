import React from 'react';
import type { ScreenModel } from '../types';

export default function Calendar({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, rooms, bookings, onSelectBooking,
  } = model;

  return (
    <>
      {normalizedSubTab === 'calendar' && (() => {
        const tapeDays = Array.from({ length: 7 }, (_, idx) => {
          const d = new Date();
          d.setDate(d.getDate() + idx);
          const iso = d.toISOString().slice(0, 10);
          const label = d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            weekday: 'short',
          });
          return { iso, label };
        });
        return (
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  7-Day Interactive Room Tape Chart (Overlap-Protected)
                </h3>
                <p className="text-xs text-slate-500">
                  Visual room allocation matrix across {tapeDays[0].label} – {tapeDays[6].label}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-blue-600 inline-block" /> Occupied
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-indigo-500 inline-block" /> Confirmed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block" />{' '}
                  Available
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="p-3 text-left rounded-tl-xl">Room Asset</th>
                    <th className="p-3 text-left">Category</th>
                    {tapeDays.map((d) => (
                      <th key={d.iso} className="p-3 text-center border-l border-slate-800">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rooms.map((room) => (
                    <tr key={room.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{room.name}</td>
                      <td className="p-3 text-slate-500">{room.category}</td>
                      {tapeDays.map((d) => {
                        const bkg = bookings.find(
                          (b) =>
                            b.roomNumbers.includes(room.number) &&
                            b.status !== 'Cancelled' &&
                            b.status !== 'No-Show' &&
                            d.iso >= b.checkInDate &&
                            d.iso < b.checkOutDate
                        );
                        return (
                          <td key={d.iso} className="p-2 border-l border-slate-100 text-center">
                            {bkg ? (
                              <div
                                onClick={() => onSelectBooking(bkg)}
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer truncate ${
                                  bkg.isCheckedIn
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-indigo-100 text-indigo-900 border border-indigo-300'
                                }`}
                              >
                                {bkg.customerName}
                              </div>
                            ) : (
                              <span className="text-[10px] text-emerald-600 font-semibold">
                                ₹{room.rate}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}
    </>
  );
}
