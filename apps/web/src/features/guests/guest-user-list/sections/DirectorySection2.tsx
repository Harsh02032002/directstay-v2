import React from 'react';
import { Users, UserPlus, Phone, Mail, MapPin, ShieldCheck, Search, MessageCircle, X, Crown, Clock, AlertCircle, Eye } from 'lucide-react';
import { useGuestUserList } from '../context';

export const DirectorySection2: React.FC = () => {
  const {
    hotelName,
    onNavigateToCheckIn,
    activeSubTab,
    setShowAddGuestModal,
    setSelectedGuestForDetails,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    guestDateFilterType,
    setGuestDateFilterType,
    guestFilterSingleDate,
    setGuestFilterSingleDate,
    guestFilterStartDate,
    setGuestFilterStartDate,
    guestFilterEndDate,
    setGuestFilterEndDate,
    allGuests,
    filteredGuests,
    stats,
  } = useGuestUserList();
  return (
    <>
{activeSubTab === 'directory' && (
        <div className="space-y-6">
          {/* Search, Filter Bar and Sorting */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-luxury-brown-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by guest name, mobile, email, Aadhaar, room number or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-luxury-brown-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500 transition-all bg-luxury-beige-50/50"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-luxury-brown-400 hover:text-luxury-brown-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#FBF4E0] text-[color:var(--ds-primary,#17120F)] border border-[color:var(--ds-accent,#C49A3A)] font-bold shadow-2xs'
                : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
            }`}
          >
            All Guests ({allGuests.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('in-house')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              statusFilter === 'in-house'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/60'
            }`}
          >
            In-House ({stats.inHouseCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('upcoming')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              statusFilter === 'upcoming'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200/60'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('vip')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              statusFilter === 'vip'
                ? 'bg-luxury-gold-600 text-luxury-brown-950 font-bold shadow-xs'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200/60'
            }`}
          >
            ★ VIP & Loyal ({stats.repeatCount})
          </button>
        </div>

        {/* Sort Select */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-luxury-brown-400 font-medium">Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-luxury-brown-200 bg-luxury-beige-50/50 text-luxury-brown-900 focus:outline-hidden focus:ring-1 focus:ring-luxury-gold-500 cursor-pointer"
          >
            <option value="recent">Most Recent Stay</option>
            <option value="stays">Total Stays Count</option>
            <option value="spent">Highest Spend (LTV)</option>
            <option value="name">Guest Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Date-Wise Filter Bar (Row 5: All / Today / Yesterday / Specific Date / This Month / Range) */}
      <div className="bg-white rounded-2xl px-4 py-3 border border-luxury-brown-100 shadow-2xs flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono font-bold text-luxury-brown-600 uppercase mr-1">Date-Wise Filter:</span>
        {([
          ['All', `All (${allGuests.length})`],
          ['Today', 'Today'],
          ['Yesterday', 'Yesterday'],
          ['Date', 'Specific Date'],
          ['This Month', 'This Month'],
          ['Range', 'From → To Range']
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setGuestDateFilterType(key)}
            className={`px-3 py-1.5 rounded-lg border font-bold transition-all cursor-pointer ${
              guestDateFilterType === key
                ? 'bg-luxury-brown-900 text-white border-luxury-brown-900 shadow-2xs'
                : 'bg-white text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-50'
            }`}
          >
            {label}
          </button>
        ))}
        {guestDateFilterType === 'Date' && (
          <input
            type="date"
            value={guestFilterSingleDate}
            onChange={e => setGuestFilterSingleDate(e.target.value)}
            className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs font-bold"
          />
        )}
        {guestDateFilterType === 'Range' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="date"
              value={guestFilterStartDate}
              onChange={e => setGuestFilterStartDate(e.target.value)}
              className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs"
            />
            <span className="text-luxury-brown-500 font-bold">→</span>
            <input
              type="date"
              value={guestFilterEndDate}
              onChange={e => setGuestFilterEndDate(e.target.value)}
              className="px-2.5 py-1 border border-luxury-brown-200 rounded-lg bg-white font-mono text-xs"
            />
          </div>
        )}
      </div>

      {/* Guest Directory List / Table */}
      <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
        {filteredGuests.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-luxury-beige-100 text-luxury-brown-400 flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-serif font-bold text-luxury-brown-950 mb-1">No Guest Records Found</h3>
            <p className="text-sm text-luxury-brown-500 max-w-md mx-auto mb-6">
              {searchQuery ? `No guests match "${searchQuery}". Try searching with a different name or number.` : 'Start registering guest profiles or check-in guests to build your property directory.'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddGuestModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl text-xs transition-all shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Register First Guest
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-luxury-beige-50/80 border-b border-luxury-brown-100 text-[11px] font-bold text-luxury-brown-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Guest Profile</th>
                  <th className="py-3.5 px-4">Contact Info</th>
                  <th className="py-3.5 px-4">Govt ID & City</th>
                  <th className="py-3.5 px-4">Stay Status</th>
                  <th className="py-3.5 px-4">Visits & Spend</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-100 text-xs">
                {filteredGuests.map((guest) => {
                  const initials = String(guest.name || 'Guest')
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map(n => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'G';

                  const cleanPhone = String(guest.mobile || '').replace(/\D/g, '').slice(-10);

                  return (
                    <tr key={guest.id} className="hover:bg-luxury-beige-50/50 transition-colors group">
                      {/* Column 1: Guest Profile */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-xs relative ${
                            guest.isVip || guest.totalStays > 1
                              ? 'bg-gradient-to-br from-amber-500 to-amber-700 text-white'
                              : 'bg-luxury-brown-100 text-luxury-brown-800'
                          }`}>
                            {initials}
                            {(guest.isVip || guest.totalStays > 1) && (
                              <span className="absolute -top-1 -right-1 bg-luxury-gold-400 text-luxury-brown-950 rounded-full p-0.5 shadow-xs" title="VIP Repeat Guest">
                                <Crown className="w-2.5 h-2.5 fill-current" />
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-serif font-bold text-luxury-brown-950 text-sm flex items-center gap-1.5">
                              {guest.name}
                              {guest.isVip && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold border border-amber-300">
                                  VIP
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-luxury-brown-400 flex items-center gap-1.5 mt-0.5">
                              <span>{guest.nationality || 'Indian'}</span>
                              {guest.companyName && (
                                <>
                                  <span>•</span>
                                  <span className="text-luxury-brown-600 font-medium">{guest.companyName}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Contact Info */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <a
                              href={`tel:${guest.mobile}`}
                              className="font-mono text-luxury-brown-900 font-medium hover:text-luxury-gold-600 flex items-center gap-1 transition-colors"
                              title="Call Guest"
                            >
                              <Phone className="w-3 h-3 text-luxury-brown-400" />
                              {guest.mobile}
                            </a>
                            {cleanPhone.length === 10 && (
                              <a
                                href={`https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(guest.name)},%20greetings%20from%20${encodeURIComponent(hotelName)}!`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-all shadow-2xs"
                                title="Chat on WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                          {guest.email ? (
                            <div className="text-[11px] text-luxury-brown-500 flex items-center gap-1 truncate max-w-[180px]">
                              <Mail className="w-3 h-3 text-luxury-brown-400 shrink-0" />
                              <span className="truncate">{guest.email}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-luxury-brown-400 italic">No email saved</span>
                          )}
                        </div>
                      </td>

                      {/* Column 3: Govt ID & City */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            {guest.idVerified ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                <ShieldCheck className="w-3 h-3 text-blue-600" />
                                {guest.aadhaarNumber ? `Aadhaar: •••• ${guest.aadhaarNumber.slice(-4)}` : (guest.passportNumber || 'ID Verified')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                <AlertCircle className="w-3 h-3" />
                                ID Pending
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-luxury-brown-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-luxury-brown-400 shrink-0" />
                            <span>{guest.city ? `${guest.city}${guest.state ? `, ${guest.state}` : ''}` : (guest.address || 'Address unlisted')}</span>
                          </div>
                        </div>
                      </td>

                      {/* Column 4: Stay Status */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div>
                            {guest.currentStatus === 'In-House' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                In-House ({guest.lastRoomNumber || 'Rm'})
                              </span>
                            ) : guest.currentStatus === 'Upcoming' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                                <Clock className="w-3 h-3 text-blue-600" />
                                Upcoming ({guest.lastStayDate || 'Soon'})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                Past Guest
                              </span>
                            )}
                          </div>
                          {guest.lastStayDate && (
                            <div className="text-[10px] text-luxury-brown-400">
                              Last: {guest.lastStayDate} {guest.lastRoomNumber && `(Rm ${guest.lastRoomNumber})`}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Column 5: Visits & Spend */}
                      <td className="py-3.5 px-4">
                        <div>
                          <div className="font-serif font-bold text-luxury-brown-950">
                            ₹{Number(guest.totalSpent || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-luxury-brown-400 flex items-center gap-1 mt-0.5">
                            <span className="font-semibold text-luxury-brown-700">{guest.totalStays} {guest.totalStays === 1 ? 'Stay' : 'Stays'}</span>
                            {guest.pendingBalance > 0 && (
                              <span className="text-rose-600 font-bold ml-1">
                                (Due: ₹{guest.pendingBalance})
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Column 6: Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedGuestForDetails(guest)}
                            className="p-1.5 rounded-lg bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-800 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                            title="View Full Profile & Stay History"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Profile</span>
                          </button>
                          
                          {guest.currentStatus !== 'In-House' && onNavigateToCheckIn && (
                            <button
                              type="button"
                              onClick={() => onNavigateToCheckIn({
                                name: guest.name,
                                mobile: guest.mobile,
                                aadhaar: guest.aadhaarNumber,
                                address: guest.address || guest.city
                              })}
                              className="px-2.5 py-1.5 rounded-lg bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-[11px] transition-all cursor-pointer shadow-xs"
                              title="Quick Walk-In Check-In for this guest"
                            >
                              Check-In
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )}
{/* SUB-TAB 2: GUEST IDENTITY & DOCUMENTS ARCHIVE */}
    </>
  );
};
