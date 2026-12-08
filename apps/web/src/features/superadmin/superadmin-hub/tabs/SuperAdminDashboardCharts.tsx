import React from 'react';
import { TrendingUp, ShieldAlert, Layers, DollarSign, Building, CheckCircle, AlertCircle, CreditCard, Clock, Eye } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminDashboardCharts: React.FC<any> = () => {
  const {
    hotels,
    setActiveSubTab,
    hoveredRevenueIndex,
    setHoveredRevenueIndex,
    hoveredRegIndex,
    setHoveredRegIndex,
    setHotelFilter,
    setViewingHotel,
    getHotelStatus,
    handleUpdateStatus,
    handleApproveAllPending,
    totalHotelsCount,
    activeHotelsCount,
    pendingApprovalsCount,
    freeTrialCount,
    membershipExpiringCount,
    expiredCount,
    monthlyRevenueSum,
    totalRevenueSum,
    totalPackagesSold,
    distTrial,
    distMonthly,
    distHalfYearly,
    distYearly,
  } = useSuperAdminHub();
  return (
    <>
            {/* 3x3 Grid of 9 KPI Cards (1-row horizontal swipeable on mobile) */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5 ds-mobile-kpi-row">
              {/* Card 1: Total Hotels */}
              <div
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('All'); }}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-luxury-gold-500/40 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Total Hotels</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-luxury-brown-950">{totalHotelsCount}</span>
                    <span className="text-[10px] text-luxury-brown-500 font-mono font-bold group-hover:text-luxury-gold-600 transition-colors">Properties →</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Onboarded in core SaaS network</p>
                </div>
                <div className="p-3.5 bg-luxury-gold-500/10 text-luxury-gold-600 rounded-2xl group-hover:scale-105 transition-transform">
                  <Building className="w-6 h-6" />
                </div>
              </div>

              {/* Card 2: Active Hotels */}
              <div
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('Active'); }}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-emerald-500/30 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Active Hotels</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-emerald-600">{activeHotelsCount}</span>
                    <span className="text-[10px] text-emerald-600 font-mono font-bold">Approved →</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Running live PMS operations</p>
                </div>
                <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:scale-105 transition-transform">
                  <CheckCircle className="w-6 h-6" />
                </div>
              </div>

              {/* Card 3: Pending Approvals */}
              <div 
                onClick={() => {
                  setActiveSubTab('hotels');
                  setHotelFilter('Pending');
                }}
                className="bg-gradient-to-br from-amber-50/80 to-white border-2 border-amber-300 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-amber-500 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-amber-900 block">Pending Approvals</span>
                    {pendingApprovalsCount > 0 && (
                      <span className="px-2 py-0.5 bg-amber-500 text-white font-mono text-[9px] font-bold rounded-full animate-pulse">
                        ACTION NEEDED
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-amber-700">{pendingApprovalsCount}</span>
                    <span className="text-xs text-amber-800 font-bold underline group-hover:text-amber-950">
                      Review Queue →
                    </span>
                  </div>
                  <p className="text-[10px] text-amber-700 font-mono">Click to review & direct approve</p>
                </div>
                <div className="p-3.5 bg-amber-500 text-white rounded-2xl shadow-sm group-hover:scale-105 transition-transform">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              {/* Card 4: Free Trial Hotels */}
              <div
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('Trial'); }}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-sky-500/30 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Free Trial Hotels</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-sky-600">{freeTrialCount}</span>
                    <span className="text-[10px] text-sky-600 font-mono font-bold">7-Day Trial →</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Evaluating platform features</p>
                </div>
                <div className="p-3.5 bg-sky-50 text-sky-600 rounded-2xl group-hover:scale-105 transition-transform">
                  <Layers className="w-6 h-6" />
                </div>
              </div>

              {/* Card 5: Membership Expiring in 7 Days */}
              <div
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('Expiring'); }}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-rose-500/30 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Expiring in 7 Days</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-rose-500">{membershipExpiringCount}</span>
                    <span className="text-[10px] text-rose-500 font-mono font-bold">
                      {membershipExpiringCount > 0 ? 'Action Needed →' : 'None Due'}
                    </span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Upcoming renewal window</p>
                </div>
                <div className="p-3.5 bg-rose-50 text-rose-500 rounded-2xl group-hover:scale-105 transition-transform">
                  <AlertCircle className="w-6 h-6" />
                </div>
              </div>

              {/* Card 6: Expired Memberships */}
              <div
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('Expired'); }}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-gray-500/30 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Expired Memberships</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-gray-700">{expiredCount}</span>
                    <span className="text-[10px] text-gray-500 font-mono font-bold">Lapsed →</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Restricted feature access</p>
                </div>
                <div className="p-3.5 bg-gray-50 text-gray-500 rounded-2xl group-hover:scale-105 transition-transform">
                  <ShieldAlert className="w-6 h-6" />
                </div>
              </div>

              {/* Card 7: Monthly SaaS Revenue */}
              <div className="bg-gradient-to-br from-white to-emerald-50/20 border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-emerald-500/40 transition-all duration-300">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-emerald-800 block">Monthly SaaS Revenue</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-serif font-bold text-luxury-brown-950">₹{monthlyRevenueSum.toLocaleString()}</span>
                    <span className="text-[10px] text-emerald-600 font-mono font-bold">/mo MRR</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-500 font-mono">Dynamic recurring contribution</p>
                </div>
                <div className="p-3.5 bg-emerald-500/10 text-emerald-600 rounded-2xl">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </div>

              {/* Card 8: Total SaaS Revenue */}
              <div className="bg-gradient-to-br from-white to-luxury-beige-100/20 border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-luxury-gold-500/40 transition-all duration-300">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-800 block">Total SaaS Revenue</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-serif font-bold text-luxury-brown-950">₹{totalRevenueSum.toLocaleString()}</span>
                    <span className="text-[10px] text-luxury-gold-600 font-mono font-bold">LTV Gross</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-500 font-mono">All-time package fees settled</p>
                </div>
                <div className="p-3.5 bg-luxury-gold-500/10 text-luxury-gold-600 rounded-2xl">
                  <DollarSign className="w-6 h-6" />
                </div>
              </div>

              {/* Card 9: Total Packages Sold */}
              <div
                onClick={() => setActiveSubTab('packages')}
                className="bg-white border border-luxury-brown-100 rounded-2xl p-6 flex items-center justify-between shadow-2xs hover:border-purple-500/30 hover:shadow-md transition-all duration-300 cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Total Packages Sold</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-serif font-bold text-purple-600">{totalPackagesSold}</span>
                    <span className="text-[10px] text-purple-600 font-mono font-bold">Contracts →</span>
                  </div>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Non-Trial subscriptions active</p>
                </div>
                <div className="p-3.5 bg-purple-50 text-purple-600 rounded-2xl group-hover:scale-105 transition-transform">
                  <CreditCard className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Pending Hotel Approval Direct Action Section */}
            <div className="bg-gradient-to-r from-amber-500/10 via-amber-100/50 to-emerald-500/10 border-2 border-amber-300 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-amber-200/80 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-amber-500 text-white rounded-2xl shadow-sm shrink-0">
                    <Clock className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-base font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                      Pending Hotel Registration Requests
                      <span className="px-2.5 py-0.5 bg-amber-500 text-white text-xs font-mono font-bold rounded-full">
                        {pendingApprovalsCount} Pending
                      </span>
                    </h3>
                    <p className="text-xs text-luxury-brown-600 mt-0.5">
                      Review newly onboarded hotel properties and grant immediate live platform access with 1-click Direct Approve.
                    </p>
                  </div>
                </div>

                {pendingApprovalsCount > 0 && (
                  <button
                    onClick={handleApproveAllPending}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer hover:scale-102 shrink-0"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Direct Approve All ({pendingApprovalsCount})</span>
                  </button>
                )}
              </div>

              {pendingApprovalsCount === 0 ? (
                <div className="p-6 bg-white/80 rounded-2xl text-center text-xs font-mono text-emerald-800 font-bold border border-emerald-200 flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>All hotel registration requests are currently approved! No pending approvals.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {hotels.filter(h => getHotelStatus(h) === 'Pending').map(pendingHotel => (
                    <div key={pendingHotel.id} className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs space-y-3 flex flex-col justify-between hover:border-amber-400 transition-all">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img src={pendingHotel.logoUrl} alt={pendingHotel.name} className="w-8 h-8 rounded-lg object-cover border border-amber-200 shrink-0" />
                            <div className="truncate">
                              <h4 className="font-serif font-bold text-xs text-luxury-brown-950 truncate" title={pendingHotel.name}>{pendingHotel.name}</h4>
                              <p className="font-mono text-[9px] text-luxury-brown-500">ID: {pendingHotel.id}</p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 font-mono text-[9px] font-bold rounded-md shrink-0">
                            PENDING
                          </span>
                        </div>

                        <div className="text-[11px] font-mono space-y-1 bg-luxury-beige-50/60 p-2.5 rounded-xl border border-luxury-brown-100">
                          {pendingHotel.parentHotelId && (
                            <div className="text-indigo-700 font-bold">
                              Extra property of {pendingHotel.parentHotelName || pendingHotel.parentHotelId}
                            </div>
                          )}
                          {pendingHotel.address && (
                            <div><span className="text-luxury-brown-500">Address:</span> <span className="text-luxury-brown-900">{pendingHotel.address}</span></div>
                          )}
                          <div><span className="text-luxury-brown-500">Owner:</span> <strong className="text-luxury-brown-900">{pendingHotel.ownerName || 'N/A'}</strong></div>
                          <div><span className="text-luxury-brown-500">Phone:</span> <span className="text-luxury-brown-900">{pendingHotel.phoneNumber || 'N/A'}</span></div>
                          <div><span className="text-luxury-brown-500">Email:</span> <span className="text-luxury-brown-900 truncate block">{pendingHotel.emailAddress || 'N/A'}</span></div>
                          <div><span className="text-luxury-brown-500">Plan:</span> <span className="font-bold text-luxury-gold-700">{pendingHotel.subscriptionPlan || 'Trial'}</span></div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleUpdateStatus(pendingHotel.id, 'Approved')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer hover:scale-102"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Direct Approve</span>
                        </button>
                        <button
                          onClick={() => setViewingHotel(pendingHotel)}
                          className="p-2 border border-luxury-brown-200 hover:bg-luxury-beige-100 rounded-xl text-luxury-brown-700 transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Chart 1: Monthly SaaS Revenue SVG */}
              <div className="bg-white border border-luxury-brown-100 p-6 rounded-3xl shadow-xs space-y-4 relative">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Monthly SaaS Revenue Trend</h3>
                    <p className="text-[10px] text-luxury-brown-400 font-mono">Past 6 Months Area Projection</p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md font-sans">MRR Growth: +197%</span>
                </div>

                {/* SVG Area/Line Chart */}
                <div className="relative pt-4 h-52">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 500 160" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="revenue-area-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#C5A059" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#C5A059" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Gridlines */}
                    <line x1="0" y1="40" x2="500" y2="40" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="0" y1="80" x2="500" y2="80" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="0" y1="120" x2="500" y2="120" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />

                    {/* Area path */}
                    <path 
                      d="M 0 130 Q 50 125, 100 120 T 200 120 T 300 90 T 400 45 T 500 20 L 500 150 L 0 150 Z" 
                      fill="url(#revenue-area-grad)" 
                    />

                    {/* Line path */}
                    <path 
                      d="M 0 130 Q 50 125, 100 120 T 200 120 T 300 90 T 400 45 T 500 20" 
                      fill="none" 
                      stroke="#C5A059" 
                      strokeWidth="3.5" 
                      strokeLinecap="round"
                    />

                    {/* Interactive dots */}
                    {[
                      { x: 0, y: 130, val: '₹14,000', m: 'Feb 2026' },
                      { x: 100, y: 120, val: '₹15,899', m: 'Mar 2026' },
                      { x: 200, y: 120, val: '₹15,899', m: 'Apr 2026' },
                      { x: 300, y: 90, val: '₹23,898', m: 'May 2026' },
                      { x: 400, y: 45, val: '₹37,898', m: 'Jun 2026' },
                      { x: 500, y: 20, val: `₹${totalRevenueSum.toLocaleString()}`, m: 'Jul 2026 (Live)' }
                    ].map((pt, i) => (
                      <g key={i}>
                        <circle 
                          cx={pt.x} 
                          cy={pt.y} 
                          r={hoveredRevenueIndex === i ? "7" : "4.5"} 
                          fill="#C5A059" 
                          stroke="#ffffff" 
                          strokeWidth="2" 
                          className="cursor-pointer transition-all duration-150"
                          onMouseEnter={() => setHoveredRevenueIndex(i)}
                          onMouseLeave={() => setHoveredRevenueIndex(null)}
                        />
                        {hoveredRevenueIndex === i && (
                          <circle cx={pt.x} cy={pt.y} r="14" fill="#C5A059" opacity="0.15" />
                        )}
                      </g>
                    ))}
                  </svg>
                  
                  {/* Tooltip Popup */}
                  {hoveredRevenueIndex !== null && (() => {
                    const dataPoints = [
                      { val: '₹14,000', m: 'Feb 2026', desc: 'Yearly subscription bought' },
                      { val: '₹15,899', m: 'Mar 2026', desc: '+1 Pro Monthly package' },
                      { val: '₹15,899', m: 'Apr 2026', desc: 'Stable recurring base' },
                      { val: '₹23,898', m: 'May 2026', desc: '+1 Half-Yearly package' },
                      { val: '₹37,898', m: 'Jun 2026', desc: '+1 Yearly upgrade' },
                      { val: `₹${totalRevenueSum.toLocaleString()}`, m: 'Jul 2026 (Live)', desc: 'Current settled SaaS billing' }
                    ];
                    const activePoint = dataPoints[hoveredRevenueIndex];
                    return (
                      <div className="absolute top-0 right-4 bg-luxury-brown-950 text-white p-3 rounded-xl border border-luxury-gold-500/20 shadow-md text-xs z-20 w-44 animate-fade-in pointer-events-none">
                        <span className="font-mono text-[9px] text-luxury-gold-400 block uppercase font-bold">{activePoint.m}</span>
                        <span className="text-sm font-bold block mt-0.5">{activePoint.val}</span>
                        <span className="text-[9px] text-luxury-brown-200 block leading-tight mt-1">{activePoint.desc}</span>
                      </div>
                    );
                  })()}
                </div>

                {/* X Axis Labels */}
                <div className="flex justify-between text-[10px] font-mono text-luxury-brown-400 pt-1 px-1 border-t border-luxury-brown-50">
                  <span>Feb</span>
                  <span>Mar</span>
                  <span>Apr</span>
                  <span>May</span>
                  <span>Jun</span>
                  <span>Jul</span>
                </div>
              </div>

              {/* Chart 2: New Hotel Registrations SVG Bar */}
              <div className="bg-white border border-luxury-brown-100 p-6 rounded-2xl shadow-2xs space-y-4 relative">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-serif font-bold text-luxury-brown-950">New Hotel Registrations</h3>
                    <p className="text-[10px] text-luxury-brown-400 font-mono">Monthly Signup Trends</p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-md font-sans">
                    Total Clients: {totalHotelsCount}
                  </span>
                </div>

                {/* SVG Bar Chart */}
                <div className="relative pt-4 h-52">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 500 160" preserveAspectRatio="none">
                    {/* Gridlines */}
                    <line x1="0" y1="40" x2="500" y2="40" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="0" y1="80" x2="500" y2="80" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="0" y1="120" x2="500" y2="120" stroke="#f5ede0" strokeWidth="1" strokeDasharray="4 4" />

                    {/* Bars: Feb(1), Mar(1), Apr(2), May(1), Jun(1), Jul(2) */}
                    {[
                      { x: 30, h: 50, val: '1 Registration', m: 'February 2026', desc: 'Grand Pavilion setup' },
                      { x: 110, h: 50, val: '1 Registration', m: 'March 2026', desc: 'Organic web referral' },
                      { x: 190, h: 100, val: '2 Registrations', m: 'April 2026', desc: 'Toshali Sands + Chilika Lake' },
                      { x: 270, h: 50, val: '1 Registration', m: 'May 2026', desc: 'Mayfair Beach signup' },
                      { x: 350, h: 50, val: '1 Registration', m: 'June 2026', desc: 'Blue Bayou onboarding' },
                      { x: 430, h: 100, val: '2 Registrations', m: 'July 2026 (Live)', desc: 'Swosti Premium + Coco Palms' }
                    ].map((bar, i) => (
                      <g key={i}>
                        <rect 
                          x={bar.x} 
                          y={150 - bar.h} 
                          width="40" 
                          height={bar.h} 
                          rx="6" 
                          ry="6"
                          fill={hoveredRegIndex === i ? "#C5A059" : "#dfd1b8"}
                          className="cursor-pointer transition-colors duration-150"
                          onMouseEnter={() => setHoveredRegIndex(i)}
                          onMouseLeave={() => setHoveredRegIndex(null)}
                        />
                      </g>
                    ))}
                  </svg>

                  {/* Bar Chart Tooltip */}
                  {hoveredRegIndex !== null && (() => {
                    const barPoints = [
                      { x: 30, val: '1 Registration', m: 'February 2026', desc: 'Grand Pavilion setup' },
                      { x: 110, val: '1 Registration', m: 'March 2026', desc: 'Organic web referral' },
                      { x: 190, val: '2 Registrations', m: 'April 2026', desc: 'Toshali Sands + Chilika Lake' },
                      { x: 270, val: '1 Registration', m: 'May 2026', desc: 'Mayfair Beach signup' },
                      { x: 350, val: '1 Registration', m: 'June 2026', desc: 'Blue Bayou onboarding' },
                      { x: 430, val: '2 Registrations', m: 'July 2026 (Live)', desc: 'Swosti Premium + Coco Palms' }
                    ];
                    const activeBar = barPoints[hoveredRegIndex];
                    return (
                      <div className="absolute top-0 right-4 bg-luxury-brown-950 text-white p-3 rounded-xl border border-luxury-gold-500/20 shadow-md text-xs z-20 w-44 animate-fade-in pointer-events-none">
                        <span className="font-mono text-[9px] text-luxury-gold-400 block uppercase font-bold">{activeBar.m}</span>
                        <span className="text-sm font-bold block mt-0.5">{activeBar.val}</span>
                        <span className="text-[9px] text-luxury-brown-200 block leading-tight mt-1">{activeBar.desc}</span>
                      </div>
                    );
                  })()}
                </div>

                {/* X Axis Labels */}
                <div className="flex justify-between text-[10px] font-mono text-luxury-brown-400 pt-1 px-1 border-t border-luxury-brown-50">
                  <span className="w-12 text-center ml-2">Feb</span>
                  <span className="w-12 text-center">Mar</span>
                  <span className="w-12 text-center">Apr</span>
                  <span className="w-12 text-center">May</span>
                  <span className="w-12 text-center">Jun</span>
                  <span className="w-12 text-center mr-2">Jul</span>
                </div>
              </div>

              {/* Chart 3: Package Distribution */}
              <div className="bg-white border border-luxury-brown-100 p-6 rounded-2xl shadow-2xs space-y-5">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">SaaS Package Distribution</h3>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Client Billing Plan Breakdown</p>
                </div>

                <div className="space-y-4 pt-1">
                  {/* Free Trial Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-sky-700">Free Trial Packages</span>
                      <span className="font-mono font-bold text-sky-800">{distTrial} Hotels ({Math.round((distTrial / Math.max(1, totalHotelsCount)) * 100)}%)</span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-sky-500 transition-all duration-500" style={{ width: `${(distTrial / Math.max(1, totalHotelsCount)) * 100}%` }} />
                    </div>
                  </div>

                  {/* Monthly Pro Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-emerald-700">Pro Monthly Plan (₹1,899/mo)</span>
                      <span className="font-mono font-bold text-emerald-800">{distMonthly} Hotels ({Math.round((distMonthly / Math.max(1, totalHotelsCount)) * 100)}%)</span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${(distMonthly / Math.max(1, totalHotelsCount)) * 100}%` }} />
                    </div>
                  </div>

                  {/* Half-Yearly Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-indigo-700">6-Month Package (₹7,999)</span>
                      <span className="font-mono font-bold text-indigo-800">{distHalfYearly} Hotel ({Math.round((distHalfYearly / Math.max(1, totalHotelsCount)) * 100)}%)</span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${(distHalfYearly / Math.max(1, totalHotelsCount)) * 100}%` }} />
                    </div>
                  </div>

                  {/* Yearly Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-luxury-gold-700 font-serif">Enterprise Yearly (₹14,000)</span>
                      <span className="font-mono font-bold text-luxury-gold-800">{distYearly} Hotels ({Math.round((distYearly / Math.max(1, totalHotelsCount)) * 100)}%)</span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-luxury-gold-500 transition-all duration-500" style={{ width: `${(distYearly / Math.max(1, totalHotelsCount)) * 100}%` }} />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-luxury-brown-50 flex gap-4 text-[10px] font-mono text-luxury-brown-500 justify-center">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-sky-500 rounded-full inline-block" /> Trial</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block" /> Monthly</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-indigo-500 rounded-full inline-block" /> 6-Month</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-luxury-gold-500 rounded-full inline-block" /> Yearly</span>
                </div>
              </div>

              {/* Chart 4: Active vs Expired Hotels */}
              <div className="bg-white border border-luxury-brown-100 p-6 rounded-2xl shadow-2xs space-y-5">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Active vs Expired Hotels</h3>
                  <p className="text-[10px] text-luxury-brown-400 font-mono">Tenant Status Allocation Meter</p>
                </div>

                <div className="flex items-center justify-around py-2">
                  <div className="relative w-32 h-32 flex items-center justify-center">
                    <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#f5ede0" strokeWidth="8" />
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#10b981" strokeWidth="8" 
                        strokeDasharray={`${2 * Math.PI * 54}`} 
                        strokeDashoffset={`${2 * Math.PI * 54 * (1 - activeHotelsCount / Math.max(1, totalHotelsCount))}`} 
                        strokeLinecap="round"
                      />
                    </svg>

                    <svg className="absolute inset-0 w-full h-full transform -rotate-90 scale-75 origin-center">
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#f5ede0" strokeWidth="10" />
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#6b7280" strokeWidth="10" 
                        strokeDasharray={`${2 * Math.PI * 54}`} 
                        strokeDashoffset={`${2 * Math.PI * 54 * (1 - expiredCount / Math.max(1, totalHotelsCount))}`} 
                        strokeLinecap="round"
                      />
                    </svg>

                    <svg className="absolute inset-0 w-full h-full transform -rotate-90 scale-50 origin-center">
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#f5ede0" strokeWidth="12" />
                      <circle cx="64" cy="64" r="54" fill="transparent" stroke="#f59e0b" strokeWidth="12" 
                        strokeDasharray={`${2 * Math.PI * 54}`} 
                        strokeDashoffset={`${2 * Math.PI * 54 * (1 - pendingApprovalsCount / Math.max(1, totalHotelsCount))}`} 
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="text-center space-y-0.5 z-10">
                      <span className="text-xl font-serif font-black text-luxury-brown-950 block">{Math.round((activeHotelsCount / Math.max(1, totalHotelsCount)) * 100)}%</span>
                      <span className="text-[9px] font-mono font-bold text-emerald-600 uppercase tracking-wider block">Active Rate</span>
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    <div className="flex items-start gap-2 text-xs">
                      <div className="w-3 h-3 bg-emerald-500 rounded-full mt-0.5" />
                      <div>
                        <span className="font-bold text-luxury-brown-900 block">Active Hotels</span>
                        <span className="text-[10px] text-luxury-brown-400 font-mono">{activeHotelsCount} Properties ({Math.round((activeHotelsCount/Math.max(1, totalHotelsCount))*100)}%)</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 text-xs">
                      <div className="w-3 h-3 bg-gray-500 rounded-full mt-0.5" />
                      <div>
                        <span className="font-bold text-luxury-brown-900 block">Expired Memberships</span>
                        <span className="text-[10px] text-luxury-brown-400 font-mono">{expiredCount} Properties ({Math.round((expiredCount/Math.max(1, totalHotelsCount))*100)}%)</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 text-xs">
                      <div className="w-3 h-3 bg-amber-500 rounded-full mt-0.5" />
                      <div>
                        <span className="font-bold text-luxury-brown-900 block">Pending Approvals</span>
                        <span className="text-[10px] text-luxury-brown-400 font-mono">{pendingApprovalsCount} Properties ({Math.round((pendingApprovalsCount/Math.max(1, totalHotelsCount))*100)}%)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

    </>
  );
};
