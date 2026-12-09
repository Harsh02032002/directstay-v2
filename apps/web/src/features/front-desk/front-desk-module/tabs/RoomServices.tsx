import React from 'react';
import { Droplets } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function RoomServices({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, rooms, waterRoom, bookings, waterTotalBottles, waterFreeBottles, waterRatePerBottle,
    waterLogs, waterBottleEnabled, setWaterRoom, setWaterTotalBottles, setWaterFreeBottles,
    setWaterRatePerBottle, onAddWaterLog, loggedInUser, setLifecycleBanner,
  } = model;

  return (
    <>
      {normalizedSubTab === 'services' && (() => {
        const selectedRoomObj = rooms.find((r) => r.number === waterRoom);
        const activeRoomBooking =
          bookings.find(
            (b) =>
              b.roomNumbers.includes(waterRoom) &&
              b.isCheckedIn &&
              !b.isCheckedOut &&
              b.status !== 'Cancelled' &&
              b.status !== 'No-Show'
          ) ||
          bookings.find(
            (b) =>
              b.roomNumbers.includes(waterRoom) &&
              !b.isCheckedOut &&
              b.status !== 'Cancelled' &&
              b.status !== 'No-Show'
          );

        const totalBottlesSafe = Math.max(1, Math.floor(Number(waterTotalBottles) || 0));
        const freeBottlesSafe = Math.max(0, Math.floor(Number(waterFreeBottles) || 0));
        const chargeableBottles = Math.max(0, totalBottlesSafe - freeBottlesSafe);
        const rateSafe = Math.max(0, r2(waterRatePerBottle));
        const calculatedWaterTotal = r2(chargeableBottles * rateSafe);

        // Room-Wise Water Summary
        const roomWaterMap = new Map<
          string,
          { roomNumber: string; guestName: string; totalQty: number; freeQty: number; chargeableQty: number; totalAmt: number }
        >();
        waterLogs.forEach((log) => {
          const rn = String(log.roomNumber || '');
          const cur = roomWaterMap.get(rn) || {
            roomNumber: rn,
            guestName: log.guestName || 'Guest',
            totalQty: 0,
            freeQty: 0,
            chargeableQty: 0,
            totalAmt: 0,
          };
          const qty = Number(log.qty) || 0;
          const chgQty =
            log.extraChargeableCount !== undefined
              ? Number(log.extraChargeableCount)
              : log.isChargeable
              ? qty
              : 0;
          const compQty =
            log.complimentaryCount !== undefined
              ? Number(log.complimentaryCount)
              : Math.max(0, qty - chgQty);
          cur.totalQty += qty;
          cur.freeQty += compQty;
          cur.chargeableQty += chgQty;
          cur.totalAmt = r2(cur.totalAmt + (Number(log.amount) || 0));
          roomWaterMap.set(rn, cur);
        });
        const roomWaterSummaries = Array.from(roomWaterMap.values());

        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {!waterBottleEnabled ? (
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 h-fit">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <Droplets className="w-4 h-4 text-slate-400" />
                  <span>Water Bottle Tracking is OFF</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Water bottle allocation and billing is currently turned <strong>OFF</strong> for this hotel. To enable mineral water tracking at Check-In, Front Desk, and Checkout, turn ON{' '}
                  <strong>Enable Water Bottle Tracking &amp; Billing</strong> under{' '}
                  <strong>Settings → Master Setup</strong> (or <strong>Tax &amp; Billing</strong>).
                </p>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
                  Existing historical water bottle records remain safely preserved in the ledger on the right.
                </div>
              </div>
            ) : (
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-blue-600" />
                  Log Mineral Water Delivery
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Auto-calculates chargeable bottles (Total − Free) × ₹Rate and syncs to Room Folio.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Select Room</label>
                  <select
                    value={waterRoom}
                    onChange={(e) => setWaterRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                  >
                    {rooms.map((r) => {
                      const occBkg = bookings.find(
                        (b) => b.roomNumbers.includes(r.number) && b.isCheckedIn && !b.isCheckedOut
                      );
                      const labelGuest = occBkg?.customerName || r.currentGuestName || r.status;
                      return (
                        <option key={r.id} value={r.number}>
                          Room {r.number} — {labelGuest}
                        </option>
                      );
                    })}
                  </select>
                  {activeRoomBooking && (
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                      ✓ Occupied by {activeRoomBooking.customerName} (#{String(activeRoomBooking.bookingNo).replace(/^#/, '')})
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      Total Bottles Given
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={waterTotalBottles}
                      onChange={(e) => setWaterTotalBottles(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      Complimentary (Free)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={totalBottlesSafe}
                      value={waterFreeBottles}
                      onChange={(e) => setWaterFreeBottles(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      Chargeable Bottles
                    </label>
                    <div className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono font-extrabold text-slate-900">
                      {chargeableBottles} Bottle{chargeableBottles === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      Rate per Bottle (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={waterRatePerBottle}
                      onChange={(e) => setWaterRatePerBottle(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Live Calculation Display */}
                <div
                  className={`p-3 rounded-xl border font-bold text-xs flex items-center justify-between ${
                    chargeableBottles > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <span>
                    {chargeableBottles > 0
                      ? `Chargeable: ${chargeableBottles} Bottles × ₹${rateSafe}`
                      : 'All Bottles Complimentary'}
                  </span>
                  <span className="font-mono text-sm font-extrabold">
                    {chargeableBottles > 0 ? `= ₹${calculatedWaterTotal}` : '₹0 (Complimentary)'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const nowIso = getTodayIst();
                    const nowDateTime = new Date().toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const guestName =
                      activeRoomBooking?.customerName ||
                      selectedRoomObj?.currentGuestName ||
                      'In-House Guest';

                    onAddWaterLog({
                      date: nowIso,
                      dateTime: nowDateTime,
                      roomNumber: waterRoom,
                      bookingId: activeRoomBooking?.id,
                      checkInId: activeRoomBooking?.id,
                      guestName,
                      qty: totalBottlesSafe,
                      complimentaryCount: Math.min(totalBottlesSafe, freeBottlesSafe),
                      extraChargeableCount: chargeableBottles,
                      ratePerBottle: rateSafe,
                      isChargeable: chargeableBottles > 0,
                      amount: calculatedWaterTotal,
                      deliveredBy: loggedInUser || 'Front Desk',
                    });

                    setLifecycleBanner(
                      `Water delivery logged for Room ${waterRoom} (${guestName}): ${totalBottlesSafe} given (${Math.min(
                        totalBottlesSafe,
                        freeBottlesSafe
                      )} free, ${chargeableBottles} chargeable = ₹${calculatedWaterTotal}).`
                    );
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer shadow-xs"
                >
                  + Record Water Delivery
                </button>
              </div>
            </div>
            )}

            <div className="lg:col-span-2 space-y-4 min-w-0">
              {/* Room-Wise Water Summary */}
              {roomWaterSummaries.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Room-Wise Water Summary
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {roomWaterSummaries.map((rs) => (
                      <div
                        key={rs.roomNumber}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">
                            Room {rs.roomNumber} • {rs.guestName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Total: <strong>{rs.totalQty}</strong> ({rs.freeQty} Free •{' '}
                            <strong className="text-amber-800">{rs.chargeableQty} Chargeable</strong>)
                          </div>
                        </div>
                        <div className="font-mono font-extrabold text-sm text-slate-900">
                          {formatCurrency(rs.totalAmt)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Water Bottle Log Table */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm min-w-0 overflow-hidden">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Water Bottle & Room Amenity Logs ({waterLogs.length})
                </h3>
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                        <th className="py-2.5 px-3">Date & Time</th>
                        <th className="py-2.5 px-3">Room</th>
                        <th className="py-2.5 px-3">Guest Name</th>
                        <th className="py-2.5 px-3">Bottles (Total / Free / Paid)</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Supplied By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {waterLogs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            No water bottle deliveries recorded yet.
                          </td>
                        </tr>
                      ) : (
                        waterLogs.map((log) => {
                          const totalB = Number(log.qty) || 0;
                          const chgB =
                            log.extraChargeableCount !== undefined
                              ? Number(log.extraChargeableCount)
                              : log.isChargeable
                              ? totalB
                              : 0;
                          const freeB =
                            log.complimentaryCount !== undefined
                              ? Number(log.complimentaryCount)
                              : Math.max(0, totalB - chgB);
                          return (
                            <tr key={log.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                {log.dateTime || log.date}
                              </td>
                              <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                                Room {log.roomNumber}
                              </td>
                              <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                                {log.guestName}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900">{totalB} Total</span>
                                <span className="text-[11px] text-slate-500 ml-1">
                                  ({freeB} Free • {chgB} Paid
                                  {log.ratePerBottle && chgB > 0 ? ` @ ₹${log.ratePerBottle}` : ''})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    log.isChargeable
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {log.isChargeable ? 'Chargeable' : 'Complimentary'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                                {formatCurrency(log.amount)}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                {log.deliveredBy}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
