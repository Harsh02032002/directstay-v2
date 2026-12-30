import React, { useEffect, useState } from 'react';
import { Plus, Trash2, ShieldAlert, ExternalLink, Building, Phone, Mail, X, CheckCircle, Edit, Eye, RefreshCw, Sliders, Search, FileText, FilePlus } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { useSuperAdminHub } from '../context';
import { paginateItems } from '../../../../data/readOnlyQueries';
import { CreateSubscriptionInvoiceModal } from '../modals/CreateSubscriptionInvoiceModal';

/** Hotel Properties table shows this many hotels per page. */
const HOTELS_PER_PAGE = 10;

/** A hotel that asked to join: a website sign-up, an owner's request for another property, or anything still waiting. */
const isRegistrationRequest = (h: any): boolean =>
  Boolean(h?.registrationSource === 'website' || h?.propertyRequestedAt || (h?.status || 'Approved') === 'Pending');

const requestedAtOf = (h: any): string =>
  String(h?.registrationRequestedAt || h?.propertyRequestedAt || h?.createdAt || h?.trialStartDate || '');

const formatRequestDate = (raw: string): string => {
  const t = Date.parse(raw);
  if (!Number.isFinite(t)) return raw || '';
  return new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
};

export const SuperAdminHotelsTab: React.FC<any> = () => {
  const {
    hotels,
    onDeleteHotel,
    activeSubTab,
    setShowAddModal,
    hotelFilter,
    setHotelFilter,
    hotelSearch,
    setHotelSearch,
    setEditingHotel,
    setPackageChangingHotel,
    getHotelStatus,
    handleUpdateStatus,
    setViewingSubscriptionInvoice,
    openRenewalModalForHotel,
    handleRejectRenewalRequest,
    setOnboardingStep,
    getDaysLeft,
    getHotelStats,
    handleImpersonate,
    onUpdateHotels,
    packagesList,
  } = useSuperAdminHub();
  const [hotelPage, setHotelPage] = useState(1);
  const [invoiceForHotel, setInvoiceForHotel] = useState<any>(null);
  // A new filter or search starts again from page 1.
  useEffect(() => {
    setHotelPage(1);
  }, [hotelFilter, hotelSearch]);
  return (
    <>
      {activeSubTab === 'hotels' && (() => {
        const getTrialEndDate = (startDate?: string) => {
          if (!startDate) return 'N/A';
          const d = new Date(startDate);
          d.setDate(d.getDate() + 7);
          return d.toISOString().split('T')[0];
        };

        const countAll = hotels.length;
        const countPending = hotels.filter(h => getHotelStatus(h) === 'Pending').length;
        const countApproved = hotels.filter(h => getHotelStatus(h) === 'Approved').length;
        const countTrial = hotels.filter(h => h.subscriptionPlan === 'Trial').length;
        const countExpiring = hotels.filter(h => {
          if (h.subscriptionStatus !== 'Active') return false;
          const left = getDaysLeft(h.subscriptionEndDate);
          return left >= 0 && left <= 7;
        }).length;
        const countExpired = hotels.filter(h => {
          return h.subscriptionStatus === 'Expired' || (h.subscriptionEndDate && getDaysLeft(h.subscriptionEndDate) < 0);
        }).length;
        const countActive = hotels.filter(h => h.subscriptionStatus === 'Active' && getHotelStatus(h) === 'Approved').length;
        const countSuspended = hotels.filter(h => getHotelStatus(h) === 'Suspended' || getHotelStatus(h) === 'Rejected').length;
        const countRequestsWaiting = hotels.filter(h => isRegistrationRequest(h) && getHotelStatus(h) === 'Pending').length;
        // Renewal / plan-change payments a hotel sent from /admin (UTR), waiting for SuperAdmin to verify.
        const hasPendingRenewal = (h: any) => h?.renewalRequest?.status === 'Pending';
        const countRenewalsWaiting = hotels.filter(hasPendingRenewal).length;

        const filteredHotels = hotels.filter(h => {
          const st = getHotelStatus(h);
          let matchesStatus = true;
          if (hotelFilter === 'Requests') matchesStatus = isRegistrationRequest(h);
          else if (hotelFilter === 'Renewals') matchesStatus = hasPendingRenewal(h);
          else if (hotelFilter === 'Pending') matchesStatus = st === 'Pending';
          else if (hotelFilter === 'Approved') matchesStatus = st === 'Approved';
          else if (hotelFilter === 'Trial') matchesStatus = h.subscriptionPlan === 'Trial';
          else if (hotelFilter === 'Expiring') {
            matchesStatus = h.subscriptionStatus === 'Active' && getDaysLeft(h.subscriptionEndDate) >= 0 && getDaysLeft(h.subscriptionEndDate) <= 7;
          } else if (hotelFilter === 'Expired') {
            matchesStatus = h.subscriptionStatus === 'Expired' || Boolean(h.subscriptionEndDate && getDaysLeft(h.subscriptionEndDate) < 0);
          } else if (hotelFilter === 'Active') matchesStatus = h.subscriptionStatus === 'Active' && st === 'Approved';
          else if (hotelFilter === 'Suspended') matchesStatus = st === 'Suspended' || st === 'Rejected';

          if (!matchesStatus) return false;
          if (!hotelSearch.trim()) return true;
          const q = hotelSearch.toLowerCase();
          return (
            (h.name || '').toLowerCase().includes(q) ||
            (h.ownerName || '').toLowerCase().includes(q) ||
            (h.phoneNumber || '').toLowerCase().includes(q) ||
            (h.emailAddress || '').toLowerCase().includes(q) ||
            (h.id || '').toLowerCase().includes(q) ||
            (h.subscriptionPlan || '').toLowerCase().includes(q)
          );
        });
        // Registration Requests: the ones waiting for approval first, newest request first.
        if (hotelFilter === 'Requests') {
          filteredHotels.sort((a, b) => {
            const wa = getHotelStatus(a) === 'Pending' ? 0 : 1;
            const wb = getHotelStatus(b) === 'Pending' ? 0 : 1;
            if (wa !== wb) return wa - wb;
            return (Date.parse(requestedAtOf(b)) || 0) - (Date.parse(requestedAtOf(a)) || 0);
          });
        }
        const { rows: pageHotels, pagination: hotelPagination, startIndex: hotelStart, endIndex: hotelEnd } =
          paginateItems<(typeof filteredHotels)[number]>(filteredHotels, hotelPage, HOTELS_PER_PAGE);

        return (
          <div className="space-y-6 animate-fade-in" id="hotel-management-panel">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs">
              <div>
                <h2 className="text-xl md:text-2xl font-serif font-bold text-luxury-brown-950 flex items-center gap-2.5">
                  <Building className="w-6 h-6 text-luxury-gold-500" /> Tenant Properties Database
                </h2>
                <p className="text-xs text-luxury-brown-500 mt-1">
                  Manage independent multi-tenant hotel client systems, subscriptions, and isolated workspaces.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                <div className="relative flex-1 sm:w-72">
                  <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={hotelSearch}
                    onChange={(e) => setHotelSearch(e.target.value)}
                    placeholder="Search hotel, owner, phone, ID..."
                    className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-luxury-brown-200 bg-luxury-beige-50/40 text-xs text-luxury-brown-900 focus:outline-none focus:border-luxury-gold-500 transition-colors"
                  />
                  {hotelSearch && (
                    <button
                      onClick={() => setHotelSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-luxury-brown-400 hover:text-luxury-brown-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  onClick={() => { setShowAddModal(true); setOnboardingStep(1); }}
                  className="inline-flex items-center gap-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all duration-300 text-xs cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" /> Add Hotel Property
                </button>
              </div>
            </div>

            {/* Rich Filters Segment */}
            <div className="flex flex-wrap gap-2 pb-1">
              {[
                { key: 'All', label: 'All Hotels', count: countAll, color: 'text-luxury-brown-600 bg-luxury-beige-100' },
                { key: 'Requests', label: 'Registration Requests', count: countRequestsWaiting, color: 'text-amber-700 bg-amber-50 border-amber-100' },
                { key: 'Renewals', label: 'Renewal Requests', count: countRenewalsWaiting, color: 'text-teal-700 bg-teal-50 border-teal-100' },
                { key: 'Pending', label: 'Pending Approval', count: countPending, color: 'text-amber-700 bg-amber-50 border-amber-100' },
                { key: 'Approved', label: 'Approved', count: countApproved, color: 'text-emerald-700 bg-emerald-50 border-emerald-100' },
                { key: 'Trial', label: 'Free Trial', count: countTrial, color: 'text-indigo-700 bg-indigo-50 border-indigo-100' },
                { key: 'Expiring', label: 'Expiring (7 Days)', count: countExpiring, color: 'text-orange-700 bg-orange-50 border-orange-100' },
                { key: 'Expired', label: 'Expired', count: countExpired, color: 'text-rose-700 bg-rose-50 border-rose-100' },
                { key: 'Active', label: 'Active', count: countActive, color: 'text-teal-700 bg-teal-50 border-teal-100' },
                { key: 'Suspended', label: 'Suspended / Rejected', count: countSuspended, color: 'text-slate-700 bg-slate-50 border-slate-100' }
              ].map(filterTab => {
                const isActive = hotelFilter === filterTab.key;
                return (
                  <button
                    key={filterTab.key}
                    onClick={() => setHotelFilter(filterTab.key as any)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      isActive 
                        ? 'bg-luxury-brown-900 border-luxury-brown-950 text-white shadow-xs font-bold' 
                        : 'bg-white border-luxury-brown-100 text-luxury-brown-600 hover:bg-luxury-beige-50'
                    }`}
                  >
                    <span>{filterTab.label}</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${isActive ? 'bg-luxury-gold-500 text-luxury-brown-950' : 'bg-luxury-beige-100 text-luxury-brown-800'}`}>
                      {filterTab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Table Representation */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-luxury-beige-50/70 border-b border-luxury-brown-100 text-luxury-brown-800 text-[10px] font-mono uppercase tracking-wider">
                      <th className="py-3.5 px-4 font-bold whitespace-nowrap">Hotel Property</th>
                      <th className="py-3.5 px-4 font-bold whitespace-nowrap">Owner & Contact</th>
                      <th className="py-3.5 px-3 font-bold text-center whitespace-nowrap">Rooms</th>
                      <th className="py-3.5 px-3 font-bold whitespace-nowrap">Package Plan</th>
                      <th className="py-3.5 px-3 font-bold whitespace-nowrap">Subscription Validity</th>
                      <th className="py-3.5 px-3 font-bold whitespace-nowrap">Approval Status</th>
                      <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100/60 text-xs">
                    {filteredHotels.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-luxury-brown-400 font-medium">
                          {hotelFilter === 'Requests'
                            ? 'No registration requests yet. Hotels that sign up from the website, or owners who ask for another property, will appear here.'
                            : hotelFilter === 'Renewals'
                              ? 'No renewal requests waiting. When a hotel pays from /admin (Renew / change plan) and enters the UTR, it appears here.'
                              : 'No tenant properties matching the selected status filter.'}
                        </td>
                      </tr>
                    ) : (
                      pageHotels.map(hotel => {
                        const stats = getHotelStats(hotel.id);
                        const daysLeft = getDaysLeft(hotel.subscriptionEndDate);
                        const isTrial = hotel.subscriptionPlan === 'Trial';
                        const status = getHotelStatus(hotel);
                        const roomCount = stats.totalRooms || (hotel.roomTierLimit === '1-10' ? 8 : hotel.roomTierLimit === '10-20' ? 15 : hotel.roomTierLimit === '20-30' ? 25 : 40);

                        return (
                          <tr key={hotel.id} className="hover:bg-luxury-beige-50/35 transition-colors group">
                            {/* 1. Hotel Property (Logo + Name + ID) */}
                            <td className="py-3.5 px-4 min-w-[210px]">
                              <div className="flex items-center gap-3">
                                <img 
                                  src={hotel.logoUrl} 
                                  alt={hotel.name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-xl object-cover border border-luxury-brown-100 shadow-2xs shrink-0" 
                                />
                                <div className="min-w-0">
                                  <div className="font-serif font-bold text-sm text-luxury-brown-950 truncate max-w-[180px]" title={hotel.name}>
                                    {hotel.name}
                                  </div>
                                  {hotel.parentHotelId && (
                                    <div
                                      className="text-[10px] font-semibold text-indigo-700 truncate max-w-[180px]"
                                      title={`Extra property requested by ${hotel.parentHotelName || hotel.parentHotelId}`}
                                    >
                                      + Property of {hotel.parentHotelName || hotel.parentHotelId}
                                    </div>
                                  )}
                                  {isRegistrationRequest(hotel) && hotelFilter === 'Requests' && (
                                    <div className="text-[10px] font-semibold text-amber-700 truncate max-w-[180px]">
                                      {hotel.parentHotelId || hotel.propertyRequestedAt
                                        ? `Requested by ${hotel.propertyRequestedBy || 'owner'}`
                                        : hotel.registrationSource === 'website'
                                          ? 'Website sign-up'
                                          : 'Waiting for approval'}
                                      {requestedAtOf(hotel) ? ` · ${formatRequestDate(requestedAtOf(hotel))}` : ''}
                                    </div>
                                  )}
                                  {hasPendingRenewal(hotel) && (
                                    <div
                                      data-testid="renewal-request-line"
                                      className="text-[10px] font-semibold text-teal-700 max-w-[220px]"
                                      title={`UTR ${hotel.renewalRequest.transactionReference || '-'} • sent ${hotel.renewalRequest.requestedAt || ''}`}
                                    >
                                      Renewal: {hotel.renewalRequest.requestedPackageName}
                                      {String(hotel.renewalRequest.requestedPackageName || '').includes(`(${hotel.renewalRequest.requestedPlan})`)
                                        ? ''
                                        : ` (${hotel.renewalRequest.requestedPlan})`}{' '}
                                      • ₹
                                      {Number(hotel.renewalRequest.totalAmount || hotel.renewalRequest.requestedAmount || 0).toLocaleString('en-IN')} • UTR{' '}
                                      {hotel.renewalRequest.transactionReference || '-'}
                                    </div>
                                  )}
                                  {hasPendingRenewal(hotel) && (hotel.renewalRequest as any)?.couponCode && (
                                    <div data-testid="renewal-coupon-line" className="mt-0.5 inline-flex flex-wrap items-center gap-1 text-[10px] font-bold">
                                      <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                                        Coupon {(hotel.renewalRequest as any).couponCode}
                                      </span>
                                      {Number((hotel.renewalRequest as any).couponDiscount) > 0 && (
                                        <span className="text-emerald-700">
                                          Discount −₹{Number((hotel.renewalRequest as any).couponDiscount).toLocaleString('en-IN')} (before GST)
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-luxury-brown-400 font-mono truncate max-w-[130px]" title={hotel.id}>
                                      ID: {hotel.id}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* 2. Owner & Contact */}
                            <td className="py-3.5 px-4 min-w-[185px]">
                              <div className="font-semibold text-luxury-brown-900 text-xs truncate max-w-[180px]">
                                {hotel.ownerName || 'Property Owner'}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] font-mono text-luxury-brown-600 whitespace-nowrap mt-0.5">
                                <Phone className="w-3 h-3 text-luxury-gold-600 shrink-0" />
                                <span>{hotel.phoneNumber || 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] font-mono text-luxury-brown-400 truncate max-w-[180px]" title={hotel.emailAddress}>
                                <Mail className="w-3 h-3 text-luxury-brown-300 shrink-0" />
                                <span className="truncate">{hotel.emailAddress || 'N/A'}</span>
                              </div>
                            </td>

                            {/* 3. Total Rooms & Capacity */}
                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                              <div className="inline-flex flex-col items-center px-2.5 py-1 rounded-xl bg-luxury-beige-50/80 border border-luxury-brown-100/80">
                                <span className="font-mono font-bold text-sm text-luxury-brown-950 leading-none">{roomCount}</span>
                                <span className="text-[9px] text-luxury-brown-500 font-mono mt-0.5">Cap: {hotel.roomTierLimit || '1-10'}</span>
                              </div>
                            </td>

                            {/* 4. Package Plan */}
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wide border ${
                                isTrial
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}>
                                {hotel.subscriptionPlan || 'Monthly'}
                              </span>
                              {hotel.subscriptionPrice !== undefined && (
                                <span className="block text-[11px] text-luxury-brown-700 font-mono font-bold mt-1">
                                  ₹{Number(hotel.subscriptionPrice).toLocaleString('en-IN')}
                                </span>
                              )}
                            </td>

                            {/* 5. Subscription Validity & Expiry */}
                            <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                              {hotel.subscriptionEndDate ? (
                                <div className="space-y-0.5">
                                  <div className={`text-xs font-bold ${daysLeft < 0 ? 'text-rose-600' : daysLeft <= 7 ? 'text-amber-600' : 'text-emerald-700'}`}>
                                    {hotel.subscriptionEndDate}
                                  </div>
                                  <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                    daysLeft < 0
                                      ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                      : daysLeft <= 7
                                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                      : 'bg-emerald-50/70 text-emerald-700'
                                  }`}>
                                    {daysLeft < 0 ? 'Expired' : `${daysLeft} days left`}
                                  </span>
                                  {isTrial && (
                                    <div className="text-[9px] text-luxury-brown-400">
                                      Trial ends: {getTrialEndDate(hotel.trialStartDate)}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-luxury-brown-400">N/A</span>
                              )}
                            </td>

                            {/* 6. Clean Single-Line Status Badge */}
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              {status === 'Approved' && (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs whitespace-nowrap">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                  <span>Approved</span>
                                </span>
                              )}
                              {status === 'Pending' && (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs whitespace-nowrap">
                                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                  <span>Pending Approval</span>
                                </span>
                              )}
                              {status === 'Rejected' && (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs whitespace-nowrap">
                                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                  <span>Rejected</span>
                                </span>
                              )}
                              {status === 'Suspended' && (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs whitespace-nowrap">
                                  <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                                  <span>Suspended</span>
                                </span>
                              )}
                            </td>

                            {/* 7. Quick Actions */}
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {/* Primary Approval / Reactivation Action */}
                                {status === 'Pending' && (
                                  <button
                                    onClick={() => handleUpdateStatus(hotel.id, 'Approved')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-[11px] shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                    title="Approve & Activate Hotel Property"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Approve</span>
                                  </button>
                                )}

                                {hasPendingRenewal(hotel) && (
                                  <>
                                    <button
                                      onClick={() => openRenewalModalForHotel(hotel)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap"
                                      title="Check the UTR in the bank / UPI app, then verify and activate the plan"
                                    >
                                      <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Review &amp; Approve Renewal</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        if (window.confirm(`Reject the renewal request of "${hotel.name}" (UTR ${hotel.renewalRequest.transactionReference || '-'})?`)) {
                                          handleRejectRenewalRequest(hotel.id);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap"
                                      title="Reject this renewal request"
                                    >
                                      <X className="w-3.5 h-3.5 shrink-0" />
                                      <span>Reject Renewal</span>
                                    </button>
                                  </>
                                )}

                                {status === 'Pending' && hotelFilter === 'Requests' && (
                                  <button
                                    onClick={() => {
                                      if (window.confirm(`Reject the registration request of "${hotel.name}"?`)) handleUpdateStatus(hotel.id, 'Rejected');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap"
                                    title="Reject this registration request"
                                  >
                                    <X className="w-3.5 h-3.5 shrink-0" />
                                    <span>Reject</span>
                                  </button>
                                )}

                                {(status === 'Suspended' || status === 'Rejected') && (
                                  <button
                                    onClick={() => handleUpdateStatus(hotel.id, 'Approved')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap"
                                    title="Re-Approve & Reactivate Hotel Property"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Re-Approve</span>
                                  </button>
                                )}

                                {hotel.renewalRequest?.status === 'Pending' && (
                                  <button
                                    onClick={() => openRenewalModalForHotel(hotel)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-luxury-brown-950 font-bold text-[11px] shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                    title="Verify Payment, Select Package & Generate Renewal Invoice"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                    <span>Approve Renewal</span>
                                  </button>
                                )}

                                {Array.isArray(hotel.subscriptionInvoices) && hotel.subscriptionInvoices.length > 0 ? (
                                  <>
                                    <button
                                      onClick={() => setViewingSubscriptionInvoice(hotel.subscriptionInvoices![0])}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-luxury-beige-100 hover:bg-luxury-gold-500 text-luxury-brown-900 font-mono font-bold text-[10px] border border-luxury-brown-200 transition-all cursor-pointer whitespace-nowrap"
                                      title="View / Print / Download the latest subscription invoice"
                                    >
                                      <FileText className="w-3 h-3 shrink-0" />
                                      <span>Invoice</span>
                                    </button>
                                    <button
                                      onClick={() => setInvoiceForHotel(hotel)}
                                      className="p-1.5 rounded-xl bg-white hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-200 transition-all cursor-pointer"
                                      title="Make a new invoice for a payment received (plan and validity are not changed)"
                                      aria-label="Make new invoice"
                                    >
                                      <FilePlus className="w-3 h-3" />
                                    </button>
                                  </>
                                ) : (
                                  // Also on registration requests: a new hotel often pays before it is approved.
                                  <button
                                    onClick={() => setInvoiceForHotel(hotel)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-luxury-gold-500 text-luxury-brown-900 font-mono font-bold text-[10px] border border-dashed border-luxury-brown-300 transition-all cursor-pointer whitespace-nowrap"
                                    title="Make an invoice for a payment received, GST included (plan and validity are not changed)"
                                  >
                                    <FilePlus className="w-3 h-3 shrink-0" />
                                    <span>Make Invoice</span>
                                  </button>
                                )}

                                {/* Icon Action Bar */}
                                <div className="inline-flex items-center bg-luxury-beige-50/70 border border-luxury-brown-100 rounded-xl p-0.5 gap-0.5">
                                  {/* Open Hotel PMS */}
                                  <button
                                    onClick={() => {
                                      handleImpersonate(hotel.id);
                                    }}
                                    className="p-1.5 hover:bg-white text-luxury-brown-600 hover:text-luxury-brown-950 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                                    title="Open Hotel PMS Core Operations"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <ExternalLink className="w-2.5 h-2.5 text-luxury-gold-600" />
                                  </button>

                                  {/* Edit */}
                                  <button
                                    onClick={() => setEditingHotel(hotel)}
                                    className="p-1.5 hover:bg-white text-luxury-brown-600 hover:text-luxury-brown-950 rounded-lg transition-all cursor-pointer"
                                    title="Edit Hotel Profile"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Change Package */}
                                  <button
                                    onClick={() => setPackageChangingHotel(hotel)}
                                    className="p-1.5 hover:bg-white text-luxury-gold-700 hover:text-luxury-gold-600 rounded-lg transition-all cursor-pointer"
                                    title="Change Subscription Package"
                                  >
                                    <Sliders className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Renew & Generate Invoice */}
                                  <button
                                    onClick={() => openRenewalModalForHotel(hotel)}
                                    className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-all cursor-pointer"
                                    title="Renew Membership, Select Package & Generate Invoice"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Suspend (when Approved) */}
                                  {status === 'Approved' && (
                                    <button
                                      onClick={() => handleUpdateStatus(hotel.id, 'Suspended')}
                                      className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg transition-all cursor-pointer"
                                      title="Suspend Property"
                                    >
                                      <ShieldAlert className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {/* Delete */}
                                  {hotel.id !== 'hotel-1' && (
                                    <button
                                      onClick={() => {
                                        if (window.confirm(`Are you sure you want to decommission and remove "${hotel.name}"?`)) {
                                          onDeleteHotel(hotel.id);
                                          showToast(`Removed hotel property "${hotel.name}".`, 'info');
                                        }
                                      }}
                                      className="p-1.5 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg transition-all cursor-pointer"
                                      title="Decommission Tenant"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {/* Login As Admin */}
                                  <button
                                    onClick={() => handleImpersonate(hotel.id)}
                                    disabled={status === 'Suspended' || status === 'Rejected'}
                                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                      status === 'Suspended' || status === 'Rejected'
                                        ? 'text-luxury-brown-300 cursor-not-allowed'
                                        : 'hover:bg-luxury-brown-900 hover:text-white text-luxury-brown-800'
                                    }`}
                                    title="Open Hotel Admin Workspace"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredHotels.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-4 py-3 border-t border-luxury-brown-100 bg-luxury-beige-50/40 text-xs text-luxury-brown-600">
                  <span>
                    Showing <b>{hotelStart + 1}</b>–<b>{hotelEnd}</b> of <b>{hotelPagination.total}</b> hotels
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!hotelPagination.hasPrevPage}
                      onClick={() => setHotelPage(hotelPagination.page - 1)}
                      className="px-3 py-1.5 rounded-lg border border-luxury-brown-200 bg-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-luxury-beige-50 cursor-pointer"
                    >
                      Prev
                    </button>
                    {Array.from({ length: hotelPagination.totalPages }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setHotelPage(n)}
                        aria-current={n === hotelPagination.page ? 'page' : undefined}
                        className={`min-w-[32px] px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          n === hotelPagination.page
                            ? 'bg-luxury-brown-900 border-luxury-brown-950 text-white'
                            : 'bg-white border-luxury-brown-200 text-luxury-brown-700 hover:bg-luxury-beige-50'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!hotelPagination.hasNextPage}
                      onClick={() => setHotelPage(hotelPagination.page + 1)}
                      className="px-3 py-1.5 rounded-lg border border-luxury-brown-200 bg-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-luxury-beige-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
            {invoiceForHotel && (
              <CreateSubscriptionInvoiceModal
                key={invoiceForHotel.id}
                hotel={invoiceForHotel}
                hotels={hotels}
                packagesList={packagesList}
                roomCount={getHotelStats(invoiceForHotel.id)?.totalRooms || 0}
                onClose={() => setInvoiceForHotel(null)}
                onSave={(updatedHotels, invoice) => {
                  onUpdateHotels?.(updatedHotels);
                  setInvoiceForHotel(null);
                  setViewingSubscriptionInvoice(invoice);
                  showToast(`Invoice ${invoice.invoiceNumber} saved for "${invoice.hotelName}".`, 'success');
                }}
              />
            )}
          </div>
        );
      })()}
    </>
  );
};
