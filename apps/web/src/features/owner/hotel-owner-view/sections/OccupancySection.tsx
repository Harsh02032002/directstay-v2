import React from 'react';
import { Search } from 'lucide-react';
import { useHotelOwnerView } from '../context';

export const OccupancySection: React.FC = () => {
  const {
    activeSubTab,
    hotel,
    rooms,
    invoices,
    posOrders,
    staff,
    staffSearch,
    setStaffSearch,
    invoiceRevenue,
    posRevenue,
    totalExpenses,
    netProfit,
    profitMargin,
    unpaidVendorExpenses,
    occupiedRooms,
    reservedRooms,
    availableRooms,
    occupancyRate,
    avgRoomRate,
    revPar,
  } = useHotelOwnerView();
  return (
    <>
{activeSubTab === 'occupancy' && (
        <div className="space-y-6">
          {/* Executive Financial & P&L Summary */}
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-5 shadow-2xs">
            <div className="border-b border-luxury-brown-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                  Executive Financial & Profit/Loss Statement
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Consolidated income, expenditure, receivables, and operating margins for {hotel?.name || 'Property'}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white text-xs font-sans font-bold cursor-pointer self-start sm:self-auto no-print"
              >
                Print / Export Report
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-1">
                <span className="text-[10px] font-mono uppercase text-emerald-800 font-bold block">Room Invoice Revenue</span>
                <span className="text-xl font-serif font-bold text-emerald-950 block">₹{invoiceRevenue.toLocaleString('en-IN')}</span>
                <span className="text-[11px] font-mono text-emerald-700 block">{invoices.length} GST Invoices Issued</span>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-1">
                <span className="text-[10px] font-mono uppercase text-emerald-800 font-bold block">Dining & POS Revenue</span>
                <span className="text-xl font-serif font-bold text-emerald-950 block">₹{posRevenue.toLocaleString('en-IN')}</span>
                <span className="text-[11px] font-mono text-emerald-700 block">{posOrders.length} POS Orders Recorded</span>
              </div>
              <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-1">
                <span className="text-[10px] font-mono uppercase text-rose-800 font-bold block">Total Operating Expenses</span>
                <span className="text-xl font-serif font-bold text-rose-950 block">₹{totalExpenses.toLocaleString('en-IN')}</span>
                <span className="text-[11px] font-mono text-rose-700 block">{unpaidVendorExpenses.length} Unpaid Vendor Bills</span>
              </div>
              <div className="p-4 rounded-xl bg-luxury-beige-50 border border-luxury-gold-500/30 space-y-1">
                <span className="text-[10px] font-mono uppercase text-luxury-brown-700 font-bold block">Net Operating Profit</span>
                <span className={`text-xl font-serif font-bold block ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  ₹{netProfit.toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] font-mono text-luxury-brown-600 block">
                  Net Margin: {profitMargin}% • RevPAR: ₹{revPar.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Room Inventory & Live Occupancy Matrix */}
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-6 shadow-2xs">
            <div className="border-b border-luxury-brown-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                  Room Inventory & Live Occupancy Matrix
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Occupancy: {occupancyRate}% • Available: {availableRooms} • Occupied: {occupiedRooms} • Reserved: {reservedRooms}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-luxury-beige-100 text-luxury-brown-800 text-xs font-mono font-bold">
                ADR: ₹{avgRoomRate.toLocaleString('en-IN')} / night
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="p-4 rounded-2xl border border-luxury-brown-100 bg-luxury-beige-50/40 space-y-2 flex flex-col justify-between hover:border-luxury-gold-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-serif font-bold text-luxury-brown-950">Room {room.number}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        room.status === 'Available'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : room.status === 'Occupied'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {room.status}
                    </span>
                  </div>
                  <div className="text-xs text-luxury-brown-600 space-y-0.5">
                    <p className="font-semibold text-luxury-brown-900">{room.category}</p>
                    <p className="font-mono">Tariff: ₹{Number(room.rate || 0).toLocaleString('en-IN')} / night</p>
                    <p className="text-[11px] font-mono text-luxury-brown-500">
                      Housekeeping: {room.cleaningStatus || 'Clean'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
{/* 6. STAFF OVERVIEW */}
{activeSubTab === 'staff' && (
        <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-luxury-brown-100 pb-4">
            <div>
              <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                Property Workforce & Department Roster ({staff.length})
              </h3>
              <p className="text-xs text-luxury-brown-500">
                Executive directory of hotel staff across Front Desk, Housekeeping, Accounts, and Administration.
              </p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-luxury-brown-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff member..."
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                className="pl-8 pr-3 py-2 text-xs border border-luxury-brown-200 rounded-xl"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-luxury-brown-100 text-[11px] font-mono uppercase text-luxury-brown-500 bg-luxury-beige-50/60">
                  <th className="py-3 px-4">Staff Name</th>
                  <th className="py-3 px-4">Department / Role</th>
                  <th className="py-3 px-4">Contact Mobile</th>
                  <th className="py-3 px-4">Login ID & Password</th>
                  <th className="py-3 px-4">Assigned Modules</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Share ID/Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-100">
                {staff
                  .filter(
                    (s) =>
                      !staffSearch ||
                      s.name.toLowerCase().includes(staffSearch.toLowerCase()) ||
                      s.department.toLowerCase().includes(staffSearch.toLowerCase())
                  )
                  .map((s) => (
                    <tr key={s.id} className="hover:bg-luxury-beige-50/40">
                      <td className="py-3 px-4">
                        <span className="font-bold text-luxury-brown-950 block">{s.name}</span>
                        <span className="text-[10px] text-luxury-brown-500">{s.designation}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-luxury-brown-800">{s.department}</span>
                        <span className="block text-[10px] font-mono text-luxury-gold-700 font-bold">🔑 {s.role || 'Staff'}</span>
                      </td>
                      <td className="py-3 px-4 font-mono">{s.mobile}</td>
                      <td className="py-3 px-4 font-mono">
                        <div className="text-[11px]">
                          <span className="text-luxury-brown-500">ID: </span>
                          <strong className="text-luxury-brown-950">{s.username}</strong>
                        </div>
                        <div className="text-[11px]">
                          <span className="text-luxury-brown-500">Pass: </span>
                          <strong className="text-emerald-700">{s.plainPassword || 'password123'}</strong>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {(s.allowedModules && s.allowedModules.length > 0 ? s.allowedModules : ['dashboard', 'frontDesk']).map(m => (
                            <span key={m} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-mono font-bold">
                              {m}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            s.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const digits = String(s.mobile || '').replace(/\D/g, '');
                            if (digits.length < 10) return;
                            const phone = digits.length === 10 ? `91${digits}` : digits;
                            const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';
                            const mods = (s.allowedModules && s.allowedModules.length > 0 ? s.allowedModules : ['dashboard', 'frontDesk']).join(', ');
                            const msg = [
                              `🏨 *${hotel?.name || 'Hotel'} — Staff PMS Login Credentials*`,
                              ``,
                              `Namaste *${s.name}* (${s.designation}),`,
                              `🌐 *Login Link:* ${loginUrl}`,
                              `👤 *Login ID:* ${s.username}`,
                              `🔑 *Password:* ${s.plainPassword || 'password123'}`,
                              `📂 *Assigned Modules:* ${mods}`
                            ].join('\n');
                            window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[10px] font-bold cursor-pointer"
                        >
                          📲 WhatsApp ID/Pass
                        </button>
                      </td>
                    </tr>
                  ))}
                {staff.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-luxury-brown-400">
                      No staff members registered yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* 7. SUBSCRIPTION & BILLING */}
    </>
  );
};
