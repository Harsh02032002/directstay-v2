import React from 'react';
import { ShieldCheck, Terminal, Globe, Calendar, ArrowRightLeft, Send } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useOtaManagerModule } from '../context';

export const InventorySection: React.FC = () => {
  const {
    activeSubTab,
    rooms,
    assetGroups,
    remoteState,
    activeChannels,
    pushType,
    setPushType,
    pushChannelId,
    setPushChannelId,
    isPushing,
    pushResultLog,
    setViewingBooking,
    handleExecutePush,
    handleToggleInventoryStopSell,
    updatingStopSellKey,
    otaBookings,
    totalPhysicalRooms,
    availableRoomsCount,
    bookedRoomsCount,
    maintenanceRoomsCount,
    blockedRoomsCount,
  } = useOtaManagerModule();
  return (
    <>
{activeSubTab === 'inventory' && (
        <div className="space-y-5">
          {/* Inventory Overview KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total Hotel Rooms</span>
              <div className="text-2xl font-black text-slate-900 mt-1">{totalPhysicalRooms}</div>
              <span className="text-[11px] text-slate-500">Physical Rooms</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Sellable Today</span>
              <div className="text-2xl font-black text-emerald-700 mt-1">{availableRoomsCount}</div>
              <span className="text-[11px] text-emerald-600 font-bold">Live on OTAs</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Booked / Occupied</span>
              <div className="text-2xl font-black text-blue-700 mt-1">{bookedRoomsCount}</div>
              <span className="text-[11px] text-blue-600 font-bold">Front Desk + OTAs</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Maintenance</span>
              <div className="text-2xl font-black text-amber-700 mt-1">{maintenanceRoomsCount}</div>
              <span className="text-[11px] text-amber-600 font-bold">Excluded from OTA</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Blocked Rooms</span>
              <div className="text-2xl font-black text-purple-700 mt-1">{blockedRoomsCount}</div>
              <span className="text-[11px] text-purple-600 font-bold">Protected Inventory</span>
            </div>
          </div>

          {/* Date-Wise Inventory Sellable Matrix */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-600" />
                  7-Day Date-Wise Sellable Inventory Matrix
                </h3>
                <p className="text-xs text-slate-500">
                  Live sellable room count per category. Automatically deducts reservations, room blocks, and maintenance.
                </p>
              </div>
              <div className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Overbooking Protection: Active
              </div>
            </div>

            <div className="overflow-x-auto">
              {(() => {
                const matrix = remoteState?.inventoryMatrix;
                const fallbackDates = Array.from({ length: 7 }).map((_, idx) =>
                  new Date(Date.now() + idx * 86400000).toISOString().slice(0, 10)
                );
                const dates: string[] =
                  Array.isArray(matrix?.dates) && matrix.dates.length > 0 ? matrix.dates : fallbackDates;
                const matrixCats: any[] =
                  Array.isArray(matrix?.dateWiseByCategory) && matrix.dateWiseByCategory.length > 0
                    ? matrix.dateWiseByCategory
                    : assetGroups.map((grp: any) => {
                        const catRooms = rooms.filter((r: any) => r.category === grp.name);
                        const avail = catRooms.filter((r: any) => r.status === 'Available' && r.isLive !== false).length;
                        return {
                          categoryName: grp.name,
                          totalRooms: catRooms.length,
                          daily: dates.map((dt) => ({
                            date: dt,
                            availableRooms: avail,
                            rawAvailableRooms: avail,
                            bookedRooms: catRooms.length - avail,
                            stopSell: false,
                          })),
                        };
                      });

                return (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white">
                        <th className="p-3 rounded-tl-xl">Category</th>
                        <th className="p-3 text-center">Total Rooms</th>
                        {dates.map((dt) => {
                          const d = new Date(`${dt}T00:00:00`);
                          const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                          const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                          return (
                            <th key={dt} className="p-3 text-center">
                              <div className="font-bold">{dayName}</div>
                              <div className="text-[10px] text-amber-400">{dateStr}</div>
                            </th>
                          );
                        })}
                        <th className="p-3 rounded-tr-xl text-center">Stop Sell Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium">
                      {matrixCats.length === 0 ? (
                        <tr>
                          <td colSpan={dates.length + 3} className="p-6 text-center text-slate-400">
                            No room categories configured yet. Add rooms in Property Setup → Rooms &amp; Category.
                          </td>
                        </tr>
                      ) : (
                        matrixCats.map((cat: any) => {
                          const allStopped =
                            Array.isArray(cat.daily) &&
                            cat.daily.length > 0 &&
                            cat.daily.every((d: any) => Boolean(d.stopSell));
                          const rowBusy = updatingStopSellKey === `${cat.categoryName}:ALL`;
                          return (
                            <tr key={cat.categoryName} className="hover:bg-slate-50">
                              <td className="p-3 font-black text-slate-900">{cat.categoryName}</td>
                              <td className="p-3 text-center font-bold text-slate-600">{cat.totalRooms}</td>
                              {dates.map((dt) => {
                                const day = cat.daily?.find((d: any) => d.date === dt) || {
                                  date: dt,
                                  availableRooms: 0,
                                  rawAvailableRooms: 0,
                                  bookedRooms: 0,
                                  stopSell: false,
                                };
                                const sellable = Math.max(0, Number(day.availableRooms ?? 0));
                                const cellBusy = updatingStopSellKey === `${cat.categoryName}:${dt}`;
                                return (
                                  <td key={dt} className="p-2.5 text-center">
                                    <button
                                      type="button"
                                      disabled={Boolean(updatingStopSellKey)}
                                      onClick={() =>
                                        handleToggleInventoryStopSell(
                                          cat.categoryName,
                                          [dt],
                                          !day.stopSell,
                                          day.rawAvailableRooms ?? cat.totalRooms
                                        )
                                      }
                                      title={
                                        day.stopSell
                                          ? `Stop Sell active on ${dt} (raw free: ${day.rawAvailableRooms ?? 0}). Click to reopen.`
                                          : `${sellable} sellable / ${day.bookedRooms ?? 0} booked on ${dt}. Click to toggle Stop Sell.`
                                      }
                                      className={`px-2.5 py-1 rounded-lg font-black text-xs transition cursor-pointer disabled:opacity-60 ${
                                        day.stopSell
                                          ? 'bg-rose-600 text-white hover:bg-rose-700'
                                          : sellable === 0
                                          ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                          : sellable <= 2
                                          ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                          : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                      }`}
                                    >
                                      {cellBusy ? '...' : day.stopSell ? 'STOP SELL' : `${sellable} left`}
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="p-3 text-center">
                                <button
                                  type="button"
                                  disabled={Boolean(updatingStopSellKey)}
                                  onClick={() =>
                                    handleToggleInventoryStopSell(
                                      cat.categoryName,
                                      dates,
                                      !allStopped,
                                      cat.totalRooms
                                    )
                                  }
                                  className={`px-3 py-1 rounded-lg border font-bold text-[11px] cursor-pointer disabled:opacity-60 ${
                                    allStopped
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                  }`}
                                >
                                  {rowBusy ? 'Saving...' : allStopped ? 'Reopen 7 Days' : 'Stop Sell 7 Days'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 5: TWO-WAY PUSH & ARI ENGINE                             */}
{/* ================================================================ */}
{activeSubTab === 'sync' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-amber-600" />
              Two-Way PMS ↔ OTA Rates & Availability Push Engine
            </h2>
            <p className="text-xs text-slate-500">
              Synchronize Room Prices, Available Inventory, and Min/Max Stay Restrictions directly into connected OTA extranets.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <label className="block text-xs font-bold text-slate-700">1. Select Push Payload Type</label>
              <select
                value={pushType}
                onChange={(e) => setPushType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-bold text-xs"
              >
                <option value="FULL_ARI">FULL ARI (Rates, Inventory & Restrictions)</option>
                <option value="RATES">RATES ONLY (Prices, Weekday & Weekend Tariffs)</option>
                <option value="INVENTORY">INVENTORY ONLY (Room Availability & Blocks)</option>
              </select>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <label className="block text-xs font-bold text-slate-700">2. Target Channel</label>
              <select
                value={pushChannelId}
                onChange={(e) => setPushChannelId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-bold text-xs"
              >
                <option value="all">All Connected Channels ({activeChannels.length})</option>
                {activeChannels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.logoBadge})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-end">
              <button
                type="button"
                onClick={handleExecutePush}
                disabled={isPushing}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Send className={`w-4 h-4 ${isPushing ? 'animate-bounce' : ''}`} />
                {isPushing ? 'Pushing to OTA APIs...' : 'Execute Outbound Push Now'}
              </button>
            </div>
          </div>

          {/* Real Outbound Push Result Log */}
          {pushResultLog && (
            <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <span className="font-bold text-amber-400 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4" /> Live ARI Push Confirmation
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  Timestamp: {new Date().toLocaleTimeString('en-IN')}
                </span>
              </div>
              <div className="space-y-2 text-xs font-mono">
                {pushResultLog.map((r, i) => (
                  <div key={i} className="flex items-center justify-between bg-slate-800/80 p-2.5 rounded-lg">
                    <span className="font-bold text-emerald-400">
                      [{r.channelBadge || 'OTA'}] {r.channelName}:
                    </span>
                    <span className="text-slate-300">
                      Rooms Synced: {r.roomsSynced} | Status: {r.status || '200 OK'}
                    </span>
                    <span className="text-emerald-300 font-bold">{r.message || 'Push Successful'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 6: OTA BOOKING FEED                                      */}
{/* ================================================================ */}
{activeSubTab === 'bookings' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden space-y-0">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-amber-600" />
                Live OTA Reservation Feed & Auto-Allocations
              </h3>
              <p className="text-xs text-slate-500">
                Bookings received via MakeMyTrip, Goibibo, Booking.com & Agoda. Auto-updates PMS availability.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-xl bg-slate-100 font-bold text-slate-700">
                Total Bookings: {otaBookings.length}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold">
                  <th className="py-3 px-4">Booking Ref</th>
                  <th className="py-3 px-4">OTA Channel</th>
                  <th className="py-3 px-4">Guest Details</th>
                  <th className="py-3 px-4">Assigned Room</th>
                  <th className="py-3 px-4">Stay Dates</th>
                  <th className="py-3 px-4">Guests</th>
                  <th className="py-3 px-4">Gross Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {otaBookings.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      No OTA bookings received yet. Use the "Webhooks & Inbound Sim" tab to simulate an incoming reservation.
                    </td>
                  </tr>
                ) : (
                  otaBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{b.bookingNo}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {b.sourceBookingId || `OTA-${b.id.slice(-6)}`}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[10px]">
                          {b.source}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{b.customerName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {b.mobile ? `+91 •••••${b.mobile.slice(-4)}` : 'Verified Guest'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-black text-slate-800">
                        Room {b.roomNumbers?.join(', ') || 'Auto-Allocated'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-700">
                        {b.guests?.length || b.adults || 2} Pax
                      </td>
                      <td className="py-3 px-4 font-black text-slate-900">
                        {formatCurrency(b.totalPayable)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          {b.paymentStatus || 'Paid (OTA Collect)'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            b.status === 'Cancelled'
                              ? 'bg-rose-100 text-rose-800'
                              : b.status === 'Checked In'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingBooking(b)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[11px] cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 7: WEBHOOKS & INBOUND CHANGE SIMULATOR                   */}
{/* ================================================================ */}
    </>
  );
};
