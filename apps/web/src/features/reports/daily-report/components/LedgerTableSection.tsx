import React from 'react';
import { AlertCircle, ArrowUpDown, ChevronLeft, ChevronRight as ChevronRightIcon } from 'lucide-react';
import { useDailyReport } from '../context';


export function LedgerTableSection() {
  const { sortField, currentPage, setCurrentPage, itemsPerPage, setItemsPerPage, filteredRecords, paginatedRecords, totalPages, handleSort } = useDailyReport();
  return (
    <>
      {/* ----------------- DATA TABLE SECTION ----------------- */}
      <div className="bg-white border rounded-2xl shadow-sm overflow-hidden no-print">
        
        {/* Table Title and Actions */}
        <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <h3 className="font-serif font-bold text-luxury-brown-950 text-sm">
              Operational Ledger List
            </h3>
            <p className="text-[10px] text-gray-500">
              Showing <strong className="text-luxury-brown-900">{filteredRecords.length}</strong> entries matching your query
            </p>
          </div>
          
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span>Show</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border rounded-md px-1 py-0.5 bg-white font-mono text-[11px]"
            >
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
            <span>rows per page</span>
          </div>
        </div>

        {/* Responsive Table Wrapper */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-luxury-beige-50/40 text-luxury-brown-900 font-bold border-b border-luxury-beige-100 select-none">
              <tr>
                {[
                  { field: 'id', label: 'Booking ID' },
                  { field: 'guestName', label: 'Guest Name' },
                  { field: 'ownerName', label: 'Owner Name' },
                  { field: 'roomNumber', label: 'Room' },
                  { field: 'bookingAmount', label: 'Booking Amt' },
                  { field: 'extraCharges', label: 'Extra Chg' },
                  { field: 'foodCharges', label: 'Food Chg' },
                  { field: 'waterCharges', label: 'Water Chg' },
                  { field: 'totalBill', label: 'Total Bill' },
                  { field: 'paymentMethod', label: 'Payment' },
                  { field: 'bookingType', label: 'Type' },
                  { field: 'otaName', label: 'OTA Name' },
                  { field: 'paidAmount', label: 'Paid' },
                  { field: 'pendingAmount', label: 'Pending' },
                  { field: 'checkInDate', label: 'Check-In' },
                  { field: 'checkOutDate', label: 'Check-Out' }
                ].map(col => (
                  <th 
                    key={col.field}
                    onClick={() => handleSort(col.field)}
                    className="p-4 cursor-pointer hover:bg-luxury-beige-50/60 transition-colors whitespace-nowrap"
                  >
                    <div className="flex items-center gap-1">
                      <span>{col.label}</span>
                      <ArrowUpDown className={`w-3.5 h-3.5 text-luxury-brown-400 ${sortField === col.field ? 'text-luxury-gold-600 font-bold' : ''}`} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-luxury-brown-900">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={16} className="p-8 text-center text-gray-400 italic">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-8 h-8 text-luxury-brown-300" />
                      <span>No records found matching your selected date and query parameters.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((r, _idx) => (
                  <tr key={r.id} className="hover:bg-luxury-beige-50/10 transition-colors">
                    <td className="p-4 font-mono font-bold text-luxury-brown-950 whitespace-nowrap select-all">
                      {r.id}
                    </td>
                    <td className="p-4 font-semibold whitespace-nowrap">
                      {r.guestName}
                    </td>
                    <td className="p-4 text-luxury-brown-500 whitespace-nowrap">
                      {r.ownerName}
                    </td>
                    <td className="p-4 font-mono font-bold whitespace-nowrap">
                      Room {r.roomNumber}
                    </td>
                    <td className="p-4 font-mono text-right font-semibold">
                      ₹{Number(r.bookingAmount || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-right text-purple-700 font-semibold">
                      ₹{Number(r.extraCharges || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-right text-orange-700 font-semibold">
                      ₹{Number(r.foodCharges || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-right text-sky-700 font-semibold">
                      ₹{Number(r.waterCharges || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-right font-bold text-luxury-brown-950">
                      ₹{Number(r.totalBill || 0).toLocaleString()}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      {(() => {
                        switch (r.paymentMethod) {
                          case 'Cash':
                            return <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-100">💵 Cash</span>;
                          case 'UPI':
                            return <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-blue-800 bg-blue-50 border border-blue-100">📱 UPI</span>;
                          case 'Card':
                            return <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-100">💳 Card</span>;
                          case 'Bank':
                          default:
                            return <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-purple-800 bg-purple-50 border border-purple-100">🏦 Bank</span>;
                        }
                      })()}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      {(() => {
                        switch (r.bookingType) {
                          case 'OTA':
                            return <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-blue-700 bg-blue-50">OTA</span>;
                          case 'Advance':
                            return <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-purple-700 bg-purple-50">Advance</span>;
                          case 'Walk-in':
                          default:
                            return <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-emerald-700 bg-emerald-50">Walk-in</span>;
                        }
                      })()}
                    </td>
                    <td className="p-4 whitespace-nowrap italic text-gray-500 font-medium">
                      {r.otaName || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="p-4 font-mono text-right font-bold text-emerald-700">
                      ₹{Number(r.paidAmount || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-right font-bold text-[#9E2A2B]">
                      ₹{Number(r.pendingAmount || 0).toLocaleString()}
                    </td>
                    <td className="p-4 font-mono text-gray-500 whitespace-nowrap">
                      {r.checkInDate}
                    </td>
                    <td className="p-4 font-mono text-gray-500 whitespace-nowrap">
                      {r.checkOutDate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(currentPage - 1)}
                className="p-1.5 border rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-8 h-8 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    currentPage === i + 1
                      ? 'bg-luxury-brown-950 border-luxury-brown-950 text-white shadow-xs'
                      : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
                className="p-1.5 border rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </>
  );
}
