import React from 'react';
import { Edit3, Calendar, FileSpreadsheet } from 'lucide-react';
import type { GuestCheckIn } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

const localTodayStr = () => getTodayIst();

interface CollectionLedgerTableProps {
  hotelName: string;
  formattedDisplayDate: string;
  reportRows: any[];
  totals: any;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  onEditCheckout?: (guest: GuestCheckIn) => void;
}

/** Column 5: nights still to stay after the report date (display only). */
function DaysLeftBadge({ daysLeft, status }: { daysLeft?: number | null; status?: string | null }) {
  if (status === 'checked_out') {
    return <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px]">CHECKED OUT</span>;
  }
  if (status === 'checkout_today') {
    return <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px]">CHECKOUT TODAY</span>;
  }
  if (status === 'overdue') {
    return <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px]">OVERDUE</span>;
  }
  if (typeof daysLeft !== 'number') return <span className="text-slate-300">—</span>;
  const label = `${daysLeft} ${daysLeft === 1 ? 'DAY' : 'DAYS'}`;
  if (status === 'upcoming') {
    return <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px]" title="Not arrived yet: nights booked">{label}</span>;
  }
  return (
    <span className={`px-2 py-0.5 rounded-full border text-[10px] ${daysLeft === 0 ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
      {label}
    </span>
  );
}

export function CollectionLedgerTable({
  hotelName, formattedDisplayDate, reportRows, totals, setSelectedDate, onEditCheckout,
}: CollectionLedgerTableProps) {
  return (
    <>
        {/* Printable Header Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end pb-4 border-b-2 border-[#E5D2A6] gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-6 rounded-full bg-gradient-to-b from-[color:var(--ds-accent-2,#DFB962)] to-[#B5822D] inline-block print:hidden" />
              <h2 className="text-xl md:text-2xl font-serif font-black tracking-wide uppercase text-[#1F2937]">
                {hotelName}
              </h2>
            </div>
            <p className="text-xs font-mono font-bold text-[#9A7120] tracking-wider mt-1 pl-4 print:pl-0">
              DAILY RECEPTION COLLECTION &amp; SETTLEMENT SHEET
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-mono font-bold px-3 py-1.5 bg-[#FBF6E9] text-[#7A5915] border border-[#DFC07A] rounded-xl inline-flex items-center gap-1.5 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span>Date: {formattedDisplayDate}</span>
            </span>
          </div>
        </div>

        {/* Main Grid Table - Crisp Light Luxury Audit Ledger */}
        <div className="overflow-x-auto rounded-2xl border border-[#E5D6B3] shadow-xs bg-white">
          <table className="w-full border-collapse text-left text-[11px] font-mono min-w-[1380px] tabular-nums">
            <thead>
              {/* Date Banner Row matching Excel Row 7 */}
              <tr className="bg-gradient-to-r from-[#FDF8EC] via-[#F9EED4] to-[#FDF8EC] text-[#263449] text-center font-extrabold border-b border-[#E5D6B3] print:bg-white print:text-black">
                <th colSpan={onEditCheckout ? 21 : 20} className="py-2.5 px-3 text-sm tracking-wider font-serif">
                  Daily Settlement Ledger — {formattedDisplayDate}
                </th>
              </tr>

              {/* Header Row 1 (100% Soft Pastel Light Luxury Headers — Zero Dark Cells!) */}
              <tr className="bg-[#FBF6E9] text-[#263449] text-center font-extrabold border-b border-[#E2D3B0] print:bg-gray-100 print:text-black">
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 w-[3%] min-w-[44px] text-center whitespace-nowrap text-[#5B4720]">
                  SR. NO.
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[150px] text-left whitespace-nowrap text-[#263449]">
                  CUSTOMER NAME
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[68px] whitespace-nowrap text-[#263449]">
                  ROOM NO.
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[58px] whitespace-nowrap text-[#263449]">
                  NO OF DAYS
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[78px] whitespace-nowrap text-[#263449]" title="Nights still to stay after this date (4-night stay: 3 on arrival day, then 2, 1, 0)">
                  DAYS<br/>LEFT
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[82px] text-right whitespace-nowrap bg-[#F0F7FF] text-sky-800 print:text-black">
                  OPENING<br/>BALANCE
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[88px] text-right whitespace-nowrap text-[#263449]" title="Agreed Room Tariff">
                  ROOM TARIFF
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[62px] text-right whitespace-nowrap text-[#263449]">
                  GST
                </th>
                <th rowSpan={2} className="border-r border-[#E2D3B0] p-2.5 min-w-[94px] text-right whitespace-nowrap bg-[#F5E9CA] text-[#6E4D0E]">
                  TOTAL<br/><span className="text-[9px] font-bold text-[color:var(--ds-accent-dark,#8B691E)]">ROOM TARIFF (+) GST</span>
                </th>
                <th colSpan={4} className="border-r border-[#E6CCA0] p-2 bg-[#FEF5E7] text-[#9A5B13] font-black tracking-wide whitespace-nowrap">
                  EXTRA SERVICE
                </th>
                <th rowSpan={2} className="border-r border-[#E6CCA0] p-2.5 min-w-[92px] text-right whitespace-nowrap bg-[#FDEBD0] text-[#7E4A0E] font-black">
                  TOTAL EXTRA<br/>SERVICE
                </th>
                <th rowSpan={2} className="border-r border-[#DFC07A] p-2.5 min-w-[106px] text-right whitespace-nowrap bg-[#F4E3B8] text-[#5C3F08] font-black">
                  TOTAL<br/><span className="text-[9px] font-bold text-[#7A5915]">(ROOM TARIFF &amp; EXTRA)</span>
                </th>
                <th colSpan={3} className="border-r border-emerald-200 p-2 bg-[#ECFDF5] text-emerald-800 font-black tracking-wide whitespace-nowrap">
                  PAYMENT
                </th>
                <th rowSpan={2} className="border-r border-emerald-200 p-2.5 min-w-[94px] text-right whitespace-nowrap bg-[#D1FAE5] text-emerald-900 font-black">
                  TOTAL<br/>PAYMENT
                </th>
                <th rowSpan={2} className="border-r border-rose-200 p-2.5 min-w-[88px] text-right whitespace-nowrap bg-[#FFF1F2] text-rose-800 font-black">
                  BALANCE<br/>DUE
                </th>
                {onEditCheckout && (
                  <th rowSpan={2} className="p-2.5 min-w-[70px] text-center whitespace-nowrap bg-slate-50 text-slate-600 print:hidden">
                    ACTION
                  </th>
                )}
              </tr>

              {/* Header Row 2 */}
              <tr className="bg-[#FFF9EF] text-center font-bold border-b border-[#E2D3B0] print:bg-gray-200 print:text-black">
                <th className="border-r border-[#E6CCA0] p-2 min-w-[64px] text-right whitespace-nowrap text-[#9A5B13]">
                  FOOD
                </th>
                <th className="border-r border-[#E6CCA0] p-2 min-w-[74px] text-right whitespace-nowrap text-[#9A5B13]">
                  WATER BOTTLE
                </th>
                <th className="border-r border-[#E6CCA0] p-2 min-w-[78px] text-right whitespace-nowrap text-[#9A5B13]">
                  LAUNDRY CHARGES
                </th>
                <th className="border-r border-[#E6CCA0] p-2 min-w-[72px] text-right whitespace-nowrap text-[#9A5B13]">
                  ANY OTHERS
                </th>
                <th className="border-r border-emerald-200 p-2 min-w-[68px] text-right whitespace-nowrap bg-[#F0FDF4] text-emerald-800">
                  CASH
                </th>
                <th className="border-r border-emerald-200 p-2 min-w-[68px] text-right whitespace-nowrap bg-[#F0F9FF] text-sky-800">
                  UPI
                </th>
                <th className="border-r border-emerald-200 p-2 min-w-[68px] text-right whitespace-nowrap bg-[#EEF2FF] text-indigo-800">
                  ICICI
                </th>
              </tr>

              {/* Header Row 3: Column Index Numbers (1 to 20) */}
              <tr className="bg-[#FAF8F3] text-[color:var(--ds-accent-dark,#8B691E)] text-center font-extrabold text-[10px] border-b border-[#EAE1CC] print:bg-gray-100">
                {[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20].map((num) => (
                  <th key={num} className="border-r border-[#EAE1CC] py-1.5 px-1 text-center font-bold">
                    {num}
                  </th>
                ))}
                {onEditCheckout && <th className="py-1.5 px-1 bg-slate-50/70 print:hidden" />}
              </tr>

              {/* Header Row 4: Exact Formula Reference Row matching Excel Row 12 */}
              <tr className="bg-white text-rose-700 text-center font-extrabold text-[10px] border-b-2 border-[#D8C18B] print:bg-gray-50">
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5 text-rose-600 font-black" title="To be carried forward from last date">***</th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5 whitespace-nowrap bg-[#FDF9EE] text-[#7A5915]">(6+7+8)</th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5 whitespace-nowrap bg-[#FFF9F0] text-[#9A5B13]">(10+11+12+13)</th>
                <th className="border-r border-[#EAE1CC] py-1.5 whitespace-nowrap bg-[#FDF6E3] text-[#6E4D0E]">(9+14)</th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5"></th>
                <th className="border-r border-[#EAE1CC] py-1.5 whitespace-nowrap bg-[#F0FDF4] text-emerald-800">(16+17+18)</th>
                <th className="border-r border-[#EAE1CC] py-1.5 whitespace-nowrap bg-[#FFF5F5] text-rose-700">(15-19)</th>
                {onEditCheckout && <th className="py-1.5 bg-slate-50/40 print:hidden" />}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F0E8D6] bg-white">
              {reportRows.length === 0 ? (
                <tr>
                  <td colSpan={onEditCheckout ? 21 : 20} className="p-10 text-center bg-[#FFFDF9]">
                    <div className="max-w-md mx-auto space-y-2.5 py-4">
                      <div className="w-12 h-12 rounded-2xl bg-[#FDF6E3] border border-[#E6D3A7] text-[#B5822D] flex items-center justify-center mx-auto">
                        <FileSpreadsheet className="w-6 h-6" />
                      </div>
                      <div className="font-serif font-bold text-sm sm:text-base text-[#1F2937]">
                        No Guest Settlements Recorded for {formattedDisplayDate}
                      </div>
                      <p className="text-xs text-slate-500 font-sans leading-relaxed">
                        There are no active stay collections or checkout transactions registered on this date.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedDate(localTodayStr())}
                        className="mt-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:from-[#C49837] hover:to-[#A87D24] shadow-xs transition-all"
                      >
                        <Calendar className="w-3.5 h-3.5" /> Jump to Today's Records
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                reportRows.map((r) => (
                  <tr key={r.no} className="even:bg-[#FDFBF7] hover:bg-[#FDF6E3]/65 text-center font-medium transition-colors border-b border-[#EFE8D8]">
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] font-bold text-slate-600">
                      {r.no}
                    </td>
                    <td className="py-2.5 px-2.5 border-r border-[#EFE8D8] text-left font-bold truncate uppercase text-[#1F2937]">
                      {r.guestName}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-[#FBF6E9] text-[#7A5915] border border-[#E5D2A6]">
                        {r.roomNumber}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] font-bold text-slate-700">
                      {r.nights}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] font-bold whitespace-nowrap">
                      <DaysLeftBadge daysLeft={r.daysLeft} status={r.stayStatus} />
                    </td>
                    <td className={`py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono ${r.openingBalance > 0 ? 'font-bold text-sky-800 bg-sky-50/40' : 'text-slate-400'}`}>
                      {r.openingBalance > 0 ? `₹${r.openingBalance.toLocaleString('en-IN')}` : '0'}
                    </td>
                    <td
                      className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-bold text-[#1F2937]"
                      title={
                        [
                          r.baseRoomTariff > 0 ? `Room: ₹${r.baseRoomTariff.toLocaleString('en-IN')}` : '',
                          r.extraBed > 0 ? `Extra Bed: ₹${r.extraBed.toLocaleString('en-IN')}` : '',
                          r.extraPerson > 0 ? `Extra Person: ₹${r.extraPerson.toLocaleString('en-IN')}` : '',
                          r.earlyCheckIn > 0 ? `Early Check-In: ₹${r.earlyCheckIn.toLocaleString('en-IN')}` : '',
                          r.lateCheckOut > 0 ? `Late Check-Out: ₹${r.lateCheckOut.toLocaleString('en-IN')}` : '',
                          r.discount > 0 ? `Discount: -₹${r.discount.toLocaleString('en-IN')}` : '',
                        ]
                          .filter(Boolean)
                          .join(' + ') || undefined
                      }
                    >
                      {r.roomTariff > 0 ? (
                        <div>
                          <div>₹{r.roomTariff.toLocaleString('en-IN')}</div>
                          {r.nights > 1 && r.roomRatePerNight > 0 && (
                            <div className="text-[9px] font-normal text-slate-400">
                              ₹{r.roomRatePerNight.toLocaleString('en-IN')}/n × {r.nights}d
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 font-normal">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono">
                      {r.gst && r.gst !== '0' && r.gst !== 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/70 font-bold text-[10px]">
                          {typeof r.gst === 'number' ? `₹${r.gst.toLocaleString('en-IN')}` : r.gst}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-bold text-[#263449] bg-[#FDF9EE]/70">
                      ₹{r.totalRoom.toLocaleString('en-IN')}
                    </td>

                    {/* Extra Services: Food, Water, Laundry, Any Others */}
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-amber-800 font-semibold">
                      {r.food > 0 ? `₹${r.food.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-slate-700">
                      {r.waterBottle > 0 ? `₹${r.waterBottle.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-slate-700">
                      {r.laundry > 0 ? `₹${r.laundry.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-slate-700">
                      {r.anyOthers > 0 ? `₹${r.anyOthers.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-extrabold text-[#9A5B13] bg-[#FFF9F0]/80">
                      ₹{r.totalExtra.toLocaleString('en-IN')}
                    </td>

                    {/* Total (Room + Extra) */}
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-black text-[#1F2937] bg-[#FDF6E3]/80">
                      ₹{r.grandTotal.toLocaleString('en-IN')}
                    </td>

                    {/* Payments: Cash, UPI, ICICI */}
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-emerald-700 font-bold">
                      {r.cash > 0 ? `₹${r.cash.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-sky-700 font-bold">
                      {r.upi > 0 ? `₹${r.upi.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono text-indigo-700 font-bold">
                      {r.icici > 0 ? `₹${r.icici.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-extrabold text-emerald-800 bg-[#F0FDF4]/80">
                      ₹{r.totalPayment.toLocaleString('en-IN')}
                    </td>

                    {/* Balance Due */}
                    <td className="py-2.5 px-2 border-r border-[#EFE8D8] text-right font-mono font-bold">
                      {r.balanceDue > 0 ? (
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/80 font-extrabold">
                          ₹{r.balanceDue.toLocaleString('en-IN')}
                        </span>
                      ) : r.totalPayment - r.grandTotal >= 1 ? (
                        <span
                          className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-extrabold"
                          title="Guest paid more than the bill: refund or adjust this amount"
                        >
                          EXTRA PAID ₹{(Math.round((r.totalPayment - r.grandTotal) * 100) / 100).toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                          PAID (₹0)
                        </span>
                      )}
                    </td>

                    {onEditCheckout && (
                      <td className="py-2.5 px-2 text-center print:hidden">
                        {(r as any).checkinTarget ? (
                          <button
                            type="button"
                            onClick={() => onEditCheckout((r as any).checkinTarget)}
                            title="Edit Check-Out Settlement & Payment Modes"
                            className="px-2.5 py-1 rounded-lg bg-[#FDF6E3] hover:bg-[#F5E7C1] border border-[#DFC07A] text-[#7A5915] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-2xs transition-colors"
                          >
                            <Edit3 className="w-3 h-3 text-[#B5822D]" /> Edit
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>

            {/* Table Totals Row (100% Light Pastel Luxury — ZERO Dark/Black Cells!) */}
            <tfoot>
              <tr className="bg-[#FBF6E9] text-[#1F2937] text-center font-extrabold border-t-2 border-[color:var(--ds-accent,#C49A3A)] print:bg-gray-200 print:text-black">
                <td colSpan={5} className="p-3 text-right uppercase tracking-wider text-xs border-r border-[#E2D3B0] text-[#6E4D0E] font-black">
                  GRAND TOTAL:
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E2D3B0] text-sky-800 font-bold">
                  {totals.openingBalance > 0 ? `₹${totals.openingBalance.toLocaleString('en-IN')}` : '₹0'}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E2D3B0] font-extrabold text-[#1F2937]">
                  ₹{totals.roomTariff.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E2D3B0] text-emerald-800 font-bold">
                  {totals.gst > 0 ? `₹${totals.gst.toLocaleString('en-IN')}` : '₹0'}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E2D3B0] font-black text-[#6E4D0E] bg-[#F5E9CA]">
                  ₹{totals.totalRoom.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E6CCA0] text-amber-800 font-bold bg-[#FFFBF2]">
                  ₹{totals.food.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E6CCA0] text-slate-800 bg-[#FFFBF2]">
                  ₹{totals.waterBottle.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E6CCA0] text-slate-800 bg-[#FFFBF2]">
                  ₹{totals.laundry.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#E6CCA0] text-slate-800 bg-[#FFFBF2]">
                  ₹{totals.anyOthers.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs border-r border-[#DFC07A] font-black text-[#8A4D0D] bg-[#FDEBD0]">
                  ₹{totals.totalExtra.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-[13px] border-r border-[#DFC07A] font-black text-[#5C3F08] bg-[#F4E3B8]">
                  ₹{totals.grandTotal.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs text-emerald-800 font-extrabold border-r border-emerald-200 bg-[#F0FDF4]">
                  ₹{totals.cash.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs text-sky-800 font-extrabold border-r border-emerald-200 bg-[#F0F9FF]">
                  ₹{totals.upi.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-xs text-indigo-800 font-extrabold border-r border-emerald-200 bg-[#EEF2FF]">
                  ₹{totals.icici.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-[13px] text-emerald-900 border-r border-emerald-300 font-black bg-[#D1FAE5]">
                  ₹{totals.totalPayment.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-right font-mono text-[13px] text-rose-800 border-r border-rose-200 font-black bg-[#FFE4E6]">
                  ₹{totals.balanceDue.toLocaleString('en-IN')}
                  {(() => {
                    const extra = reportRows.reduce((sum: number, row: any) => sum + Math.max(0, row.totalPayment - row.grandTotal), 0);
                    return extra >= 1 ? (
                      <div className="text-[10px] text-amber-800 font-extrabold">
                        Extra paid ₹{(Math.round(extra * 100) / 100).toLocaleString('en-IN')}
                      </div>
                    ) : null;
                  })()}
                </td>
                {onEditCheckout && (
                  <td className="p-3 bg-[#FBF6E9] text-slate-400 print:hidden">—</td>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
    </>
  );
}
