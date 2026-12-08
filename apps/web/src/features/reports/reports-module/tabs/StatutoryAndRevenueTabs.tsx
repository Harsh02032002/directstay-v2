import React from 'react';
import { ShieldAlert, Droplets } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useReportsModule } from '../context';

export const StatutoryAndRevenueTabs: React.FC = () => {
  const {
    otaChannels,
    fromDate,
    toDate,
    taxSettings,
    configuredRoomGst,
    currentTab,
    rangeBookings,
    filteredWaterLogs,
  } = useReportsModule();
  return (
    <>
      {/* 11. OTA PAYOUT RECONCILIATION */}
      {currentTab === 'ota_payments' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                OTA Channel Commission, TDS & Net Bank Settlement Reconciliation
              </h3>
              <p className="text-xs text-slate-500">
                Calculated for {formatDate(fromDate)} to {formatDate(toDate)}
              </p>
            </div>
            <span className="text-xs font-bold text-amber-700">FY 2026–27 OTA Ledger</span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">OTA Channel</th>
                <th className="py-3 px-4">Hotel ID</th>
                <th className="py-3 px-4">Bookings Count</th>
                <th className="py-3 px-4">Gross Booking GMV</th>
                <th className="py-3 px-4">OTA Commission</th>
                <th className="py-3 px-4">1% TCS / TDS</th>
                <th className="py-3 px-4 text-right">Net Receivable Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {otaChannels.map((ch) => {
                const matchingRangeBookings = rangeBookings.filter(
                  (b) => b.source && b.source.toLowerCase().includes(ch.name.toLowerCase().slice(0, 4))
                );
                const periodGmv = matchingRangeBookings.reduce((s, b) => s + b.totalPayable, 0);
                const bkgCount = matchingRangeBookings.length;
                const comm = Math.round((periodGmv * ch.commissionPercent) / 100);
                const tds = Math.round(periodGmv * 0.01);
                const netPayout = periodGmv - comm - tds;
                return (
                  <tr key={ch.id}>
                    <td className="py-3 px-4 font-extrabold text-slate-900">{ch.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{ch.hotelCode}</td>
                    <td className="py-3 px-4 font-bold">{bkgCount} Bookings</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(periodGmv)}</td>
                    <td className="py-3 px-4 text-rose-600 font-semibold">
                      - {formatCurrency(comm)} ({ch.commissionPercent}%)
                    </td>
                    <td className="py-3 px-4 text-rose-600 font-semibold">- {formatCurrency(tds)}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-emerald-700">
                      {formatCurrency(netPayout)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 12. GSTR-1 TAX REGISTER (DYNAMIC CGST + SGST SPLIT) */}
      {currentTab === 'gst_tax' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              GSTR-1 B2B & B2C SAC {taxSettings.roomSacCode} Tax Register ({configuredRoomGst}% GST = {taxSettings.roomCgst}% CGST + {taxSettings.roomSgst}% SGST)
            </h3>
            <span className="text-xs font-bold text-emerald-700">
              Total GST Output in Period:{' '}
              {formatCurrency(
                rangeBookings
                  .filter((b) => {
                    const st = String(b.status || '').toLowerCase();
                    return st !== 'cancelled' && st !== 'no-show' && st !== 'draft' && Number(b.taxAmount || 0) > 0;
                  })
                  .reduce((s, b) => s + Number(b.taxAmount || 0), 0)
              )}
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Customer / Company & GSTIN</th>
                <th className="py-3 px-4">Taxable Value</th>
                <th className="py-3 px-4">GST Slab</th>
                <th className="py-3 px-4">CGST ({taxSettings.roomCgst}%)</th>
                <th className="py-3 px-4">SGST ({taxSettings.roomSgst}%)</th>
                <th className="py-3 px-4 text-right">Invoice Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(() => {
                const gstRows = rangeBookings.filter((b) => {
                  const st = String(b.status || '').toLowerCase();
                  return st !== 'cancelled' && st !== 'no-show' && st !== 'draft' && Number(b.taxAmount || 0) > 0;
                });
                if (gstRows.length === 0) {
                  return (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No tax invoices generated between {formatDate(fromDate)} and {formatDate(toDate)}.
                      </td>
                    </tr>
                  );
                }
                return gstRows.map((b) => {
                  const taxable = Math.max(
                    0,
                    b.roomSubtotal + b.otherServicesTotal - b.discountAmount
                  );
                  const cgstVal =
                    configuredRoomGst > 0
                      ? Math.round(b.taxAmount * (taxSettings.roomCgst / configuredRoomGst) * 100) / 100
                      : Math.round((b.taxAmount / 2) * 100) / 100;
                  const sgstVal = Math.round((b.taxAmount - cgstVal) * 100) / 100;
                  return (
                    <tr key={b.id}>
                      <td className="py-3 px-4 font-mono font-bold">
                        {taxSettings.invoicePrefix}
                        {b.billId}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {b.companyName || b.customerName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {b.companyGst ? `B2B GSTIN: ${b.companyGst}` : 'B2C Unregistered'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold">{formatCurrency(taxable)}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                          {b.taxRate ?? configuredRoomGst}% GST
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">{formatCurrency(cgstVal)}</td>
                      <td className="py-3 px-4 font-mono">{formatCurrency(sgstVal)}</td>
                      <td className="py-3 px-4 text-right font-extrabold">
                        {formatCurrency(b.totalPayable)}
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 13. POLICE SARAI / FRRO GUEST REGISTER */}
      {currentTab === 'police_sarai' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Statutory Police Sarai & Foreigner Form-C Verification Register
            </h3>
            <span className="text-xs text-emerald-700 font-bold">
              {rangeBookings.length} Registered Stays in Range
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-4">Room #</th>
                <th className="py-3 px-4">Guest Full Name & Age</th>
                <th className="py-3 px-4">Mobile</th>
                <th className="py-3 px-4">Govt ID Type & Number</th>
                <th className="py-3 px-4">Check-In / Out</th>
                <th className="py-3 px-4">Origin Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rangeBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No guest stays found between {formatDate(fromDate)} and {formatDate(toDate)}.
                  </td>
                </tr>
              ) : (
                rangeBookings.flatMap((b) =>
                  b.guests.map((g) => (
                    <tr key={`${b.id}-${g.id}`}>
                      <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                      <td className="py-3 px-4 font-extrabold text-slate-900">
                        Rm {b.roomNumbers.join(', ')}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        {g.name} ({g.gender}, {g.age}y)
                      </td>
                      <td className="py-3 px-4">+91 {g.phone}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                          {g.documentType}: {g.documentNumber}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{b.address}</td>
                    </tr>
                  ))
                )
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 14. WATER BOTTLE CONSUMPTION LOGS */}
      {currentTab === 'water_logs' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-blue-600" />
              Mineral Water Bottle & Room Amenity Consumption Register
            </h3>
            <span className="text-xs font-bold text-blue-700">
              Total Bottles Delivered in Period:{' '}
              {filteredWaterLogs.reduce((s, w) => s + w.qty, 0)} Bottles
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Room #</th>
                <th className="py-3 px-4">Guest Name</th>
                <th className="py-3 px-4">Bottle Qty</th>
                <th className="py-3 px-4">Billing Type</th>
                <th className="py-3 px-4">Delivered By</th>
                <th className="py-3 px-4 text-right">Folio Charge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredWaterLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No water bottle logs recorded between {formatDate(fromDate)} and {formatDate(toDate)}.
                  </td>
                </tr>
              ) : (
                filteredWaterLogs.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 px-4 text-slate-500">{w.date}</td>
                    <td className="py-3 px-4 font-extrabold">Room {w.roomNumber}</td>
                    <td className="py-3 px-4 font-bold">{w.guestName}</td>
                    <td className="py-3 px-4 font-bold">{w.qty} x 1L Bisleri</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          w.isChargeable
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {w.isChargeable ? 'Chargeable' : 'Complimentary'}
                      </span>
                    </td>
                    <td className="py-3 px-4">{w.deliveredBy}</td>
                    <td className="py-3 px-4 text-right font-extrabold">{formatCurrency(w.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 15. GUEST FOLIOS & REVENUE JOURNAL */}
      {currentTab === 'revenue_journal' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Master Guest Folios & Consolidated Revenue Journal (5% GST)
            </h3>
            <span className="text-xs text-slate-500">
              Period: {formatDate(fromDate)} to {formatDate(toDate)}
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Folio / Booking #</th>
                <th className="py-3 px-4">Guest & Source</th>
                <th className="py-3 px-4">Rooms</th>
                <th className="py-3 px-4">Room Tariff</th>
                <th className="py-3 px-4">Owner Price</th>
                <th className="py-3 px-4">POS / Add-Ons</th>
                <th className="py-3 px-4">GST (5%)</th>
                <th className="py-3 px-4">Grand Total</th>
                <th className="py-3 px-4">Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rangeBookings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No guest folios or revenue recorded between {formatDate(fromDate)} and {formatDate(toDate)}.
                  </td>
                </tr>
              ) : (
                rangeBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{b.customerName}</div>
                      <div className="text-[10px] text-amber-700 font-semibold">{b.source}</div>
                    </td>
                    <td className="py-3 px-4 font-bold">Rm {b.roomNumbers.join(', ')}</td>
                    <td className="py-3 px-4">{formatCurrency((b as any).rackTariff || b.roomSubtotal)}</td>
                    <td className="py-3 px-4 font-bold text-amber-900">{formatCurrency(b.roomSubtotal)}</td>
                    <td className="py-3 px-4">{formatCurrency(b.otherServicesTotal)}</td>
                    <td className="py-3 px-4">{formatCurrency(b.taxAmount)}</td>
                    <td className="py-3 px-4 font-extrabold">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{formatCurrency(b.amountPaid)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}
    </>
  );
};
