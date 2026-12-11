import React from 'react';
import { Booking } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { UserCheck, Users, Search, Plus, Calendar, Eye, Check, Clock, X, Smartphone, Share2, Copy, ExternalLink, QrCode } from 'lucide-react';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function PreArrival({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, preArrivalBookingsList, selfServiceFilterTab, preArrivalSearch, preArrivalDateFilter,
    hotelSettings, setSelfServiceFilterTab, setPreArrivalSearch, onSelectSubTab, rooms,
    setViewingGuestIdDoc, bookings, onUpdateBookings, handleTriggerCheckIn, viewingGuestIdDoc,
  } = model;

  return (
    <>
      {currentSubTab === 'prearrival' && (() => {
        const todayStr = (() => {
          try {
            return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
          } catch {
            return getTodayIst();
          }
        })();

        const isGuestSelfService = (b: Booking) => {
          return (
            Boolean((b as any).isSelfService) ||
            b.bookingSource === 'Guest Self Service' ||
            b.bookingSource === 'Website' ||
            b.bookingSource === 'Online' ||
            b.bookingSource === 'Direct Link' ||
            (Boolean(b.id) && b.id.startsWith('WEB-')) ||
            (Boolean(b.notes) && (
              b.notes.includes('Direct Guest Booking') ||
              b.notes.includes('Self Check-In') ||
              b.notes.includes('QR Standee') ||
              b.notes.includes('Needs Hotel Approval')
            ))
          );
        };

        const selfServiceBookings = preArrivalBookingsList.filter(isGuestSelfService);
        const pendingApprovalBookings = preArrivalBookingsList.filter(b => b.status === 'Pending');
        const arrivingTodayBookings = preArrivalBookingsList.filter(b => b.checkInDate === todayStr);

        let activeList = preArrivalBookingsList;
        if (selfServiceFilterTab === 'self_service') {
          activeList = selfServiceBookings.length > 0 ? selfServiceBookings : preArrivalBookingsList;
        } else if (selfServiceFilterTab === 'pending') {
          activeList = pendingApprovalBookings;
        } else if (selfServiceFilterTab === 'today') {
          activeList = arrivingTodayBookings;
        }

        const filteredList = activeList.filter(bk => {
          const q = preArrivalSearch.toLowerCase();
          const matchesSearch =
            (bk.guestName || '').toLowerCase().includes(q) ||
            (bk.mobile || '').includes(q) ||
            (bk.roomNumber || '').toLowerCase().includes(q) ||
            (bk.id || '').toLowerCase().includes(q) ||
            (bk.notes || '').toLowerCase().includes(q);
          const matchesDate = preArrivalDateFilter === 'all' || bk.checkInDate === todayStr;
          return matchesSearch && matchesDate;
        });

        const totalPrepaid = preArrivalBookingsList.reduce((s, b) => s + Number(b.advanceAmount || 0), 0);
        const publicBookingUrl = typeof window !== 'undefined'
          ? `${window.location.origin}/?hotelBooking=${encodeURIComponent(hotelSettings.id || 'hotel-1')}`
          : '';

        return (
          <div className="space-y-6">
            {/* Top Shareable QR & Direct Guest Booking Link Banner */}
            <div className="bg-gradient-to-r from-[color:var(--ds-primary,#17120F)] via-[#241A14] to-[color:var(--ds-primary,#17120F)] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[color:var(--ds-accent,#C49A3A)]/20 border border-[color:var(--ds-accent,#C49A3A)]/50 flex items-center justify-center text-[#E5C158] shrink-0">
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#E5C158] font-bold">
                      Direct Guest Self Check-In & Booking Portal
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold">
                      ● Active
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    Shareable Guest Form Link & Room QR Standees
                  </h3>
                  <div className="font-mono text-xs text-white/80 break-all select-all mt-1 bg-black/40 px-2.5 py-1 rounded-lg border border-white/10 inline-block">
                    {publicBookingUrl}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (publicBookingUrl) {
                      navigator.clipboard.writeText(publicBookingUrl).then(() => {
                        showToast('Guest Self-Service Booking Link copied to clipboard!', 'success');
                      });
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Copy className="w-3.5 h-3.5 text-[#E5C158]" />
                  <span>Copy Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (publicBookingUrl) {
                      const text = `Welcome to *${hotelSettings.name || 'DirectStay Hotel'}*! 🏨\nPlease complete your guest check-in or book your stay directly online using our official link:\n${publicBookingUrl}`;
                      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share on WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (publicBookingUrl) {
                      window.open(publicBookingUrl, '_blank', 'noopener,noreferrer');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#d4a946] text-[color:var(--ds-primary,#17120F)] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Guest Form</span>
                </button>
              </div>
            </div>

            {/* Metric KPI Cards */}
            <div className="ds-mobile-kpi-row grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div
                onClick={() => setSelfServiceFilterTab('self_service')}
                className={`bg-white border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
                  selfServiceFilterTab === 'self_service' ? 'border-[color:var(--ds-accent,#C49A3A)] ring-2 ring-[color:var(--ds-accent,#C49A3A)]/20 bg-[#FDF8ED]' : 'border-luxury-brown-100 hover:border-[color:var(--ds-accent,#C49A3A)]/40'
                }`}
              >
                <span className="text-[11px] font-mono uppercase text-purple-700 font-bold flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" /> Guest Self-Service
                </span>
                <div className="text-2xl font-serif font-bold text-[#263449] mt-1">{selfServiceBookings.length}</div>
                <span className="text-[11px] text-slate-500">Filled by guests via QR / Online</span>
              </div>

              <div
                onClick={() => setSelfServiceFilterTab('pending')}
                className={`bg-white border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
                  selfServiceFilterTab === 'pending' ? 'border-[color:var(--ds-accent,#C49A3A)] ring-2 ring-[color:var(--ds-accent,#C49A3A)]/20 bg-[#FDF8ED]' : 'border-luxury-brown-100 hover:border-[color:var(--ds-accent,#C49A3A)]/40'
                }`}
              >
                <span className="text-[11px] font-mono uppercase text-amber-700 font-bold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Pending Approval
                </span>
                <div className="text-2xl font-serif font-bold text-amber-700 mt-1">{pendingApprovalBookings.length}</div>
                <span className="text-[11px] text-slate-500">Awaiting front desk verification</span>
              </div>

              <div
                onClick={() => setSelfServiceFilterTab('today')}
                className={`bg-white border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
                  selfServiceFilterTab === 'today' ? 'border-[color:var(--ds-accent,#C49A3A)] ring-2 ring-[color:var(--ds-accent,#C49A3A)]/20 bg-[#FDF8ED]' : 'border-luxury-brown-100 hover:border-[color:var(--ds-accent,#C49A3A)]/40'
                }`}
              >
                <span className="text-[11px] font-mono uppercase text-emerald-700 font-bold flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Arriving Today ({todayStr})
                </span>
                <div className="text-2xl font-serif font-bold text-emerald-700 mt-1">{arrivingTodayBookings.length}</div>
                <span className="text-[11px] text-slate-500">Scheduled for today\'s check-in</span>
              </div>

              <div
                onClick={() => setSelfServiceFilterTab('all')}
                className={`bg-white border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
                  selfServiceFilterTab === 'all' ? 'border-[color:var(--ds-accent,#C49A3A)] ring-2 ring-[color:var(--ds-accent,#C49A3A)]/20 bg-[#FDF8ED]' : 'border-luxury-brown-100 hover:border-[color:var(--ds-accent,#C49A3A)]/40'
                }`}
              >
                <span className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-dark,#8B691E)] font-bold flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Total Pre-Arrivals
                </span>
                <div className="text-2xl font-serif font-bold text-[#263449] mt-1">{preArrivalBookingsList.length}</div>
                <span className="text-[11px] text-slate-500">Advance collected: ₹{totalPrepaid.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Main Table Card */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-4">
                <div>
                  <h3 className="text-lg font-serif font-bold text-[#263449] flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />
                    {selfServiceFilterTab === 'self_service'
                      ? 'Guest Self-Service Online & QR Submissions'
                      : selfServiceFilterTab === 'pending'
                      ? 'Bookings Pending Reception Approval'
                      : selfServiceFilterTab === 'today'
                      ? `Guest Arrivals Scheduled Today (${todayStr})`
                      : 'All Upcoming Pre-Arrival Reservations'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selfServiceFilterTab === 'self_service'
                      ? 'Review bookings and self check-in details submitted directly by guests from Room QR Standees or online link.'
                      : 'Verify guest details, inspect room readiness, view uploaded ID proof & launch 1-click Check-In.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                  {/* Filter Sub-Tabs */}
                  <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl text-xs font-bold gap-1">
                    <button
                      type="button"
                      onClick={() => setSelfServiceFilterTab('self_service')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                        selfServiceFilterTab === 'self_service' ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C158] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Guest Self-Service ({selfServiceBookings.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelfServiceFilterTab('pending')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                        selfServiceFilterTab === 'pending' ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C158] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>Pending ({pendingApprovalBookings.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelfServiceFilterTab('today')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                        selfServiceFilterTab === 'today' ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C158] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>Today ({arrivingTodayBookings.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelfServiceFilterTab('all')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                        selfServiceFilterTab === 'all' ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C158] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>All ({preArrivalBookingsList.length})</span>
                    </button>
                  </div>

                  <div className="relative flex-1 md:w-60">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={preArrivalSearch}
                      onChange={e => setPreArrivalSearch(e.target.value)}
                      placeholder="Search Guest, Mobile, Room, Ref..."
                      className="w-full bg-white border border-luxury-brown-200 rounded-xl pl-9 pr-3 py-2 text-xs text-[#263449] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectSubTab('checkin')}
                    className="px-3.5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] text-[color:var(--ds-primary,#17120F)] font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" /> New Check-In
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[960px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[color:var(--ds-primary,#17120F)] text-white font-mono font-bold uppercase">
                      <th className="p-3.5 whitespace-nowrap">Booking Ref & Source</th>
                      <th className="p-3.5 whitespace-nowrap">Guest & Occupants</th>
                      <th className="p-3.5 whitespace-nowrap">Contact</th>
                      <th className="p-3.5 whitespace-nowrap">Assigned Room & Status</th>
                      <th className="p-3.5 whitespace-nowrap">Arrival & Stay</th>
                      <th className="p-3.5 whitespace-nowrap">ID Proof</th>
                      <th className="p-3.5 whitespace-nowrap">Tariff / Paid</th>
                      <th className="p-3.5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredList.length > 0 ? (
                      filteredList.map(bk => {
                        const roomObj = rooms.find(r => r.number === bk.roomNumber);
                        const isRoomClean = !roomObj || (roomObj.cleaningStatus !== 'Dirty' && roomObj.status !== 'Dirty');
                        const isSelf = isGuestSelfService(bk);
                        const guestDocUrl = (bk as any).idProofUrl || (typeof window !== 'undefined' ? localStorage.getItem('pms_guest_id_doc_' + bk.id) : null);
                        const aadhaar = bk.aadhaarNumber && bk.aadhaarNumber !== 'PENDING_VERIFICATION' ? bk.aadhaarNumber : null;

                        return (
                          <tr key={bk.id} className="hover:bg-[#FDF8ED] transition-colors">
                            {/* Ref & Source */}
                            <td className="p-3.5 font-mono whitespace-nowrap">
                              <div className="font-bold text-[#263449]">{bk.id}</div>
                              <div className="flex items-center gap-1.5 mt-1">
                                {isSelf ? (
                                  <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-mono font-bold inline-flex items-center gap-1">
                                    <Smartphone className="w-3 h-3 text-purple-700" /> Self-Service
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-mono">
                                    {bk.bookingSource || 'Direct'}
                                  </span>
                                )}
                                {bk.status === 'Pending' ? (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                                    Pending
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                                    Confirmed
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Guest & Occupants */}
                            <td className="p-3.5 whitespace-nowrap">
                              <div className="font-serif font-bold text-[#263449] text-sm">{bk.guestName}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {bk.adults || 2} Adult(s){bk.children ? `, ${bk.children} Child` : ''}
                              </div>
                              {bk.notes && (
                                <div className="text-[10px] text-slate-400 max-w-[200px] truncate mt-0.5" title={bk.notes}>
                                  {bk.notes}
                                </div>
                              )}
                            </td>

                            {/* Contact */}
                            <td className="p-3.5 whitespace-nowrap font-mono">
                              <div className="flex items-center gap-1.5 font-semibold text-[#263449]">
                                <span>{bk.mobile}</span>
                                {bk.mobile && (
                                  <a
                                    href={`https://wa.me/91${bk.mobile.replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 cursor-pointer"
                                    title="Chat with Guest on WhatsApp"
                                  >
                                    <Share2 className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              {bk.email && <div className="text-[10px] text-slate-400">{bk.email}</div>}
                            </td>

                            {/* Assigned Room */}
                            <td className="p-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] rounded-lg font-mono font-bold text-xs">
                                  Room {bk.roomNumber || 'TBD'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    isRoomClean
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-300'
                                  }`}
                                >
                                  {isRoomClean ? '✓ Clean' : '⚠ Dirty'}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 mt-1 uppercase">
                                {bk.roomType || roomObj?.category || 'Standard'}
                              </div>
                            </td>

                            {/* Dates */}
                            <td className="p-3.5 font-mono whitespace-nowrap">
                              <div className="font-bold text-emerald-800">In: {bk.checkInDate}</div>
                              <div className="text-slate-500 text-[11px]">Out: {bk.checkOutDate} ({bk.nights || 1}N)</div>
                            </td>

                            {/* ID Proof */}
                            <td className="p-3.5 whitespace-nowrap">
                              {guestDocUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewingGuestIdDoc({
                                      guestName: bk.guestName,
                                      roomNumber: bk.roomNumber || 'TBD',
                                      bookingId: bk.id,
                                      idType: 'Uploaded ID Proof',
                                      idNumber: aadhaar || 'Document Attached',
                                      docUrl: guestDocUrl,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View ID Proof</span>
                                </button>
                              ) : aadhaar ? (
                                <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200">
                                  {aadhaar}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">No ID uploaded</span>
                              )}
                            </td>

                            {/* Tariff / Paid */}
                            <td className="p-3.5 font-mono whitespace-nowrap">
                              <div className="font-bold text-[color:var(--ds-primary,#17120F)]">
                                ₹{Number(bk.bookingAmount || 0).toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] text-emerald-700 font-semibold">
                                Adv: ₹{Number(bk.advanceAmount || 0).toLocaleString('en-IN')}
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="p-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {bk.status === 'Pending' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = bookings.map(b => (b.id === bk.id ? { ...b, status: 'Confirmed' as any } : b));
                                      onUpdateBookings(updated);
                                      showToast(`Booking #${bk.id} approved for ${bk.guestName}!`, 'success');
                                    }}
                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                                    title="Approve Booking"
                                  >
                                    <Check className="w-3.5 h-3.5" /> Approve
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleTriggerCheckIn(bk)}
                                  className="px-3.5 py-1.5 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A2018] text-[#E5C158] font-bold rounded-lg text-xs inline-flex items-center gap-1.5 shadow-2xs cursor-pointer border border-[color:var(--ds-accent,#C49A3A)]/40"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> 1-Click Check-In & GRC
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Are you sure you want to cancel booking #${bk.id} for ${bk.guestName}?`)) {
                                      const updated = bookings.map(b => (b.id === bk.id ? { ...b, status: 'Cancelled' as any } : b));
                                      onUpdateBookings(updated);
                                      showToast(`Booking #${bk.id} cancelled.`, 'info');
                                    }
                                  }}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                  title="Cancel Booking"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={8} className="p-10 text-center text-slate-400 italic">
                          {selfServiceFilterTab === 'self_service'
                            ? 'No guest self-service online submissions found yet. Guests can submit by scanning the QR standees or using the direct booking link above!'
                            : 'No upcoming pre-arrival reservations found matching your filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ID Proof Preview Modal */}
            {viewingGuestIdDoc && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-[color:var(--ds-accent,#C49A3A)]/40">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <h3 className="font-serif font-bold text-base text-[color:var(--ds-primary,#17120F)]">
                        Guest ID Verification Document
                      </h3>
                      <p className="text-xs text-slate-500">
                        {viewingGuestIdDoc.guestName} • Room {viewingGuestIdDoc.roomNumber} ({viewingGuestIdDoc.bookingId})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingGuestIdDoc(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {viewingGuestIdDoc.docUrl ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 p-2 text-center max-h-[420px] flex items-center justify-center">
                      <img
                        src={viewingGuestIdDoc.docUrl}
                        alt="Guest ID Proof"
                        className="max-h-[380px] w-auto object-contain rounded-lg shadow-sm"
                      />
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-500 italic bg-slate-50 rounded-xl border">
                      No document image preview available. ID Reference: {viewingGuestIdDoc.idNumber}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                      ID Reference: {viewingGuestIdDoc.idNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingGuestIdDoc(null)}
                      className="px-4 py-2 rounded-xl bg-[color:var(--ds-primary,#17120F)] text-white text-xs font-bold hover:bg-black cursor-pointer"
                    >
                      Close Preview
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
