import React from 'react';
import { useDailyReport } from '../context';


export function BottomSummaryAndPrint() {
  const { activeRange, aggregates, sortedRecords } = useDailyReport();
  return (
    <>
      {/* ----------------- BOTTOM SUMMARY CALCULATIONS CARD ----------------- */}
      <div className="bg-luxury-brown-900 text-white rounded-2xl p-6 md:p-8 border border-luxury-gold-500/30 shadow-lg space-y-6">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-luxury-gold-500/20 pb-4 gap-2">
          <div>
            <h3 className="font-serif font-bold text-lg text-luxury-gold-400">
              Calculated Period Aggregates
            </h3>
            <p className="text-[11px] text-luxury-brown-200 font-mono">
              Summary report generated for timeframe: {activeRange.start} to {activeRange.end}
            </p>
          </div>
          <span className="px-3 py-1 bg-luxury-gold-500/20 text-luxury-gold-300 font-mono text-[10px] uppercase font-bold rounded border border-luxury-gold-500/30">
            System verified audits
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-10 gap-6">
          
          {/* Main revenue metrics (Col span 4) */}
          <div className="md:col-span-4 space-y-4">
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/10">
              <span className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-300 block">
                Total Business Value (Bookings + Extras)
              </span>
              <strong className="text-3xl font-serif font-bold text-luxury-gold-400 block mt-1">
                ₹{Number(aggregates.totalBusiness || 0).toLocaleString()}
              </strong>
              <p className="text-[10px] text-luxury-brown-400 mt-1.5 italic font-medium leading-normal">
                Reflects sum of room tariffs, dining sales, bottled water consumption, and auxiliary guest charges before taxes.
              </p>
            </div>

            <div className="bg-rose-950/25 p-4 rounded-xl border border-[#9E2A2B]/25">
              <span className="text-[10px] uppercase tracking-wider font-mono text-rose-300 block">
                Total Outstanding Receivables
              </span>
              <strong className="text-2xl font-serif font-bold text-rose-400 block mt-1">
                ₹{Number(aggregates.totalPendingPayment || 0).toLocaleString()}
              </strong>
              <p className="text-[10px] text-rose-300/70 mt-1">
                Cumulative due payments pending settlement.
              </p>
            </div>
          </div>

          {/* Collection Receipts Channels (Col span 3) */}
          <div className="md:col-span-3 space-y-3.5 bg-luxury-brown-950/40 p-4 rounded-xl border border-luxury-gold-500/5">
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-luxury-gold-400 font-bold">
              Collections By Channel
            </h4>
            
            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">💵 Total Cash Drawer</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalCashReceived || 0).toLocaleString()}</strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">📱 Total UPI Receipts</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalUPIReceived || 0).toLocaleString()}</strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">💳 Total Cards Received</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalCardReceived || 0).toLocaleString()}</strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">🏦 Total Bank Transfers</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalBankTransfer || 0).toLocaleString()}</strong>
            </div>

            <div className="pt-2 border-t border-luxury-gold-500/10 flex justify-between items-center text-xs">
              <span className="text-luxury-gold-300 font-semibold">🌐 Total OTA Received</span>
              <strong className="font-mono text-luxury-gold-400">₹{Number(aggregates.totalOTAReceived || 0).toLocaleString()}</strong>
            </div>
          </div>

          {/* Ancillary services sales (Col span 3) */}
          <div className="md:col-span-3 space-y-3.5 bg-luxury-brown-950/40 p-4 rounded-xl border border-luxury-gold-500/5">
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-luxury-gold-400 font-bold">
              Ancillary Sales Audits
            </h4>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">🍽️ Total Food Sales</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalFoodSales || 0).toLocaleString()}</strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">💧 Total Water Bottle Sales</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalWaterBottleSales || 0).toLocaleString()}</strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-luxury-brown-300">🧺 Total Extra Charges</span>
              <strong className="font-mono text-white">₹{Number(aggregates.totalExtraCharges || 0).toLocaleString()}</strong>
            </div>

            <div className="pt-2 border-t border-luxury-gold-500/10 flex justify-between items-center text-xs font-semibold">
              <span className="text-luxury-gold-300">⚡ Total Ancillary Sales</span>
              <strong className="font-mono text-luxury-gold-400">
                ₹{(aggregates.totalFoodSales + aggregates.totalWaterBottleSales + aggregates.totalExtraCharges).toLocaleString()}
              </strong>
            </div>
          </div>

        </div>

        <div className="text-center pt-3 border-t border-luxury-gold-500/15 text-[10px] text-luxury-brown-400 font-mono uppercase tracking-wider leading-none select-none">
          © 2026 DirectStay Multi-Tenant PMS Operations Audit Engine
        </div>

      </div>

      {/* ----------------- FULL REPORT FORMAT (PRINT ONLY) ----------------- */}
      <div className="hidden print:block text-xs space-y-6">
        
        <h2 className="text-xl font-serif text-luxury-brown-950 font-bold border-b pb-2">
          Daily Ledger Register - {activeRange.start} to {activeRange.end}
        </h2>

        <table className="w-full border-collapse border border-gray-300 text-[10px] text-left">
          <thead>
            <tr className="bg-gray-100 font-bold border-b border-gray-400">
              <th className="p-2 border border-gray-300">Booking ID</th>
              <th className="p-2 border border-gray-300">Guest Name</th>
              <th className="p-2 border border-gray-300">Owner</th>
              <th className="p-2 border border-gray-300">Room</th>
              <th className="p-2 border border-gray-300 text-right">Tariff</th>
              <th className="p-2 border border-gray-300 text-right">Extras</th>
              <th className="p-2 border border-gray-300 text-right">Food</th>
              <th className="p-2 border border-gray-300 text-right">Water</th>
              <th className="p-2 border border-gray-300 text-right">Total Bill</th>
              <th className="p-2 border border-gray-300">Payment</th>
              <th className="p-2 border border-gray-300">Type</th>
              <th className="p-2 border border-gray-300 text-right">Paid</th>
              <th className="p-2 border border-gray-300 text-right">Pending</th>
              <th className="p-2 border border-gray-300">Check-In</th>
              <th className="p-2 border border-gray-300">Check-Out</th>
            </tr>
          </thead>
          <tbody>
            {sortedRecords.map(r => (
              <tr key={r.id}>
                <td className="p-2 border border-gray-300 font-mono font-bold">{r.id}</td>
                <td className="p-2 border border-gray-300 font-semibold">{r.guestName}</td>
                <td className="p-2 border border-gray-300 text-gray-600">{r.ownerName}</td>
                <td className="p-2 border border-gray-300 font-mono">Room {r.roomNumber}</td>
                <td className="p-2 border border-gray-300 text-right font-mono">₹{r.bookingAmount}</td>
                <td className="p-2 border border-gray-300 text-right font-mono text-purple-700">₹{r.extraCharges}</td>
                <td className="p-2 border border-gray-300 text-right font-mono text-orange-700">₹{r.foodCharges}</td>
                <td className="p-2 border border-gray-300 text-right font-mono text-sky-700">₹{r.waterCharges}</td>
                <td className="p-2 border border-gray-300 text-right font-mono font-bold">₹{r.totalBill}</td>
                <td className="p-2 border border-gray-300 font-mono">{r.paymentMethod}</td>
                <td className="p-2 border border-gray-300 font-mono">{r.bookingType}</td>
                <td className="p-2 border border-gray-300 text-right font-mono font-bold text-emerald-700">₹{r.paidAmount}</td>
                <td className="p-2 border border-gray-300 text-right font-mono font-bold text-red-700">₹{r.pendingAmount}</td>
                <td className="p-2 border border-gray-300 font-mono">{r.checkInDate}</td>
                <td className="p-2 border border-gray-300 font-mono">{r.checkOutDate}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Bottom Aggregates for Print */}
        <div className="border border-gray-400 p-4 bg-gray-50 rounded-lg space-y-4">
          <h3 className="font-bold border-b border-gray-400 pb-1 text-xs uppercase tracking-wider text-gray-800">
            Audit Aggregates Summary
          </h3>
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-[10px]">
            <div className="flex justify-between">
              <span>Total Business (Tariffs + Extras):</span>
              <strong className="font-mono">₹{aggregates.totalBusiness}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Cash Received:</span>
              <strong className="font-mono">₹{aggregates.totalCashReceived}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total UPI Received:</span>
              <strong className="font-mono">₹{aggregates.totalUPIReceived}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Cards Received:</span>
              <strong className="font-mono">₹{aggregates.totalCardReceived}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Bank Transfers:</span>
              <strong className="font-mono">₹{aggregates.totalBankTransfer}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total OTA Received:</span>
              <strong className="font-mono">₹{aggregates.totalOTAReceived}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-red-700 font-semibold">Total Pending Payment:</span>
              <strong className="font-mono text-red-700">₹{aggregates.totalPendingPayment}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Extra Charges:</span>
              <strong className="font-mono">₹{aggregates.totalExtraCharges}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Food Sales:</span>
              <strong className="font-mono">₹{aggregates.totalFoodSales}</strong>
            </div>
            <div className="flex justify-between">
              <span>Total Water Bottle Sales:</span>
              <strong className="font-mono">₹{aggregates.totalWaterBottleSales}</strong>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}
