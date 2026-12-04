import React from 'react';
import { Search, Plus } from 'lucide-react';
import { useHotelOwnerView } from '../context';

export const PropertySection: React.FC = () => {
  const {
    activeSubTab,
    hotel,
    bookings,
    expenses,
    ownerPayments,
    bookingSearch,
    setBookingSearch,
    bookingStatusFilter,
    setBookingStatusFilter,
    propName,
    setPropName,
    propOwner,
    setPropOwner,
    propPhone,
    setPropPhone,
    propEmail,
    setPropEmail,
    propGst,
    setPropGst,
    propPan,
    setPropPan,
    propWebsite,
    setPropWebsite,
    propAddress,
    setPropAddress,
    propCheckIn,
    setPropCheckIn,
    propCheckOut,
    setPropCheckOut,
    setShowDrawingModal,
    financeSummary,
    totalExpenses,
    pendingApprovalExpenses,
    unpaidVendorExpenses,
    handleSavePropertyDetails,
    handleExpenseDecision,
  } = useHotelOwnerView();
  return (
    <>
{activeSubTab === 'property' && (
        <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-6">
          <div className="border-b border-luxury-brown-100 pb-4">
            <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
              Property Identity & Statutory Registration
            </h3>
            <p className="text-xs text-luxury-brown-500">
              Manage official hotel details, GST/PAN registration numbers, and standard check-in/out timings.
            </p>
          </div>

          <form onSubmit={handleSavePropertyDetails} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Property Name *</label>
                <input
                  type="text"
                  required
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Proprietor / Owner Name *</label>
                <input
                  type="text"
                  required
                  value={propOwner}
                  onChange={(e) => setPropOwner(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Official Phone *</label>
                <input
                  type="text"
                  required
                  value={propPhone}
                  onChange={(e) => setPropPhone(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Official Email *</label>
                <input
                  type="email"
                  required
                  value={propEmail}
                  onChange={(e) => setPropEmail(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">GSTIN Number</label>
                <input
                  type="text"
                  value={propGst}
                  onChange={(e) => setPropGst(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">PAN Number</label>
                <input
                  type="text"
                  value={propPan}
                  onChange={(e) => setPropPan(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Website URL</label>
                <input
                  type="text"
                  value={propWebsite}
                  onChange={(e) => setPropWebsite(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Check-In Time</label>
                <input
                  type="text"
                  value={propCheckIn}
                  onChange={(e) => setPropCheckIn(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Check-Out Time</label>
                <input
                  type="text"
                  value={propCheckOut}
                  onChange={(e) => setPropCheckOut(e.target.value)}
                  className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5 font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-mono font-bold uppercase text-luxury-brown-700">Registered Property Address</label>
              <input
                type="text"
                value={propAddress}
                onChange={(e) => setPropAddress(e.target.value)}
                className="w-full text-xs border border-luxury-brown-200 rounded-xl px-3.5 py-2.5"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-6 py-2.5 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-white font-serif font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                Save Property Profile
              </button>
            </div>
          </form>
        </div>
      )}
{/* 3. BOOKING OVERVIEW */}
{activeSubTab === 'bookings' && (
        <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-luxury-brown-100 pb-4">
            <div>
              <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                Property Bookings & Stay Registry ({bookings.length})
              </h3>
              <p className="text-xs text-luxury-brown-500">
                Complete audit overview of direct walk-ins and OTA reservations for {hotel?.name}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-luxury-brown-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search guest or room..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="pl-8 pr-3 py-2 text-xs border border-luxury-brown-200 rounded-xl"
                />
              </div>
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                className="text-xs border border-luxury-brown-200 rounded-xl px-3 py-2 bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Checked In">Checked In</option>
                <option value="Pending">Pending</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-luxury-brown-100 text-[11px] font-mono uppercase text-luxury-brown-500 bg-luxury-beige-50/60">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Guest Name</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Check-In / Out</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Advance / Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-100">
                {bookings
                  .filter((b) => {
                    const matchesStatus = bookingStatusFilter === 'All' || b.status === bookingStatusFilter;
                    const q = bookingSearch.toLowerCase();
                    const matchesSearch =
                      !q ||
                      b.guestName.toLowerCase().includes(q) ||
                      b.roomNumber.toLowerCase().includes(q) ||
                      b.id.toLowerCase().includes(q);
                    return matchesStatus && matchesSearch;
                  })
                  .map((b) => (
                    <tr key={b.id} className="hover:bg-luxury-beige-50/40">
                      <td className="py-3 px-4 font-mono font-bold text-luxury-brown-900">{b.id}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-luxury-brown-950">{b.guestName}</p>
                        <p className="text-[10px] font-mono text-luxury-brown-500">{b.mobile}</p>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        Room {b.roomNumber} ({b.roomType})
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        {b.checkInDate} → {b.checkOutDate}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-luxury-beige-100 text-luxury-brown-800 font-mono text-[10px]">
                          {b.bookingSource}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        ₹{(b.bookingAmount || b.advanceAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            b.status === 'Confirmed' || b.status === 'Checked In'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : b.status === 'Cancelled'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                {bookings.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-luxury-brown-400">
                      No bookings recorded for this property yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* 4. FINANCIALS: REVENUE, EXPENSES, PENDING PAYMENTS & OWNER DRAWINGS */}
{activeSubTab === 'financials' && (
        <div className="space-y-6">
          {/* Single Source of Truth Financial KPI Row (Shared with Finance Hub) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 space-y-1 shadow-2xs">
              <span className="text-[10px] font-mono uppercase text-luxury-brown-500 font-bold block">
                Recognized Operating Revenue
              </span>
              <span className="text-2xl font-serif font-bold text-luxury-brown-950 block">
                ₹{financeSummary.revenue.totalRecognizedRevenue.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-emerald-700 block">
                AR Due: ₹{financeSummary.receivables.totalOutstanding.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 space-y-1 shadow-2xs">
              <span className="text-[10px] font-mono uppercase text-luxury-brown-500 font-bold block">
                Operating Expenses & COGS
              </span>
              <span className="text-2xl font-serif font-bold text-rose-700 block">
                ₹{financeSummary.expenses.totalOperatingExpensesAccrued.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-rose-600 block">
                AP Unpaid: ₹{financeSummary.payables.totalOutstanding.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 space-y-1 shadow-2xs">
              <span className="text-[10px] font-mono uppercase text-luxury-brown-500 font-bold block">
                Net Operating Profit & Cash
              </span>
              <span
                className={`text-2xl font-serif font-bold block ${
                  financeSummary.profitability.netOperatingIncomeAccrual >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                ₹{financeSummary.profitability.netOperatingIncomeAccrual.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-luxury-brown-600 block">
                Cash & Bank: ₹{financeSummary.cashAndBank.totalLiquidFunds.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-luxury-brown-950 text-white border border-luxury-gold-500/30 rounded-2xl p-5 space-y-1 shadow-2xs">
              <span className="text-[10px] font-mono uppercase text-luxury-gold-400 font-bold block">
                Owner Capital & Drawings (Equity)
              </span>
              <span className="text-xl font-serif font-bold text-white block">
                Net: ₹{financeSummary.ownerEquity.netOwnerCapitalMovement.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] font-mono text-luxury-brown-300 block">
                In: ₹{financeSummary.ownerEquity.capitalContributionsTotal.toLocaleString('en-IN')} • Out: ₹
                {financeSummary.ownerEquity.ownerDrawingsTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Expense Approval Queue & Full Expense List */}
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                  Property Expense Ledger & Owner Approval Desk
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Approved Operating Expenses: ₹{totalExpenses.toLocaleString('en-IN')} • Pending Approval:{' '}
                  {pendingApprovalExpenses.length} • Unpaid Vendor Bills: {unpaidVendorExpenses.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDrawingModal(true)}
                className="px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-400 font-serif font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Record Owner Capital / Drawing
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-luxury-brown-100 text-[11px] font-mono uppercase text-luxury-brown-500 bg-luxury-beige-50/60">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Category & Description</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Payment Status</th>
                    <th className="py-3 px-4">Owner Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100">
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-luxury-beige-50/40">
                      <td className="py-3 px-4 font-mono text-[11px]">{exp.date}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-luxury-brown-950">{exp.category}</p>
                        <p className="text-[11px] text-luxury-brown-600">{exp.description}</p>
                      </td>
                      <td className="py-3 px-4 text-luxury-brown-700">{exp.vendorName || 'Direct'}</td>
                      <td className="py-3 px-4 font-mono font-bold text-luxury-brown-950">
                        ₹{Number(exp.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            exp.paymentStatus === 'Paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {exp.paymentStatus || 'Unpaid'} ({exp.paymentMethod || 'Bank Transfer'})
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {(exp.approvalStatus || exp.status) === 'Pending' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleExpenseDecision(exp.id, 'Approved')}
                              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExpenseDecision(exp.id, 'Rejected')}
                              className="px-2.5 py-1 bg-rose-700 hover:bg-rose-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              (exp.approvalStatus || exp.status) === 'Rejected'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {exp.approvalStatus || exp.status || 'Approved'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Owner / Director Capital & Drawings History */}
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4">
            <h4 className="text-sm font-serif font-bold text-luxury-brown-950">
              Owner / Director Capital & Drawings Ledger ({ownerPayments.length})
            </h4>
            {ownerPayments.length === 0 ? (
              <p className="text-xs text-luxury-brown-500">
                No owner drawings or capital injections recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-luxury-brown-100 text-[11px] font-mono uppercase text-luxury-brown-500 bg-luxury-beige-50/60">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Director / Owner</th>
                      <th className="py-2.5 px-4">Transaction Type</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {ownerPayments.map((op) => (
                      <tr key={op.id}>
                        <td className="py-2.5 px-4 font-mono">{op.date}</td>
                        <td className="py-2.5 px-4 font-bold">{op.directorName}</td>
                        <td className="py-2.5 px-4">{op.type}</td>
                        <td className="py-2.5 px-4 font-mono">{op.paymentMethod}</td>
                        <td className="py-2.5 px-4 font-mono font-bold">₹{Number(op.amount || 0).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-luxury-brown-600">{op.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
{/* 5. FINANCIAL & OCCUPANCY REPORTS */}
    </>
  );
};
