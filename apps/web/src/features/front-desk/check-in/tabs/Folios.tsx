import React from 'react';
import { Printer, Receipt, Users, Sparkles, Sliders, Calendar, ShieldCheck, Eye, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function Folios({ model }: { model: ScreenModel }) {
  const {
    activeSubTab, checkins, matchesFolioDate, folioFilter, setActiveSubTab, setFolioFilter,
    applyFolioDatePreset, folioDatePreset, folioFromDate, setFolioDatePreset, setFolioFromDate,
    folioToDate, setFolioToDate, calcStayDays, setSelectedCheckInForView, handleEditCheckIn,
    handlePrintOfficialGrc, selectedCheckInForView, loggedInUser, configuredDefaultGst,
  } = model;

  return (
    <>
        {activeSubTab === 'folios' && (() => {
          const dateFiltered = checkins.filter(c => matchesFolioDate(c.checkInDate, c.checkOutDate || c.checkedOutDateTime));
          const activeInHouse = dateFiltered.filter(c => !c.checkedOutDateTime);
          const checkedOutRecords = dateFiltered.filter(c => Boolean(c.checkedOutDateTime));
          const displayedCheckins =
            folioFilter === 'active'
              ? activeInHouse
              : folioFilter === 'checkedout'
              ? checkedOutRecords
              : dateFiltered;

          return (
          <div className="bg-white border border-luxury-brown-100 rounded-b-xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-luxury-brown-100 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#9E2A2B]" /> In-House Active Guest Register &amp; Folios
                </h3>
                <p className="text-xs text-luxury-brown-600">Currently checked-in guests, room allocations, extra bed logs, and live balance status.</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('form')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[color:var(--ds-accent,#C49A3A)] bg-[#F6DE98] hover:bg-[#E8CE84] text-[color:var(--ds-primary,#17120F)] transition-all cursor-pointer"
                >
                  ← Back to Check-In Form
                </button>
                <button
                  type="button"
                  onClick={() => setFolioFilter('active')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    folioFilter === 'active'
                      ? 'bg-luxury-brown-950 text-luxury-gold-300 border-luxury-brown-950'
                      : 'bg-luxury-beige-50 text-luxury-brown-800 border-luxury-brown-200 hover:bg-luxury-beige-100'
                  }`}
                >
                  Active In-House ({activeInHouse.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFolioFilter('checkedout')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    folioFilter === 'checkedout'
                      ? 'bg-luxury-brown-950 text-luxury-gold-300 border-luxury-brown-950'
                      : 'bg-luxury-beige-50 text-luxury-brown-800 border-luxury-brown-200 hover:bg-luxury-beige-100'
                  }`}
                >
                  Checked-Out History ({checkedOutRecords.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFolioFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    folioFilter === 'all'
                      ? 'bg-luxury-brown-950 text-luxury-gold-300 border-luxury-brown-950'
                      : 'bg-luxury-beige-50 text-luxury-brown-800 border-luxury-brown-200 hover:bg-luxury-beige-100'
                  }`}
                >
                  All Folios ({checkins.length})
                </button>
              </div>
            </div>

            {/* Date-Wise Filter Bar (Asia/Kolkata timezone, Default: Today) */}
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1 mr-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  Date Filter:
                </span>
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'all', label: 'All Dates' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyFolioDatePreset(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      folioDatePreset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white hover:bg-amber-100/80 text-slate-700 border border-amber-200/80'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-slate-600">From → To:</span>
                <input
                  type="date"
                  value={folioFromDate}
                  onChange={(e) => {
                    setFolioDatePreset('custom');
                    setFolioFromDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={folioToDate}
                  onChange={(e) => {
                    setFolioDatePreset('custom');
                    setFolioToDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => applyFolioDatePreset('today')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                >
                  Reset to Today
                </button>
              </div>
            </div>

            {displayedCheckins.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500 bg-gray-50 rounded-xl border border-dashed">
                {folioFilter === 'active'
                  ? 'No active checked-in guests at the moment. Use the Check-In Form tab to process walk-ins or reservations.'
                  : 'No guest folios match the selected filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto border border-luxury-brown-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-luxury-brown-950 text-luxury-gold-300 font-mono uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3">Room / Group</th>
                      <th className="p-3">Primary Guest</th>
                      <th className="p-3">Contact / ID</th>
                      <th className="p-3">Dates & Nights</th>
                      <th className="p-3">Features & Badges</th>
                      <th className="p-3 text-right">Tariff & Extra Bed</th>
                      <th className="p-3 text-right">Paid / Balance</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {displayedCheckins.map((c) => {
                      const isGroup = c.isGroupCheckIn || (c.bookedRooms && c.bookedRooms.length > 1);
                      const hasExtraBed = c.hasExtraBed;
                      const extraPersonAmt = Number(c.extraPersonChargeApplied || c.extraPersonChargesApplied || 0);
                      const hasExtraPerson = Boolean(c.hasExtraPerson || extraPersonAmt > 0);
                      const isForeign = c.cFormData || (c.nationality && c.nationality.toLowerCase() !== 'indian');
                      const nights = calcStayDays(c.checkInDate, c.checkOutDate);
                      const structuredPaySum = (c.payments || [])
                        .filter(p => Number(p?.amount) > 0 && !String(p?.notes || '').toLowerCase().includes('marked as due'))
                        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
                      const totalPaid =
                        structuredPaySum > 0
                          ? structuredPaySum
                          : (c.advanceAmount || 0) + (c.cashAmountPaid || 0) + (c.onlineAmountPaid || 0);
                      const extrasSum = (c.extraCharges || [])
                        .filter(e => !String(e.id || '').startsWith('ALLOC-CHK-') && !String(e.id || '').startsWith('AUX-CHK-'))
                        .reduce((sum, e) => sum + e.amount, 0);
                      const liveDue = c.checkedOutDateTime
                        ? (c.pendingAmount || 0)
                        : Math.max(0, ((c as any).finalAmount || c.totalAmount || 0) + extrasSum - totalPaid);

                      return (
                        <tr key={c.id} className="hover:bg-luxury-beige-50/40">
                          <td className="p-3">
                            <span className="font-bold text-sm text-luxury-brown-950 block">Room {c.roomNumber}</span>
                            {c.checkedOutDateTime ? (
                              <span className="inline-block text-[10px] font-mono font-bold text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded mt-0.5">
                                Checked Out
                              </span>
                            ) : (
                              <span className="inline-block text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded mt-0.5">
                                In-House
                              </span>
                            )}
                            {isGroup && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded mt-1">
                                <Users className="w-3 h-3" /> Group: {c.groupName || 'Multi-Room'}
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="font-bold text-luxury-brown-900 block">{c.guestName}</span>
                            <span className="text-[11px] text-gray-500 block">{c.numGuests || 1} Occupants</span>
                          </td>
                          <td className="p-3 font-mono">
                            <span className="block font-bold text-gray-800">{c.mobile}</span>
                            <span className="text-[10px] text-gray-500">{c.idType || 'ID'}: {c.idNumber || c.aadhaarNumber || c.passportNumber}</span>
                          </td>
                          <td className="p-3 font-mono text-[11px]">
                            <div>In: <span className="font-bold">{c.checkInDate}</span></div>
                            <div>Out: <span className="font-bold">{c.checkOutDate}</span> ({nights} Nights)</div>
                          </td>
                          <td className="p-3 space-y-1">
                            {hasExtraPerson && extraPersonAmt > 0 && (
                              <span className="inline-block text-[10px] font-mono font-bold text-purple-900 bg-purple-100 px-2 py-0.5 rounded border border-purple-300">
                                Extra Person ({c.extraPersonCount || 1} × ₹{c.extraPersonRate || 500} × {c.extraPersonNights || nights}N)
                              </span>
                            )}
                            {hasExtraBed && (
                              <span className="inline-block text-[10px] font-mono font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                                Extra Bed ({c.extraBedCount || 1} Bed @ ₹{c.extraBedRate || 500})
                              </span>
                            )}
                            {isForeign && (
                              <span className="inline-block text-[10px] font-mono font-bold text-blue-900 bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
                                🌐 Foreign Guest (Form-C)
                              </span>
                            )}
                            {(c.allocatedServices || []).length > 0 && (
                              <div className="space-y-0.5">
                                {(c.allocatedServices || []).map((srv) => (
                                  <span
                                    key={srv.id}
                                    className={`block text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                                      srv.isChargeable
                                        ? 'text-amber-900 bg-amber-50 border-amber-300'
                                        : 'text-emerald-900 bg-emerald-50 border-emerald-300'
                                    }`}
                                  >
                                    {srv.serviceName}: {srv.isChargeable ? `₹${Number(srv.chargedAmount ?? (srv as any).amount ?? 0).toLocaleString()} (Charged)` : '₹0 (Complimentary)'}
                                  </span>
                                ))}
                              </div>
                            )}
                            {!hasExtraPerson && !hasExtraBed && !isForeign && !isGroup && !(c.allocatedServices && c.allocatedServices.length > 0) && (
                              <span className="text-gray-400 italic text-[11px]">Standard Check-In</span>
                            )}
                          </td>
                          <td className="p-3 text-right font-mono font-bold">
                            ₹{(c.roomRate || 0).toLocaleString()} / Nt
                            {hasExtraPerson && extraPersonAmt > 0 && (
                              <div className="text-[10px] text-purple-800">+ ₹{extraPersonAmt.toLocaleString('en-IN')} Extra Person</div>
                            )}
                            {hasExtraBed && c.extraBedTotal && (
                              <div className="text-[10px] text-amber-800">+ ₹{c.extraBedTotal} Bed Charge</div>
                            )}
                            {extrasSum > 0 && (
                              <div className="text-[10px] text-blue-800">+ ₹{extrasSum.toLocaleString()} Extras</div>
                            )}
                          </td>
                          <td className="p-3 text-right font-mono">
                            <div className="text-emerald-700 font-bold">Paid: ₹{totalPaid.toLocaleString()}</div>
                            <div className={`font-bold ${liveDue > 0 ? 'text-rose-700' : 'text-gray-600'}`}>
                              Due: ₹{liveDue.toLocaleString()}
                            </div>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedCheckInForView(c)}
                                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition shadow-2xs"
                              >
                                <Eye className="w-3.5 h-3.5" /> View
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditCheckIn(c)}
                                className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                              >
                                <Sliders className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePrintOfficialGrc(c)}
                                className="px-2.5 py-1.5 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-luxury-gold-300 font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                title="Print Official Guest Registration Card (GRC)"
                              >
                                <Printer className="w-3.5 h-3.5" /> Print GRC
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* GUEST REGISTRATION & CHECK-IN DETAILS MODAL (VIEW BUTTON) */}
            {selectedCheckInForView && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print">
                <div className="bg-white rounded-2xl max-w-2xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl animate-in fade-in duration-200">
                  {/* Modal Header */}
                  <div className="bg-luxury-brown-950 p-4 text-white flex justify-between items-center border-b border-luxury-gold-500/20">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-luxury-gold-400" />
                      <h2 className="text-sm font-serif font-bold text-luxury-gold-200 uppercase tracking-wider">
                        Guest Registration & Check-In Particulars
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCheckInForView(null)}
                      className="text-luxury-brown-300 hover:text-white transition-colors p-1 rounded-lg cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh] text-xs">
                    {/* Top Summary Banner */}
                    <div className="flex items-center justify-between p-3.5 bg-luxury-beige-50 rounded-xl border border-luxury-brown-200">
                      <div>
                        <h3 className="text-base font-serif font-bold text-luxury-brown-950">{selectedCheckInForView.guestName}</h3>
                        <p className="text-xs text-luxury-brown-600 mt-0.5 font-mono">
                          Room {selectedCheckInForView.roomNumber} • {selectedCheckInForView.roomType || 'Standard'} • {selectedCheckInForView.numGuests || 1} Occupant(s)
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${
                        selectedCheckInForView.checkedOutDateTime
                          ? 'bg-gray-100 text-gray-800 border-gray-300'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}>
                        {selectedCheckInForView.checkedOutDateTime ? 'Checked Out' : 'Active In-House'}
                      </span>
                    </div>

                    {/* Desk Officer Signature & Audit Metadata (Requested by User) */}
                    <div className="p-3.5 bg-amber-50/70 border border-amber-300 rounded-xl space-y-2">
                      <div className="flex items-center gap-1.5 text-amber-900 font-bold uppercase tracking-wider text-[11px] border-b border-amber-200/80 pb-1">
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        <span>Desk Officer Signature & Verification Details</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs pt-1">
                        <div>
                          <span className="text-[10px] text-amber-800 uppercase block font-semibold">Checked-In By:</span>
                          <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                            {selectedCheckInForView.checkedInBy || loggedInUser || 'Desk Officer'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-amber-800 uppercase block font-semibold">Checked-In Date:</span>
                          <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                            {selectedCheckInForView.checkInDate}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-amber-800 uppercase block font-semibold">Registration Logged Time:</span>
                          <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                            {selectedCheckInForView.registrationLoggedTime || selectedCheckInForView.checkInTime || '12:00 PM'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Staying Logistics & Contact */}
                    {(() => {
                      const viewNights = Math.max(
                        calcStayDays(selectedCheckInForView.checkInDate, selectedCheckInForView.checkOutDate),
                        Number((selectedCheckInForView as any).nights) || 0,
                        selectedCheckInForView.checkedOutDateTime &&
                          selectedCheckInForView.checkInDate === selectedCheckInForView.checkOutDate
                          ? calcStayDays(
                              selectedCheckInForView.checkInDate,
                              String(
                                (selectedCheckInForView as any).plannedCheckOutDate ||
                                  (selectedCheckInForView as any).checkoutUndoSnapshot?.guest?.checkOutDate ||
                                  ''
                              ).slice(0, 10)
                            )
                          : 0
                      );
                      const viewEpAmt = Number(
                        selectedCheckInForView.extraPersonChargeApplied ||
                          selectedCheckInForView.extraPersonChargesApplied ||
                          0
                      );
                      const viewEbAmt = Number(
                        selectedCheckInForView.extraBedTotal ||
                          (selectedCheckInForView.hasExtraBed
                            ? Math.max(1, Number(selectedCheckInForView.extraBedCount) || 1) *
                              Number(selectedCheckInForView.extraBedRate || 0) *
                              (Number(selectedCheckInForView.extraBedNights) || viewNights)
                            : 0)
                      );
                      const viewDiscount = Number(
                        selectedCheckInForView.discount ?? selectedCheckInForView.discountAmount ?? 0
                      );
                      const viewPaidFromArray = (selectedCheckInForView.payments || [])
                        .filter(p => Number(p?.amount) > 0 && !String(p?.notes || '').toLowerCase().includes('marked as due'))
                        .reduce((s, p) => s + Number(p.amount || 0), 0);
                      const viewTotalPaid =
                        viewPaidFromArray > 0
                          ? viewPaidFromArray
                          : Number(selectedCheckInForView.advanceAmount || 0) +
                            Number(selectedCheckInForView.cashAmountPaid || 0) +
                            Number(selectedCheckInForView.onlineAmountPaid || 0);
                      return (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                              <span className="text-[10px] font-mono text-slate-500 uppercase font-bold block border-b pb-1">Stay Schedule</span>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Check-In:</span><span className="font-bold">{selectedCheckInForView.checkInDate}</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Check-Out:</span><span className="font-bold">{selectedCheckInForView.checkOutDate}</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Duration:</span><span className="font-bold">{viewNights} Night(s)</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Base Tariff:</span><span className="font-bold font-mono">₹{(selectedCheckInForView.roomRate || 0).toLocaleString('en-IN')}/Nt (₹{((selectedCheckInForView.roomRate || 0) * viewNights).toLocaleString('en-IN')})</span></div>
                              {viewEpAmt > 0 && (
                                <div className="flex justify-between py-0.5 text-purple-900">
                                  <span>
                                    Extra Person
                                    {selectedCheckInForView.extraPersonCount && selectedCheckInForView.extraPersonRate
                                      ? ` (${selectedCheckInForView.extraPersonCount}×₹${selectedCheckInForView.extraPersonRate}×${selectedCheckInForView.extraPersonNights || viewNights}N)`
                                      : ''}:
                                  </span>
                                  <span className="font-bold font-mono">+ ₹{viewEpAmt.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                              {viewEbAmt > 0 && (
                                <div className="flex justify-between py-0.5 text-amber-900">
                                  <span>Extra Bed:</span>
                                  <span className="font-bold font-mono">+ ₹{viewEbAmt.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                              {viewDiscount > 0 && (
                                <div className="flex justify-between py-0.5 text-emerald-700">
                                  <span>Discount:</span>
                                  <span className="font-bold font-mono">- ₹{viewDiscount.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                            </div>

                            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                              <span className="text-[10px] font-mono text-slate-500 uppercase font-bold block border-b pb-1">Contact & ID Proof</span>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Mobile:</span><span className="font-bold">{selectedCheckInForView.mobile}</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Email:</span><span className="font-bold truncate max-w-[150px]">{selectedCheckInForView.emailAddress || (selectedCheckInForView as any).email || 'N/A'}</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">{selectedCheckInForView.idType || 'ID'}:</span><span className="font-bold font-mono">{selectedCheckInForView.idNumber || selectedCheckInForView.aadhaarNumber || 'Verified'}</span></div>
                              <div className="flex justify-between py-0.5"><span className="text-slate-500">Address:</span><span className="font-bold truncate max-w-[150px]">{selectedCheckInForView.address || 'N/A'}</span></div>
                            </div>
                          </div>

                          {/* Financial Summary */}
                          <div className="p-3.5 bg-luxury-brown-950 text-white rounded-xl space-y-2 font-mono">
                            <div className="flex justify-between items-center border-b border-white/20 pb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-luxury-gold-200 font-bold uppercase text-[10px]">Payment & Ledger Overview</span>
                                {(() => {
                                  const sc = selectedCheckInForView as any;
                                  const isNoGst = sc.isWithoutGst === true || (sc.gstRate !== undefined && Number(sc.gstRate) <= 0) || sc.gstInvoice === false;
                                  const pct = isNoGst ? 0 : Number(sc.gstRate) || configuredDefaultGst || 5;
                                  return (
                                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${isNoGst ? 'bg-slate-600 text-white' : 'bg-emerald-700 text-emerald-100'}`}>
                                      {isNoGst ? 'Non-GST (0%)' : `With GST (${pct}%)`}
                                    </span>
                                  );
                                })()}
                              </div>
                              <span className="text-[10px] text-white/70">ID: {selectedCheckInForView.id}</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center pt-1">
                              <div>
                                <span className="text-white/60 text-[9px] uppercase block">Total Charges</span>
                                <span className="font-bold text-xs">₹{(((selectedCheckInForView as any).finalAmount || selectedCheckInForView.totalAmount || 0)).toLocaleString('en-IN')}</span>
                              </div>
                              <div>
                                <span className="text-emerald-400 text-[9px] uppercase block">Total Paid</span>
                                <span className="font-bold text-xs text-emerald-300">₹{viewTotalPaid.toLocaleString('en-IN')}</span>
                              </div>
                              <div>
                                <span className="text-rose-400 text-[9px] uppercase block">Balance Due</span>
                                <span className="font-bold text-xs text-rose-300">₹{(selectedCheckInForView.pendingAmount || 0).toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Modal Footer */}
                  <div className="p-3.5 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedCheckInForView;
                        setSelectedCheckInForView(null);
                        handlePrintOfficialGrc(target);
                      }}
                      className="px-3.5 py-1.5 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-luxury-gold-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print GRC
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedCheckInForView(null)}
                      className="px-3.5 py-1.5 border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                </div>
              </div>
            )}
          </div>
          );
        })()}
    </>
  );
}
