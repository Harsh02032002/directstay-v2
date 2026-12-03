import React from 'react';
import { FoodAdvanceBooking } from '@directstay/shared/types/pms';
import { Plus, Edit, Trash2, Printer, Search, UtensilsCrossed } from 'lucide-react';

interface BookingsTableProps {
  kpis: { count: number; totalPax: number; totalVal: number; advCollected: number; pendingBal: number };
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (st: string) => void;
  filteredList: FoodAdvanceBooking[];
  openAddModal: () => void;
  openSettleModal: (item: FoodAdvanceBooking) => void;
  onCreatePosOrderFromAdvance?: (adv: FoodAdvanceBooking) => void;
  handlePrintReceipt: (item: FoodAdvanceBooking) => void;
  openEditModal: (item: FoodAdvanceBooking) => void;
  handleDelete: (item: FoodAdvanceBooking) => void;
}

export function BookingsTable({
  kpis,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  filteredList,
  openAddModal,
  openSettleModal,
  onCreatePosOrderFromAdvance,
  handlePrintReceipt,
  openEditModal,
  handleDelete,
}: BookingsTableProps) {
  return (
    <>
      {/* Top Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-amber-600 font-bold">
            POS Banquet, Group Meal &amp; Hybrid Payment Advance Reservations
          </span>
          <h3 className="text-xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-amber-600" />
            Advance Food Booking Register (Hybrid Split Payments)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Accept Cash + UPI + Card + Bank split payments in a single advance booking, track partial balance dues, apply F&amp;B GST, and print clean itemized receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> + New Advance Food Booking
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">Active Bookings</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">{kpis.count}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">Total Pax</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">{kpis.totalPax}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">Booking Value</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">₹{kpis.totalVal.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-mono uppercase text-emerald-700 font-bold">Total Paid</div>
          <div className="text-xl font-extrabold text-emerald-900 mt-0.5">₹{kpis.advCollected.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-mono uppercase text-rose-700 font-bold">Balance Due</div>
          <div className="text-xl font-extrabold text-rose-900 mt-0.5">₹{kpis.pendingBal.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search booking #, guest, company, mobile..."
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(['ALL', 'Confirmed', 'Advance', 'In Process', 'Completed', 'Cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-mono uppercase text-slate-500">
                <th className="py-3 px-4">Booking # &amp; Guest</th>
                <th className="py-3 px-4">Event / Table</th>
                <th className="py-3 px-4">Pax &amp; Menu</th>
                <th className="py-3 px-4">Total (incl. GST)</th>
                <th className="py-3 px-4">Hybrid Payments</th>
                <th className="py-3 px-4">Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No advance food bookings found. Click <strong>+ New Advance Food Booking</strong> to create one.
                  </td>
                </tr>
              ) : (
                filteredList.map((b) => {
                  const splits = Array.isArray(b.payments) ? b.payments : [];
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-amber-700">{b.bookingNumber}</div>
                        <div className="font-bold text-slate-900">{b.guestOrGroupName}</div>
                        {b.mobile && <div className="text-[10.5px] font-mono text-slate-500">{b.mobile}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">
                          {b.eventDate} {b.eventTime ? `• ${b.eventTime}` : ''}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          Table: <strong>{b.tableNumber || 'Banquet'}</strong> • {(b.meals || []).join(', ')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {b.pax} Pax {Number(b.focPax) > 0 ? `(${b.focPax} FOC)` : ''}
                        </div>
                        <div className="text-[10.5px] text-slate-500">{b.menuCuisine}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div className="font-extrabold text-slate-900">
                          ₹{Number(b.totalAmount || 0).toLocaleString('en-IN')}
                        </div>
                        {Number(b.gstAmount || 0) > 0 && (
                          <div className="text-[10px] text-slate-500">
                            incl. ₹{Number(b.gstAmount).toLocaleString('en-IN')} GST ({b.gstRate}%)
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-emerald-700">
                          ₹{Number(b.advanceAmount || 0).toLocaleString('en-IN')}
                        </div>
                        {splits.length > 0 ? (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {splits.map((sp) => (
                              <span
                                key={sp.id}
                                className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9.5px] font-mono font-bold"
                              >
                                {sp.method}: ₹{Number(sp.amount).toLocaleString('en-IN')}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400">{b.paymentMethod}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span
                          className={`font-extrabold ${
                            Number(b.balanceAmount || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          ₹{Number(b.balanceAmount || 0).toLocaleString('en-IN')}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {b.paymentStatus || (Number(b.balanceAmount || 0) <= 0 ? 'Paid' : Number(b.advanceAmount || 0) > 0 ? 'Partially Paid' : 'Unpaid')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-bold text-[10px]">
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {Number(b.balanceAmount || 0) > 0.01 && b.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => openSettleModal(b)}
                              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] cursor-pointer"
                            >
                              Settle
                            </button>
                          )}
                          {onCreatePosOrderFromAdvance && !b.convertedPosOrderId && b.status !== 'Cancelled' && b.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => onCreatePosOrderFromAdvance(b)}
                              className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[10.5px] cursor-pointer"
                            >
                              Seat / KOT
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(b)}
                            title="Print Advance Receipt"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(b)}
                            title="Edit Booking"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(b)}
                            title="Delete Booking"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
