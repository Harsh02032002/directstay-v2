import React from 'react';
import { Hotel, LogIn, ArrowRight } from 'lucide-react';
import { useFrontWebsite } from '../context';

export const Part1Section: React.FC = () => {
  const {
    onNavigateToLogin,
    systemWebsite,
    activeSeoPage,
    setActiveCustomPage,
    mobileMenuOpen,
    setMobileMenuOpen,
    setShowDemoModal,
    publishedCustomPages,
    navigateSeo,
    handleStartOnboard,
    currentSeoMeta,
  } = useFrontWebsite();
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

          {/* CENTER: SEO Navigation Links (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center justify-center gap-7 text-[13.5px] font-medium text-[#EFE6DA] lg:absolute lg:left-1/2 lg:-translate-x-1/2"
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('home');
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
                navigateSeo('features');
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
                navigateSeo('pricing');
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
                navigateSeo('about');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'about' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              About
            </a>
            <a
              href="/contact/"
              onClick={(e) => {
                e.preventDefault();
                navigateSeo('contact');
              }}
              className={`hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer ${
                activeSeoPage === 'contact' ? 'text-[color:var(--ds-accent-light,#E5C687)] font-bold' : ''
              }`}
            >
              Contact
            </a>
            {(Array.isArray(systemWebsite.headerNavLinks) ? systemWebsite.headerNavLinks : [])
              .filter((item) => item && item.isVisible !== false && item.label && item.href)
              .slice(0, 4)
              .map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target={item.isExternal ? '_blank' : undefined}
                  rel={item.isExternal ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (!item.isExternal && item.href.startsWith('/page/')) {
                      e.preventDefault();
                      const slug = item.href.replace(/^\/page\//, '').replace(/\/+$/, '');
                      const found = publishedCustomPages.find((p) => p.slug === slug);
                      if (found) setActiveCustomPage(found);
                    }
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {item.label}
                </a>
              ))}
            {publishedCustomPages
              .filter((p) => p.showInHeader)
              .slice(0, 3)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveCustomPage(p)}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {p.title}
                </button>
              ))}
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

        {/* Responsive Mobile / Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#120B07]/98 border-b border-[color:var(--ds-accent-2,#C5A059)]/25 px-4 pt-3 pb-4 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm font-medium text-[#E8DFD1]">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('home');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Home
              </a>
              <a
                href="/features/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('features');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Features
              </a>
              <a
                href="/hotel-reservation-software/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('hotel-reservation-software');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Hotel Reservation Software
              </a>
              <a
                href="/hotel-billing-software/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('hotel-billing-software');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Hotel Billing Software
              </a>
              <a
                href="/pricing/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('pricing');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Pricing Plans
              </a>
              <a
                href="/free-trial/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('free-trial');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                7-Day Free Trial
              </a>
              <a
                href="/about/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('about');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                About Us
              </a>
              <a
                href="/contact/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('contact');
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#1E140D] hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors cursor-pointer"
              >
                Contact
              </a>
            </div>
            <div className="pt-2 border-t border-[color:var(--ds-accent-2,#C5A059)]/15 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleStartOnboard('Trial');
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 text-xs font-bold bg-gradient-to-r from-[#E2C280] via-[#D2AC64] to-[#B88E44] text-[#140C07] px-4 py-2.5 rounded-lg shadow-md cursor-pointer"
              >
                <span>Start 7-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowDemoModal(true);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 text-xs font-bold bg-[#241911] border border-[color:var(--ds-accent-2,#C5A059)]/40 text-[#FAF6F0] px-4 py-2.5 rounded-lg cursor-pointer"
              >
                <span>Book a Free Demo</span>
              </button>
            </div>
          </div>
        )}
      </header>
{/* DEDICATED INNER SEO PAGE HERO + BREADCRUMBS (When visiting /features/, /pricing/, /free-trial/, /hotel-reservation-software/, /hotel-billing-software/, /about/, /contact/) */}
{activeSeoPage !== 'home' && (
        <section className="pt-24 pb-12 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#17100B] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-b border-[color:var(--ds-accent-2,#C5A059)]/25">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono text-[#C8B9A6]">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSeo('home');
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
                  onClick={() => handleStartOnboard('Trial')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#E2C280] via-[#D2AC64] to-[#B88E44] hover:from-[#EAD092] hover:to-[#C69C52] text-[#140C07] font-serif font-bold text-xs sm:text-sm px-5 sm:px-6 py-3 rounded-xl shadow-lg cursor-pointer"
                >
                  <span>Start 7-Day Free Trial</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDemoModal(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1D140E] hover:bg-[#281C14] border border-[color:var(--ds-accent-2,#C5A059)]/50 text-[#FAF6F0] font-serif font-bold text-xs sm:text-sm px-5 sm:px-6 py-3 rounded-xl cursor-pointer"
                >
                  <span>Book a Free Demo</span>
                </button>
              </div>
            </div>

            {/* Specialized Product Module Breakdown for /hotel-reservation-software/, /hotel-billing-software/, /free-trial/, /about/ */}
            {activeSeoPage === 'hotel-reservation-software' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    Real-Time Room Availability Calendar
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    View date-wise room occupancy across Standard, Deluxe, Executive, and Suite categories. Prevent double bookings and assign rooms instantaneously.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    Advance Bookings &amp; Walk-In Check-Ins
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Record advance reservation deposits, capture Aadhaar/Passport ID proofs (GRC), manage companion guests, and convert reservations to active stays in one click.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    Flexible Occupancy &amp; Extra Guest Rules
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Configure Base Occupancy, Max Occupancy, Extra Person Charges, and Optional Hotel Services per room so tariffs calculate accurately every time.
                  </p>
                </div>
              </div>
            )}

            {activeSeoPage === 'hotel-billing-software' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    GST-Compliant Hotel Tax Invoicing
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Generate accurate CGST &amp; SGST hotel bills with B2B customer GSTIN support, customizable invoice conditions, and instant A4 print or PDF download.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    Unified Guest Stay Folio &amp; POS Sync
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Automatically consolidate room rent, extra bed, extra person charges, restaurant POS food orders, laundry, and water/room services onto a single check-out bill.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    Advance Deposits, Split Settlements &amp; Ledgers
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Track advance collections, apply check-out discounts or bill adjustments, settle via Cash, UPI, Card, or Bank Transfer, and sync directly with daily cash handovers.
                  </p>
                </div>
              </div>
            )}

            {activeSeoPage === 'free-trial' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15">
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    1. Register Your Property in 2 Minutes
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Click &ldquo;Start 7-Day Free Trial&rdquo;, enter your hotel name, contact phone, and desired admin username. No credit card or upfront payment is required.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    2. Explore All Hotel PMS Modules Free
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Test reservations, walk-in check-ins, room management, housekeeping, POS billing, GST invoices, and financial reports with your own team for 7 full days.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-5 space-y-2">
                  <h2 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    3. Choose a Plan Only When Ready
                  </h2>
                  <p className="text-xs text-[#D5C7B4] leading-relaxed">
                    Upgrade seamlessly to our Monthly Pack (₹1,899/month), Annual Pack – Special Offer (₹5,999/year, 50% OFF), or Premium Property Pack (₹17,000/year) while keeping all your configured rooms and data intact.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
{/* FIRST SCREEN (HOMEPAGE HERO): NAVBAR + CINEMATIC RESORT HERO + 4-PILLAR BAR IN 1 VIEWPORT */}
    </>
  );
};
