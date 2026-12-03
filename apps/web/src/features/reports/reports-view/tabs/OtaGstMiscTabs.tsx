import React from 'react';
import { TrendingUp, GlassWater, Landmark } from 'lucide-react';
import { useReportsView } from '../context';

export const OtaGstMiscTabs: React.FC = () => {
  const {
    checkins,
    reportType,
    refTodayDate,
    taxMonth,
    computedRangeStart,
    computedRangeEnd,
    selectedDates,
    otaSummary,
    maxOtaNetRevenue,
    lodgingTaxableSum5,
    lodgingCGST5,
    lodgingSGST5,
    lodgingTaxableSum18,
    lodgingCGST18,
    lodgingSGST18,
    lodgingTaxableSum,
    totalLodgingCGST,
    totalLodgingSGST,
    foodTaxableSum,
    foodCGST,
    foodSGST,
    ancillaryTaxableSum,
    ancillaryCGST,
    ancillarySGST,
    totalGstInvoicesCollected,
    dailyRevenueLogs,
    waterBottlesSelected,
    totalWaterBottlesIssuedSelected,
  } = useReportsView();
  return (
    <>
      {reportType === 'otaReport' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">IV. Online Travel Agency (OTA) Channel & Commission Statement</h2>
            <p className="text-[10px] text-gray-600">Analysis period from {computedRangeStart} to {computedRangeEnd}. Analysis conducted across {selectedDates.length} selected working dates.</p>
          </div>

          <div className="bg-white border rounded-2xl p-6 shadow-2xs space-y-6">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Booking Channels Performance Breakdown</h3>
              <span className="text-[10px] font-mono text-gray-400 uppercase font-bold">Commission Base Rate: 15.0%</span>
            </div>

            <div className="overflow-x-auto text-xs font-mono">
              <table className="w-full text-left divide-y">
                <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                  <tr>
                    <th className="p-3">Booking Source Agency</th>
                    <th className="p-3 text-center">Reservations Count</th>
                    <th className="p-3 text-right">Gross Channel Tariff</th>
                    <th className="p-3 text-right text-rose-600">Agency Commission (15%)</th>
                    <th className="p-3 text-right text-emerald-700">Net Realized Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y font-medium text-luxury-brown-900">
                  {otaSummary.map(row => (
                    <tr key={row.source} className="hover:bg-slate-50/50">
                      <td className="p-3 font-sans font-bold text-luxury-brown-950 flex items-center gap-2">
                        {/* Channel visual marker */}
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          row.source === 'Walk-in' ? 'bg-slate-400' :
                          row.source === 'OYO' ? 'bg-red-500' :
                          row.source === 'Agoda' ? 'bg-purple-500' :
                          row.source === 'Booking.com' ? 'bg-blue-600' :
                          row.source === 'Goibibo' ? 'bg-orange-500' : 'bg-pink-500'
                        }`}></span>
                        {row.source}
                      </td>
                      <td className="p-3 text-center font-bold font-mono">{row.count} Bookings</td>
                      <td className="p-3 text-right">₹{row.totalRevenue.toLocaleString()}</td>
                      <td className="p-3 text-right text-rose-600">₹{row.commissionPaid.toLocaleString()}</td>
                      <td className="p-3 text-right text-emerald-700 font-bold text-sm">₹{row.netRevenue.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Visual Contribution Progress Bars */}
            <div className="space-y-4 pt-4 border-t border-gray-100">
              <h4 className="text-[11px] font-bold text-luxury-brown-950 uppercase tracking-widest font-mono">Channel net revenue contribution share</h4>
              <div className="space-y-3.5">
                {otaSummary.map(row => {
                  const percentWidth = Math.round((row.netRevenue / maxOtaNetRevenue) * 100);
                  const shareColor = 
                    row.source === 'Walk-in' ? 'bg-slate-500' :
                    row.source === 'OYO' ? 'bg-red-500' :
                    row.source === 'Agoda' ? 'bg-purple-500' :
                    row.source === 'Booking.com' ? 'bg-blue-600' :
                    row.source === 'Goibibo' ? 'bg-orange-500' : 'bg-pink-500';

                  return (
                    <div key={row.source} className="space-y-1 text-xs">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-luxury-brown-900">{row.source}</span>
                        <span className="font-mono text-gray-500">Net: ₹{row.netRevenue.toLocaleString()} ({row.count} bookings)</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${shareColor}`} 
                          style={{ width: `${Math.max(percentWidth, row.netRevenue > 0 ? 3 : 0)}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

        </div>
      )}


      {/* ========================================================================= */}
      {/* ==================== 5. GST TAX DECLARATION PANEL ======================= */}
      {/* ========================================================================= */}
      {reportType === 'gstReport' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">V. India GSTR-1 Inbound Return Compilation</h2>
            <p className="text-[10px] text-gray-600">Official filing reconciliation log for taxable month: {taxMonth}.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Taxable Lodging base</span>
              <span className="text-xl font-bold text-luxury-brown-950 mt-1 block">₹{lodgingTaxableSum.toLocaleString()}</span>
            </div>
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Kitchen Meals Base (5%)</span>
              <span className="text-xl font-bold text-luxury-brown-950 mt-1 block">₹{foodTaxableSum.toLocaleString()}</span>
            </div>
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Ancillary Services Base</span>
              <span className="text-xl font-bold text-luxury-brown-950 mt-1 block">₹{ancillaryTaxableSum.toLocaleString()}</span>
            </div>
            <div className="bg-white border border-[#9E2A2B]/40 p-4 rounded-xl text-center shadow-2xs bg-rose-50/5">
              <span className="text-[#9E2A2B] text-[10px] uppercase font-mono block font-bold">Total CGST+SGST pool</span>
              <span className="text-xl font-bold text-[#9E2A2B] mt-1 block">₹{totalGstInvoicesCollected.toLocaleString()}</span>
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 shadow-2xs">
            <h3 className="text-sm font-serif font-bold text-luxury-brown-950 mb-3 border-b pb-2">Central & State Tax returns Statement</h3>
            <div className="text-xs text-luxury-brown-700 space-y-4">
              <p>This report documents tax pools generated from final guest stays compiled inside month <strong>{taxMonth}</strong>. Rates correspond to Indian hotel taxation rules.</p>
              <div className="overflow-x-auto font-mono">
                <table className="w-full text-left divide-y border">
                  <thead className="bg-slate-50 uppercase text-[9px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Service Pool Type & Slab</th>
                      <th className="p-3 text-right">Taxable Turnover (INR)</th>
                      <th className="p-3 text-right">CGST Pool</th>
                      <th className="p-3 text-right">SGST Pool</th>
                      <th className="p-3 text-right text-luxury-brown-950">Grand GST Total Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-medium text-xs">
                    <tr>
                      <td className="p-3 font-sans font-semibold text-[#9E2A2B]">Room Lodging (5% Budget/Sarai Slab)</td>
                      <td className="p-3 text-right">₹{lodgingTaxableSum5.toLocaleString()}</td>
                      <td className="p-3 text-right text-slate-500">₹{lodgingCGST5.toLocaleString()} <span className="text-[9px]">(2.5%)</span></td>
                      <td className="p-3 text-right text-slate-500">₹{lodgingSGST5.toLocaleString()} <span className="text-[9px]">(2.5%)</span></td>
                      <td className="p-3 text-right font-bold text-luxury-brown-950">₹{(lodgingCGST5 + lodgingSGST5).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-sans font-semibold text-luxury-brown-950">Room Lodging (18% Luxury Slab)</td>
                      <td className="p-3 text-right">₹{lodgingTaxableSum18.toLocaleString()}</td>
                      <td className="p-3 text-right text-slate-500">₹{lodgingCGST18.toLocaleString()} <span className="text-[9px]">(9.0%)</span></td>
                      <td className="p-3 text-right text-slate-500">₹{lodgingSGST18.toLocaleString()} <span className="text-[9px]">(9.0%)</span></td>
                      <td className="p-3 text-right font-bold text-luxury-brown-950">₹{(lodgingCGST18 + lodgingSGST18).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-sans font-semibold text-emerald-800">Kitchen Food Charges (5% Slab)</td>
                      <td className="p-3 text-right">₹{foodTaxableSum.toLocaleString()}</td>
                      <td className="p-3 text-right text-slate-500">₹{foodCGST.toLocaleString()} <span className="text-[9px]">(2.5%)</span></td>
                      <td className="p-3 text-right text-slate-500">₹{foodSGST.toLocaleString()} <span className="text-[9px]">(2.5%)</span></td>
                      <td className="p-3 text-right font-bold text-luxury-brown-950">₹{(foodCGST + foodSGST).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-sans font-semibold text-amber-800">Ancillary Services (18% Slab)</td>
                      <td className="p-3 text-right">₹{ancillaryTaxableSum.toLocaleString()}</td>
                      <td className="p-3 text-right text-slate-500">₹{ancillaryCGST.toLocaleString()} <span className="text-[9px]">(9.0%)</span></td>
                      <td className="p-3 text-right text-slate-500">₹{ancillarySGST.toLocaleString()} <span className="text-[9px]">(9.0%)</span></td>
                      <td className="p-3 text-right font-bold text-luxury-brown-950">₹{(ancillaryCGST + ancillarySGST).toLocaleString()}</td>
                    </tr>
                    <tr className="bg-slate-50 font-bold text-sm text-luxury-brown-950">
                      <td className="p-3 font-sans">AGGREGATED RETURN SUMS</td>
                      <td className="p-3 text-right">₹{(lodgingTaxableSum + foodTaxableSum + ancillaryTaxableSum).toLocaleString()}</td>
                      <td className="p-3 text-right">₹{(totalLodgingCGST + foodCGST + ancillaryCGST).toLocaleString()}</td>
                      <td className="p-3 text-right">₹{(totalLodgingSGST + foodSGST + ancillarySGST).toLocaleString()}</td>
                      <td className="p-3 text-right text-[#9E2A2B]">₹{totalGstInvoicesCollected.toLocaleString()}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

        </div>
      )}


      {/* ========================================================================= */}
      {/* =================== 6. DAILY REVENUE JOURNAL PANEL ====================== */}
      {/* ========================================================================= */}
      {reportType === 'revenueReport' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">VI. Day-by-Day Historical Revenue & Ledger Journal</h2>
            <p className="text-[10px] text-gray-600">System database logs covering recent active operations.</p>
          </div>

          <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-serif font-bold text-luxury-brown-950 border-b pb-2 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" /> Day-by-Day Financial Revenue Ledger
            </h3>
            <div className="overflow-x-auto text-xs font-mono">
              <table className="w-full text-left divide-y">
                <thead className="bg-slate-50 uppercase text-[9px] font-bold text-gray-600">
                  <tr>
                    <th className="p-3">Reference Date</th>
                    <th className="p-3 text-right">Estimated Lodging Sold</th>
                    <th className="p-3 text-right text-emerald-700">Actual Payments Collected</th>
                    <th className="p-3 text-right text-luxury-brown-950">Invoiced Turnover</th>
                    <th className="p-3 text-right">GST Taxes Collected</th>
                    <th className="p-3 text-right text-rose-600">Discounts Allowed</th>
                    <th className="p-3 text-right text-rose-700">Expenses Deducted</th>
                  </tr>
                </thead>
                <tbody className="divide-y font-medium text-luxury-brown-900">
                  {dailyRevenueLogs.map(row => (
                    <tr key={row.date} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-luxury-brown-950">{row.date}</td>
                      <td className="p-3 text-right">₹{row.baseLodgingVal.toLocaleString()}</td>
                      <td className="p-3 text-right text-emerald-700 font-bold">₹{row.totalPaymentsReceived.toLocaleString()}</td>
                      <td className="p-3 text-right text-luxury-brown-950 font-bold">₹{row.totalBilledValue.toLocaleString()}</td>
                      <td className="p-3 text-right text-gray-500">₹{row.gstCollected.toLocaleString()}</td>
                      <td className="p-3 text-right text-rose-600">₹{row.discountAllowed.toLocaleString()}</td>
                      <td className="p-3 text-right text-rose-700">₹{row.totalExpenses.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}


      {/* ========================================================================= */}
      {/* ===================== 7. POLICE SARAI ACT PANEL ========================== */}
      {/* ========================================================================= */}
      {reportType === 'sarai' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">VII. Police Sarai Act Regulatory Register</h2>
            <p className="text-[10px] text-gray-600">Regulatory compliance register generated on reference date: {refTodayDate}.</p>
          </div>

          <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-serif font-bold text-luxury-brown-950 border-b pb-2 flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-luxury-gold-500" /> State police Sarai Guest Registry
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Official regulatory resident log containing legal personal profiles, Aadhaar/Passport credential details, and verified companion counts required for state police compliance audits.
            </p>
            
            <div className="overflow-x-auto text-xs font-mono">
              <table className="w-full text-left divide-y border">
                <thead className="bg-slate-50 uppercase text-[9px] font-bold text-gray-600">
                  <tr>
                    <th className="p-3">S.No</th>
                    <th className="p-3">Guest Profile Name & Origin Address</th>
                    <th className="p-3">Nationality</th>
                    <th className="p-3">Identity Credentials</th>
                    <th className="p-3">Arrival Date</th>
                    <th className="p-3">Room</th>
                    <th className="p-3 text-center">Companions</th>
                  </tr>
                </thead>
                <tbody className="divide-y font-medium text-luxury-brown-900">
                  {(() => {
                    const saraiGuests = checkins.filter(c => {
                      const inDateStr = (c.checkInDate || '').substring(0, 10);
                      const outDateStr = (c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate || inDateStr).substring(0, 10);
                      return selectedDates.some(d => inDateStr <= d && outDateStr >= d) || (inDateStr >= computedRangeStart && inDateStr <= computedRangeEnd);
                    });
                    if (saraiGuests.length === 0) {
                      return (
                        <tr>
                          <td colSpan={7} className="p-8 text-center italic text-gray-400">
                            No staying residents recorded between {computedRangeStart} and {computedRangeEnd}. Adjust From Date / To Date to view audits.
                          </td>
                        </tr>
                      );
                    }
                    return saraiGuests.map((c, idx) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold">{idx + 1}</td>
                        <td className="p-3 font-sans">
                          <span className="font-bold block text-luxury-brown-950">{c.guestName}</span>
                          <span className="text-[10px] text-gray-400 block max-w-xs truncate">{c.address}, {c.city}, {c.state}</span>
                        </td>
                        <td className="p-3">{c.nationality || 'Indian'}</td>
                        <td className="p-3 uppercase text-[10px] text-rose-800 font-bold">
                          {c.idType || 'Aadhaar'}: {c.idNumber || c.aadhaarNumber || 'N/A'}
                        </td>
                        <td className="p-3">{c.checkInDate}</td>
                        <td className="p-3 font-bold text-luxury-brown-900">Room {c.roomNumber}</td>
                        <td className="p-3 text-center font-bold">{c.secondaryGuests?.length || 0}</td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}


      {/* ========================================================================= */}
      {/* ===================== 8. WATER BOTTLES AUDIT LOGS ======================== */}
      {/* ========================================================================= */}
      {reportType === 'waterLogs' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">VIII. Daily Room Water Bottle Inventory Issue Audit</h2>
            <p className="text-[10px] text-gray-600">Inventory audit from {computedRangeStart} to {computedRangeEnd}. Analysis conducted across {selectedDates.length} selected working dates.</p>
          </div>

          <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                <GlassWater className="w-5 h-5 text-sky-500" /> Water Bottle Issue & Inventory Ledger
              </h3>
              <span className="px-3 py-1 bg-sky-50 text-sky-700 font-mono font-bold rounded-lg text-xs">
                Total bottles Issued: {totalWaterBottlesIssuedSelected} Units
              </span>
            </div>

            {waterBottlesSelected.length === 0 ? (
              <p className="text-xs italic text-gray-400 text-center py-8">No water bottle issuance records found for the selected dates.</p>
            ) : (
              <div className="overflow-x-auto text-xs font-mono">
                <table className="w-full text-left divide-y border">
                  <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Reference Date</th>
                      <th className="p-3">Room Number</th>
                      <th className="p-3">Quantity Issued (Units)</th>
                      <th className="p-3">Officer Sign-off</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-medium text-luxury-brown-900">
                    {waterBottlesSelected.map(record => (
                      <tr key={record.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold">{record.date}</td>
                        <td className="p-3 font-sans font-semibold">Room {record.roomNumber}</td>
                        <td className="p-3 text-sky-600 font-bold text-sm">{record.quantity} Bottles</td>
                        <td className="p-3 text-gray-500 italic">Duty Manager Authorized</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}
    </>
  );
};
