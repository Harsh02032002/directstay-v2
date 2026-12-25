import React from 'react';
import { Check, ArrowRight, Star, Quote, Calendar } from 'lucide-react';
import { useFrontWebsite } from '../context';

export const Part4Section: React.FC = () => {
  const {
    systemWebsite,
    setShowDemoModal,
    setConfirmedDemoBooking,
    activeWalkthroughTab,
    setActiveWalkthroughTab,
    visionPillars,
    customSections,
    handleStartOnboard,
  } = useFrontWebsite();
  return (
    <>
<section
        id="vision"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 overflow-hidden"
      >
        <div className="relative max-w-5xl mx-auto">
          <div className="rounded-3xl bg-gradient-to-b from-[#1B120C]/90 via-[#140D09]/95 to-[#0F0A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 sm:p-9 lg:p-10 text-center shadow-[0_18px_45px_rgba(0,0,0,0.55)] relative overflow-hidden">
            {/* Editorial Heading */}
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.18]">
              {systemWebsite.visionTitle || 'Pioneering Commission-Free Hospitality'}
            </h3>

            {/* Vision Statement Quote */}
            <blockquote className="mt-4 text-[#EAE0D3] text-sm sm:text-lg lg:text-xl leading-relaxed font-serif italic max-w-3xl mx-auto">
              &ldquo;{systemWebsite.visionContent || 'Our vision is to bypass middleman OTAs and empower property owners to retain 100% of their profits.'}&rdquo;
            </blockquote>

            {/* Supporting Editorial Pillars */}
            {visionPillars.length > 0 && (
              <div className="mt-6 pt-6 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left sm:text-center">
                {visionPillars.map((vp, idx) => (
                  <div
                    key={vp.id || idx}
                    className={`px-3 py-1 ${idx % 3 === 1 ? 'sm:border-x border-[color:var(--ds-accent-2,#C9A65B)]/15' : ''}`}
                  >
                    <span className="text-xs font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] block">
                      {vp.title}
                    </span>
                    <p className="text-xs text-[#C7B9A5] mt-1">
                      {vp.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
{/* PRODUCT PREVIEW / TESTIMONIALS SECTION (Replaces Empty Testimonials with "See DirectStay PMS in Action") */}
<section
        id="testimonials"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto">
          {systemWebsite.testimonials && systemWebsite.testimonials.length > 0 ? (
            <>
              <div className="max-w-3xl mx-auto text-center space-y-2.5 mb-8 sm:mb-10">
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
                  {systemWebsite.testimonialsHeading || 'Client Success Stories'}
                </h2>
                <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-xl mx-auto font-normal">
                  {systemWebsite.testimonialsSubtitle ||
                    'See how independent properties are thriving after launching DirectStay.'}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6 items-stretch">
                {systemWebsite.testimonials.map((t) => (
                  <div
                    key={t.id}
                    className="group relative rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/45 p-6 sm:p-7 flex flex-col justify-between h-full shadow-[0_14px_35px_rgba(0,0,0,0.45)] transition-all duration-300"
                  >
                    <Quote className="w-8 h-8 text-[#D4AF6A]/15 absolute top-6 right-6 pointer-events-none" />
                    <div className="space-y-3.5 relative z-10">
                      <div className="flex items-center gap-1">
                        {/* Stars only when the client gave a rating (0 = no rating) */}
                        {[...Array(Math.max(0, Math.min(5, Math.round(Number(t.rating) || 0))))].map((_, i) => (
                          <Star key={i} className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] fill-[color:var(--ds-accent-light,#E5C687)]" />
                        ))}
                      </div>
                      <p className="text-[#EAE0D3] text-sm sm:text-base leading-relaxed font-serif italic">
                        &ldquo;{t.content}&rdquo;
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 pt-4 mt-5 relative z-10">
                      <div>
                        <p className="font-serif font-semibold text-[#FAF6F0] text-sm sm:text-base">
                          {t.authorName}
                        </p>
                        <p className="text-xs text-[#D4AF6A] font-mono mt-0.5">
                          {t.hotelName}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-[#B7A691] px-2.5 py-1 rounded-full bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/20">
                        Verified Partner
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-8">
              <div className="max-w-3xl mx-auto text-center space-y-2.5">
                <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
                  Interactive PMS Product Walkthrough
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
                  See DirectStay PMS in Action
                </h2>
                <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-normal">
                  Explore how DirectStay PMS helps hotels manage their daily operations through a single platform.
                </p>
              </div>

              {/* Interactive Product Module Tabs */}
              <div className="flex flex-wrap justify-center gap-2 max-w-full">
                {[
                  { id: 'frontdesk', label: '1. Live Room Matrix & Reservations' },
                  { id: 'checkin', label: '2. Express Check-In & Digital GRC' },
                  { id: 'billing', label: '3. GST Invoicing & Restaurant POS' },
                  { id: 'reports', label: '4. Night Audit, Finance & Police Sarai' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveWalkthroughTab(tab.id as any)}
                    className={`w-full sm:w-auto max-w-full px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-serif font-bold transition-all cursor-pointer border whitespace-normal text-center ${
                      activeWalkthroughTab === tab.id
                        ? 'bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] border-[#FAF6F0]/40 shadow-md'
                        : 'bg-[#18110B] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Genuine PMS Dashboard Preview Frame */}
              <div className="rounded-3xl bg-gradient-to-b from-[#1D140E] via-[#140D09] to-[#0E0906] border border-[color:var(--ds-accent-2,#C9A65B)]/35 p-5 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
                {activeWalkthroughTab === 'frontdesk' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-5 space-y-4">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                        Module 01 • Front-Desk Operations
                      </span>
                      <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                        Real-Time Room Availability &amp; Reservation Calendar
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                        View every room across your property colour-coded by status: Available, Occupied, Reserved, Dirty, or Under Maintenance. Prevent double-bookings and allocate rooms in seconds.
                      </p>
                      <ul className="space-y-2 text-xs text-[#E6DBD0]">
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Date-wise Room Matrix &amp; Group Booking support</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Instant Housekeeping status sync (Clean / Dirty / Inspect)</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Base &amp; Max Occupancy rules with Extra Person tariffs</li>
                      </ul>
                    </div>
                    <div className="lg:col-span-7 rounded-2xl bg-[#0D0906] border border-[color:var(--ds-accent-2,#C9A65B)]/30 p-4 sm:p-5 font-mono text-xs space-y-3">
                      <div className="flex items-center justify-between border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-3">
                        <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">LIVE ROOM INVENTORY BOARD</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">Real-Time Sync Active</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { rm: '101', cat: 'Standard', st: 'Available', col: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' },
                          { rm: '102', cat: 'Deluxe', st: 'Occupied', col: 'border-amber-500/40 bg-amber-950/30 text-amber-300' },
                          { rm: '201', cat: 'Executive', st: 'Reserved', col: 'border-sky-500/40 bg-sky-950/30 text-sky-300' },
                          { rm: '202', cat: 'Suite', st: 'Available', col: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' },
                          { rm: '301', cat: 'Deluxe', st: 'Occupied', col: 'border-amber-500/40 bg-amber-950/30 text-amber-300' },
                          { rm: '302', cat: 'Standard', st: 'Housekeeping', col: 'border-rose-500/40 bg-rose-950/30 text-rose-300' },
                          { rm: '303', cat: 'Executive', st: 'Available', col: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300' },
                          { rm: '401', cat: 'Presidential', st: 'Occupied', col: 'border-amber-500/40 bg-amber-950/30 text-amber-300' }
                        ].map((r) => (
                          <div key={r.rm} className={`rounded-xl border p-3 ${r.col}`}>
                            <div className="font-bold text-sm text-white">Room {r.rm}</div>
                            <div className="text-[10px] opacity-80">{r.cat}</div>
                            <div className="mt-1.5 text-[10px] uppercase font-bold">{r.st}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeWalkthroughTab === 'checkin' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-5 space-y-4">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                        Module 02 • Express Guest Check-In
                      </span>
                      <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                        60-Second Walk-In Check-In &amp; Digital GRC Archival
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                        Capture primary and companion guest details, upload Aadhaar, Passport, or Voter ID proofs, record advance deposits, and print the statutory Guest Registration Card (GRC) in one workflow.
                      </p>
                      <ul className="space-y-2 text-xs text-[#E6DBD0]">
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Aadhaar / Passport front &amp; back document upload</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Companion guest registry for Police Sarai Act compliance</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Multi-room check-in &amp; mid-stay room transfer support</li>
                      </ul>
                    </div>
                    <div className="lg:col-span-7 rounded-2xl bg-[#0D0906] border border-[color:var(--ds-accent-2,#C9A65B)]/30 p-4 sm:p-5 font-mono text-xs space-y-3">
                      <div className="flex items-center justify-between border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-3">
                        <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">DIGITAL GUEST REGISTRATION CARD (GRC)</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[color:var(--ds-accent-2,#C9A65B)]/20 text-[color:var(--ds-accent-light,#E5C687)] text-[10px]">ID Verified</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[#9E8D78] block text-[10px]">GUEST &amp; COMPANION REGISTRY</span>
                          <span className="text-white font-bold">Primary Guest + Secondary Occupants</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[#9E8D78] block text-[10px]">GOVT ID ARCHIVAL</span>
                          <span className="text-emerald-300 font-bold">Aadhaar / Passport / Voter ID Upload</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[#9E8D78] block text-[10px]">ROOM &amp; OCCUPANCY TARIFF</span>
                          <span className="text-white font-bold">Live Room Assignment &amp; Extra Person Rules</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[#9E8D78] block text-[10px]">ADVANCE DEPOSIT LEDGER</span>
                          <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">Cash / UPI / Card / Bank Receipt Sync</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeWalkthroughTab === 'billing' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-5 space-y-4">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                        Module 03 • GST Billing &amp; Restaurant POS
                      </span>
                      <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                        Automated Stay Folios, Room Service POS &amp; GST Tax Invoices
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                        Every restaurant KOT/POS order, laundry charge, extra bed, and water bottle allocation automatically posts to the room folio so checkout billing is 100% accurate.
                      </p>
                      <ul className="space-y-2 text-xs text-[#E6DBD0]">
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Configurable 5% / 12% / 18% CGST &amp; SGST slabs + B2B GSTIN</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Split settlements across Cash, UPI, Card &amp; Bank Transfer</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Instant A4 Tax Invoice &amp; Thermal POS Receipt printing</li>
                      </ul>
                    </div>
                    <div className="lg:col-span-7 rounded-2xl bg-[#0D0906] border border-[color:var(--ds-accent-2,#C9A65B)]/30 p-4 sm:p-5 font-mono text-xs space-y-3">
                      <div className="flex items-center justify-between border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-3">
                        <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">CONSOLIDATED GUEST CHECKOUT FOLIO</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">GST Ready</span>
                      </div>
                      <div className="space-y-2 text-[11px]">
                        <div className="flex justify-between py-1.5 border-b border-white/10"><span>Room Tariff × Stay Duration + Extra Guest Charges</span><span className="text-white font-bold">Auto-Calculated</span></div>
                        <div className="flex justify-between py-1.5 border-b border-white/10"><span>Restaurant POS, Laundry &amp; Room Service Orders</span><span className="text-white font-bold">Live Folio Sync</span></div>
                        <div className="flex justify-between py-1.5 border-b border-white/10"><span>Configurable CGST + SGST (5% / 12% / 18%)</span><span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">GST Compliant</span></div>
                        <div className="flex justify-between py-1.5 text-sm font-bold text-emerald-300"><span>Net Payable Folio Settlement</span><span>A4 &amp; Thermal Print</span></div>
                      </div>
                    </div>
                  </div>
                )}

                {activeWalkthroughTab === 'reports' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-5 space-y-4">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                        Module 04 • Finance Hub &amp; Compliance Reports
                      </span>
                      <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                        Date-to-Date Financial Ledgers, Night Audit &amp; Form &lsquo;C&rsquo; Sarai Register
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                        Export exact Date-to-Date CSV/Excel statements for Daily Cash Handover, Night Audit, Pending Receivables, GSTR-1 Tax Slabs, Expense Vouchers, and Police Sarai compliance.
                      </p>
                      <ul className="space-y-2 text-xs text-[#E6DBD0]">
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> Custom From-Date to To-Date Excel/CSV &amp; PDF exports</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> 10-Module Finance Hub (Cash/Bank, Petty Cash, Vouchers, Vendors)</li>
                        <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)]" /> One-click Police Sarai Act &amp; Form &lsquo;C&rsquo; guest register</li>
                      </ul>
                    </div>
                    <div className="lg:col-span-7 rounded-2xl bg-[#0D0906] border border-[color:var(--ds-accent-2,#C9A65B)]/30 p-4 sm:p-5 font-mono text-xs space-y-3">
                      <div className="flex items-center justify-between border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-3">
                        <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">OWNER FINANCIAL &amp; AUDIT CONSOLE</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[color:var(--ds-accent-2,#C9A65B)]/20 text-[color:var(--ds-accent-light,#E5C687)] text-[10px]">Date-to-Date CSV Export</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10"><span className="text-[#9E8D78] block text-[10px]">DAILY CASH DRAWER</span><span className="text-emerald-300 font-bold">Reconciled ✓</span></div>
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10"><span className="text-[#9E8D78] block text-[10px]">GSTR-1 TAX LEDGER</span><span className="text-white font-bold">5% &amp; 18% Slabs</span></div>
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10"><span className="text-[#9E8D78] block text-[10px]">POLICE SARAI LOG</span><span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">Form &lsquo;C&rsquo; Ready</span></div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 pt-5 border-t border-[color:var(--ds-accent-2,#C9A65B)]/20 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#C7B9A5]">
                    Ready to test all modules with your own hotel rooms? Start your 7-day free trial with zero upfront cost.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleStartOnboard('Trial')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E2C281] via-[#D4AF6A] to-[#C29849] text-[#140D08] font-bold text-xs tracking-wide shadow-md hover:brightness-105 transition-all cursor-pointer"
                    >
                      <span>Start Your 7-Day Free Trial</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmedDemoBooking(null);
                        setShowDemoModal(true);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#241911] hover:bg-[#2F2016] text-[#EAE0D3] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-xs font-medium transition-all cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[color:var(--ds-accent-light,#E5C687)]" />
                      <span>Book a Free Demo</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
{/* DYNAMIC CUSTOM SECTIONS ADDED VIA SUPER ADMIN WEBSITE CMS */}
{customSections.map((sec, secIdx) => (
        <section
          key={sec.id || secIdx}
          id={`custom-section-${sec.id || secIdx}`}
          className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0B0705] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
        >
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="max-w-3xl mx-auto text-center space-y-2.5">
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
                {sec.heading}
              </h3>
              {sec.subtitle && (
                <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-normal">
                  {sec.subtitle}
                </p>
              )}
            </div>

            {sec.items && sec.items.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
                {sec.items.map((item, iIdx) => (
                  <div
                    key={item.id || iIdx}
                    className="group relative h-full flex flex-col justify-between bg-gradient-to-b from-[#1B130C]/95 to-[#120C07]/95 border border-[color:var(--ds-accent-2,#C5A059)]/25 hover:border-[#DFBD78]/60 rounded-2xl p-6 sm:p-7 shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300"
                  >
                    <div className="space-y-3">
                      {item.badgeText && (
                        <span className="inline-block text-[10px] font-mono uppercase tracking-[0.15em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-2.5 py-0.5 rounded-full">
                          {item.badgeText}
                        </span>
                      )}
                      <h3 className="text-lg sm:text-xl font-serif font-bold text-[#FAF6F0] tracking-tight group-hover:text-[#F2D69B] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-[#D8CBB8]/80 text-xs sm:text-sm leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {item.bullets && item.bullets.length > 0 && (
                      <div className="pt-4 mt-5 border-t border-[color:var(--ds-accent-2,#C5A059)]/15 space-y-2 text-xs text-[#C8B8A4] font-medium">
                        {item.bullets.map((bp, bpIdx) => (
                          <div key={bpIdx} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full bg-[color:var(--ds-accent-2,#C5A059)]/15 border border-[color:var(--ds-accent-2,#C5A059)]/45 flex items-center justify-center text-[#DFBD78] shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                            </span>
                            <span>{bp}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ))}
{/* CONTACT US SECTION */}
    </>
  );
};
