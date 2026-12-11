import React from 'react';
import { Building, ShieldCheck, CreditCard, Hotel, LogIn, ArrowRight, Phone, Calendar, Home } from 'lucide-react';
import { PublicSeoPageKey } from '../../seoManager';
import { MobileSwipeGallery, DEFAULT_LEGAL_PAGES } from '../shared';
import { useFrontWebsitePrototype } from '../context';

export const Part1Section: React.FC = () => {
  const {
    onNavigateToLogin,
    systemWebsite,
    activeSeoPage,
    setShowDemoModal,
    isMainSixSectionPage,
    navigateSeo,
    navigateToSeoRoute,
    formattedSupportPhone,
    publishedBlogs,
    handleStartOnboard,
    currentSeoMeta,
  } = useFrontWebsitePrototype();
  return (
    <>
{/* HEADER NAVBAR (Fixed at Top Across All Sections — Extreme Left Logo, Center Nav, Extreme Right Sign In) */}
<header className="fixed top-0 left-0 right-0 w-full max-w-[100vw] z-50 bg-[#120A06]/90 backdrop-blur-md border-b border-[color:var(--ds-accent-2,#C5A059)]/20 shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
        <div className="w-full px-3 sm:px-4 lg:px-6 h-16 relative flex items-center justify-between gap-2">
          {/* EXTREME LEFT: Brand Identity */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateSeo('home');
            }}
            className="shrink-0 flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFBD78] rounded-xl text-left cursor-pointer"
          >
            {systemWebsite.logoUrl ? (
              <img
                src={systemWebsite.logoUrl}
                alt="DirectStay Hotel Management Software Logo"
                width={40}
                height={40}
                loading="eager"
                decoding="async"
                className="w-8 h-8 sm:w-10 sm:h-10 object-cover rounded-xl border border-[#DFBD78]/40 shadow-md shrink-0"
              />
            ) : (
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-b from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B68D43] rounded-xl flex items-center justify-center text-[#140C07] shadow-md border border-[#F5DFA3]/40 shrink-0">
                <Hotel className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
              </div>
            )}
            <div className="leading-tight min-w-0 overflow-hidden">
              <span className="text-[7.5px] sm:text-[9px] uppercase font-mono tracking-[0.06em] sm:tracking-[0.2em] text-[#C8A45D] font-semibold block truncate">
                {systemWebsite.brandTagline || 'Hotel PMS & Booking SaaS'}
              </span>
              <span className="text-[15px] sm:text-xl font-serif font-bold text-[#FAF6F0] tracking-tight block group-hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors truncate">
                {systemWebsite.businessName || 'DirectStay'}
              </span>
            </div>
          </a>

          {/* CENTER: SEO Navigation Links (Desktop Only — Home, Features, Pricing, About, Contact) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center justify-center gap-7 text-[13.5px] font-medium text-[#EFE6DA] lg:absolute lg:left-1/2 lg:-translate-x-1/2"
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('home', 'hero');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'home' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              Home
            </a>
            <a
              href="/features/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('features', 'features');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'features' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              Features
            </a>
            <a
              href="/pricing/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('pricing', 'pricing');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'pricing' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              Pricing
            </a>
            <a
              href="/about/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('about', 'about');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'about' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              About
            </a>
            {publishedBlogs.length > 0 && (
              <a
                href="/blog/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('blog');
                }}
                className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                  activeSeoPage === 'blog' || activeSeoPage === 'blog-article' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
                }`}
              >
                Blog
              </a>
            )}
            <a
              href="/contact/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('contact', 'contact');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'contact' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              Contact
            </a>
          </nav>

          {/* EXTREME RIGHT: Sign In Button ONLY */}
          <div className="ml-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-[11.5px] sm:text-[13px] font-semibold text-[#F5EFE6] hover:text-[#140C07] bg-[#1A120C]/90 hover:bg-gradient-to-r hover:from-[color:var(--ds-accent-light,#E5C687)] hover:to-[#C89D52] border border-[color:var(--ds-accent-2,#C5A059)]/55 hover:border-[#FAF6F0]/60 px-3.5 sm:px-4 py-2 rounded-xl shadow-md transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFBD78]"
            >
              <LogIn className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0" />
              <span className="whitespace-nowrap">Sign In</span>
            </button>
          </div>
        </div>
      </header>
{/* MOBILE BOTTOM NAVIGATION BAR (Home, Features, Pricing, About, Contact) */}
<nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0F0906]/95 backdrop-blur-xl border-t border-[color:var(--ds-accent-2,#C5A059)]/35 shadow-[0_-8px_30px_rgba(0,0,0,0.75)] px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { key: 'home' as PublicSeoPageKey, sec: 'hero', label: 'Home', icon: Home },
            { key: 'features' as PublicSeoPageKey, sec: 'features', label: 'Features', icon: Building },
            { key: 'pricing' as PublicSeoPageKey, sec: 'pricing', label: 'Pricing', icon: CreditCard },
            { key: 'about' as PublicSeoPageKey, sec: 'about', label: 'About', icon: ShieldCheck },
            { key: 'contact' as PublicSeoPageKey, sec: 'contact', label: 'Contact', icon: Phone }
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeSeoPage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateSeo(item.key, item.sec)}
                className={`relative flex-1 min-w-0 py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-b from-[#2A1D12] to-[#1A120B] text-[color:var(--ds-accent-light,#E5C687)] border border-[color:var(--ds-accent-2,#C5A059)]/50 shadow-sm'
                    : 'text-[#C8B9A6] hover:text-[#FAF6F0]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full bg-[color:var(--ds-accent-light,#E5C687)]" />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[color:var(--ds-accent-light,#E5C687)]' : 'text-[#A89882]'}`} />
                <span className="text-[9px] font-mono font-semibold tracking-tight truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
{/* DEDICATED INNER SEO PAGE HERO + BREADCRUMBS (Only on standalone inner routes like /gallery/, /hotel-reservation-software/, /hotel-billing-software/, /free-trial/, or legal pages) */}
{!isMainSixSectionPage && activeSeoPage !== 'blog-article' && (
        <section className="pt-24 pb-12 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#17100B] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-b border-[color:var(--ds-accent-2,#C5A059)]/25">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono text-[#C8B9A6]">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('home', 'hero');
                }}
                className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors"
              >
                Home
              </a>
              <span>/</span>
              <span className="text-[color:var(--ds-accent-light,#E5C687)] font-semibold" aria-current="page">
                {currentSeoMeta.breadcrumbLabel}
              </span>
            </nav>

            <div className="w-full min-w-0 max-w-3xl space-y-4">
              <div className="inline-flex items-center max-w-full px-3 py-1 rounded-2xl sm:rounded-full bg-[#241911] border border-[color:var(--ds-accent-2,#C5A059)]/40 text-[color:var(--ds-accent-light,#E5C687)] text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.08em] sm:tracking-[0.18em] font-semibold whitespace-normal break-words">
                {currentSeoMeta.primaryKeyword} • DirectStay PMS
              </div>

              {/* Exactly ONE Primary H1 per page */}
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-serif font-bold text-[#FAF6F0] tracking-tight leading-[1.15] break-words">
                {currentSeoMeta.h1}
              </h1>

              <p className="text-sm sm:text-base text-[#DED2C2] leading-relaxed break-words">
                {currentSeoMeta.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDemoModal(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#E2C280] via-[#D2AC64] to-[#B88E44] hover:from-[#EAD092] hover:to-[#C69C52] text-[#140C07] font-serif font-bold text-xs sm:text-sm px-5 sm:px-6 py-3 rounded-xl shadow-lg cursor-pointer"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Book a Free Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateSeo('home', 'hero')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1D140E] hover:bg-[#281C14] border border-[color:var(--ds-accent-2,#C5A059)]/50 text-[#FAF6F0] font-serif font-bold text-xs sm:text-sm px-5 sm:px-6 py-3 rounded-xl cursor-pointer"
                >
                  <span>← Back to Home Page</span>
                </button>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleStartOnboard('Trial')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] underline underline-offset-4 cursor-pointer"
                >
                  <Hotel className="w-4 h-4 text-[#D4AF6A] shrink-0" />
                  <span>Want to onboard your hotel? Click here to Register &amp; Onboard Your Property →</span>
                </button>
              </div>
            </div>

            {/* Specialized Product Module Breakdown for /hotel-reservation-software/, /hotel-billing-software/, /free-trial/, /about/ */}
            {activeSeoPage === 'hotel-reservation-software' && (
              <div className="pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <MobileSwipeGallery desktopGridClass="md:grid md:grid-cols-3 md:gap-5" label="Swipe Reservation Modules →">
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      Real-Time Room Availability Calendar
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      View date-wise room occupancy across Standard, Deluxe, Executive, and Suite categories. Prevent double bookings and assign rooms instantaneously.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      Advance Bookings &amp; Walk-In Check-Ins
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Record advance reservation deposits, capture Aadhaar/Passport ID proofs (GRC), manage companion guests, and convert reservations to active stays in one click.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      Flexible Occupancy &amp; Extra Guest Rules
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Configure Base Occupancy, Max Occupancy, Extra Person Charges, and Optional Hotel Services per room so tariffs calculate accurately every time.
                    </p>
                  </div>
                </MobileSwipeGallery>
              </div>
            )}

            {activeSeoPage === 'hotel-billing-software' && (
              <div className="pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <MobileSwipeGallery desktopGridClass="md:grid md:grid-cols-3 md:gap-5" label="Swipe Billing Modules →">
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      GST-Compliant Hotel Tax Invoicing
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Generate accurate CGST &amp; SGST hotel bills with B2B customer GSTIN support, customizable invoice conditions, and instant A4 print or PDF download.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      Unified Guest Stay Folio &amp; POS Sync
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Automatically consolidate room rent, extra bed, extra person charges, restaurant POS food orders, laundry, and water/room services onto a single check-out bill.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      Advance Deposits, Split Settlements &amp; Ledgers
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Track advance collections, apply check-out discounts or bill adjustments, settle via Cash, UPI, Card, or Bank Transfer, and sync directly with daily cash handovers.
                    </p>
                  </div>
                </MobileSwipeGallery>
              </div>
            )}

            {activeSeoPage === 'free-trial' && (
              <div className="pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <MobileSwipeGallery desktopGridClass="md:grid md:grid-cols-3 md:gap-5" label="Swipe Trial Steps →">
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      1. Register Your Property in 2 Minutes
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Click &ldquo;Start 7-Day Free Trial&rdquo;, enter your hotel name, contact phone, and desired admin username. No credit card or upfront payment is required.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      2. Explore All Hotel PMS Modules Free
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Test reservations, walk-in check-ins, room management, housekeeping, POS billing, GST invoices, and financial reports with your own team for 7 full days.
                    </p>
                  </div>
                  <div className="h-full rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                    <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                      3. Choose a Plan Only When Ready
                    </h2>
                    <p className="text-xs text-[#D5C7B4] leading-relaxed">
                      Upgrade seamlessly to our Monthly Pack (₹1,899/month), Annual Pack – Special Offer (₹5,999/year, 50% OFF), or Premium Property Pack (₹17,000/year) while keeping all your configured rooms and data intact.
                    </p>
                  </div>
                </MobileSwipeGallery>
              </div>
            )}
          </div>
        </section>
      )}
{/* DEDICATED LEGAL & COMPLIANCE PAGES (/privacy-policy/, /terms-and-conditions/, /refund-policy/, /data-security/) */}
{(activeSeoPage === 'privacy-policy' ||
        activeSeoPage === 'terms-and-conditions' ||
        activeSeoPage === 'refund-policy' ||
        activeSeoPage === 'data-security') && (
        <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[#130C08] to-[#0B0705] border-b border-[color:var(--ds-accent-2,#C9A65B)]/20">
          <div className="max-w-5xl mx-auto space-y-8">
            {/* Quick Legal Page Switcher Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'privacy-policy', label: 'Privacy Policy' },
                  { key: 'terms-and-conditions', label: 'Terms & Conditions' },
                  { key: 'refund-policy', label: 'Refund & Cancellation Policy' },
                  { key: 'data-security', label: 'Data Security & Isolation' }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => navigateToSeoRoute(tab.key as PublicSeoPageKey)}
                    className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-serif font-bold border transition-all cursor-pointer ${
                      activeSeoPage === tab.key
                        ? 'bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] border-[#FAF6F0]/40 shadow-md'
                        : 'bg-[#18110B] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[color:var(--ds-accent-light,#E5C687)]/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => navigateToSeoRoute('home')}
                className="px-4 py-2 rounded-xl bg-[#241911] hover:bg-[#2F2016] text-[color:var(--ds-accent-light,#E5C687)] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-xs font-mono font-bold cursor-pointer"
              >
                ← Back to Home Page
              </button>
            </div>

            {/* Legal Document Card */}
            {(() => {
              const doc =
                activeSeoPage === 'privacy-policy'
                  ? DEFAULT_LEGAL_PAGES.privacy
                  : activeSeoPage === 'terms-and-conditions'
                  ? DEFAULT_LEGAL_PAGES.terms
                  : activeSeoPage === 'refund-policy'
                  ? DEFAULT_LEGAL_PAGES.refund
                  : DEFAULT_LEGAL_PAGES.security;
              return (
                <div className="rounded-3xl bg-gradient-to-b from-[#1B120C]/95 via-[#140D09] to-[#0E0906] border border-[color:var(--ds-accent-2,#C9A65B)]/35 p-6 sm:p-9 lg:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.6)] space-y-6">
                  <div className="border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                        DirectStay PMS • Official Legal &amp; Compliance Policy
                      </span>
                      <h2 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-[#FAF6F0] mt-1">
                        {doc.title}
                      </h2>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-mono font-bold">
                      Verified &amp; Active
                    </span>
                  </div>

                  <div className="text-sm sm:text-base text-[#EAE0D3]/90 leading-relaxed whitespace-pre-line font-sans space-y-4">
                    {doc.content}
                  </div>

                  <div className="pt-6 border-t border-[color:var(--ds-accent-2,#C9A65B)]/20 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#B7A691] font-mono">
                      Questions regarding compliance or hotel data privacy? Email{' '}
                      <a href={`mailto:${systemWebsite.supportEmail}`} className="text-[color:var(--ds-accent-light,#E5C687)] underline">
                        {systemWebsite.supportEmail}
                      </a>{' '}
                      or call <span className="text-[color:var(--ds-accent-light,#E5C687)] font-bold">{formattedSupportPhone}</span>.
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartOnboard('Trial')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs cursor-pointer shadow-md"
                    >
                      <span>Start Your 7-Day Free Trial</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}
{/* DEDICATED /BLOG/ DIRECTORY PAGE */}
    </>
  );
};
