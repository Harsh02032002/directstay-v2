import React from 'react';
import { Check, ShieldCheck, CreditCard, ArrowRight, Globe, RefreshCw, BarChart3, Users, Calendar, BedDouble, Receipt, FileSpreadsheet } from 'lucide-react';
import { useFrontWebsite } from '../context';
import { resolveHeroBgImageUrl, readCachedHeroBgImageUrl, writeCachedHeroBgImageUrl } from '../../seoManager';

export const Part2Section: React.FC = () => {
  const {
    systemWebsite,
    heroImageReady,
    activeSeoPage,
    setShowDemoModal,
    setConfirmedDemoBooking,
    navigateToSeoRoute,
    heroTrustBadges,
    heroBottomPillars,
    featureCards,
    handleStartOnboard,
  } = useFrontWebsite();
  const [cachedHeroUrl] = React.useState<string | null>(() => readCachedHeroBgImageUrl());
  const resolvedHeroUrl = heroImageReady
    ? resolveHeroBgImageUrl(systemWebsite.heroBgImageUrl)
    : cachedHeroUrl;

  React.useEffect(() => {
    if (heroImageReady) {
      writeCachedHeroBgImageUrl(resolveHeroBgImageUrl(systemWebsite.heroBgImageUrl));
    }
  }, [heroImageReady, systemWebsite.heroBgImageUrl]);

  return (
    <>
{activeSeoPage === 'home' && (
        <div className="relative w-full lg:h-screen lg:min-h-[600px] lg:max-h-[960px] pt-16 flex flex-col justify-between overflow-hidden border-b border-[color:var(--ds-accent-2,#C5A059)]/20">
          {/* Background Resort Pool Image at Sunset (/hero-resort.jpg) */}
          <div className="absolute inset-0 z-0">
            {resolvedHeroUrl && <img
              src={resolvedHeroUrl}
              alt="DirectStay Smart Hotel Management Software and Cloud Property Management System Dashboard"
              width={1024}
              height={576}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover object-center lg:object-[65%_center]"
            />}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(12,7,4,0.92) 0%, rgba(16,10,6,0.84) 32%, rgba(18,11,7,0.48) 52%, rgba(14,9,5,0.10) 74%, rgba(12,8,5,0.22) 100%)'
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(12,7,4,0.82) 0%, rgba(12,7,4,0.20) 16%, rgba(12,7,4,0.05) 68%, rgba(12,7,4,0.78) 88%, rgba(10,6,4,0.94) 100%)'
              }}
            />
          </div>

          {/* HERO MAIN CONTENT */}
          <section className="relative z-10 flex-1 flex items-center w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-2 overflow-hidden">
            <div className="w-full min-w-0 max-w-full sm:max-w-[720px] space-y-3.5 lg:space-y-4 text-left">
              {/* Eyebrow Pill */}
              <div className="inline-flex items-center max-w-full px-3 sm:px-3.5 py-1 rounded-2xl sm:rounded-full bg-[#19110B]/80 border border-[color:var(--ds-accent-2,#C5A059)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-[9px] sm:text-[10px] font-mono tracking-[0.07em] sm:tracking-[0.18em] uppercase font-semibold shadow-sm backdrop-blur-xs whitespace-normal break-words">
                <span>Cloud-Based Hotel PMS Software • DirectStay</span>
              </div>

              {/* Exact Primary H1 Heading per Website Conversion Requirement */}
              <h1 className="font-serif font-bold text-[#FAF6F0] tracking-[-0.015em] leading-[1.14] text-[24px] sm:text-[36px] lg:text-[42px] xl:text-[46px] break-words">
                Hotel Management Software to{' '}
                <span className="bg-gradient-to-r from-[#F2D69B] via-[#DFBD78] to-[#C89D52] bg-clip-text text-transparent">
                  Simplify Your Hotel Operations
                </span>
              </h1>

              {/* Supporting text */}
              <p className="text-[#EAE0D2]/95 text-xs sm:text-[13.5px] lg:text-[15px] leading-[1.6] w-full max-w-full sm:max-w-[580px] font-normal break-words">
                Manage reservations, front-desk operations, housekeeping, guest records, billing and hotel reporting from one platform with DirectStay PMS.
              </p>

              {/* Primary CTA (Start Your 7-Day Free Trial) & Secondary CTA (Book a Free Demo) */}
              <div className="w-full max-w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleStartOnboard('Trial')}
                  className="w-full sm:w-auto max-w-full inline-flex items-center justify-center gap-2 sm:gap-2.5 bg-gradient-to-r from-[#E2C280] via-[#D2AC64] to-[#B88E44] hover:from-[#EAD092] hover:to-[#C69C52] text-[#140C07] font-serif font-bold text-[13px] sm:text-[13.5px] lg:text-[14.5px] px-4 sm:px-6 py-3 rounded-xl shadow-[0_10px_28px_rgba(0,0,0,0.45)] border border-[#F5DFA3]/40 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFBD78]"
                >
                  <span>Start Your 7-Day Free Trial</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.2] shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedDemoBooking(null);
                    setShowDemoModal(true);
                  }}
                  className="w-full sm:w-auto max-w-full inline-flex items-center justify-center gap-2 sm:gap-2.5 bg-[#150E09]/80 hover:bg-[#22170F]/95 border border-[color:var(--ds-accent-2,#C5A059)]/50 hover:border-[#DFBD78]/85 text-[#FAF6F0] font-serif font-bold text-[13px] sm:text-[13.5px] lg:text-[14.5px] px-4 sm:px-6 py-3 rounded-xl backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.35)] transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFBD78]"
                >
                  <Calendar className="w-4 h-4 text-[#DFBD78] shrink-0" />
                  <span>Book a Free Demo</span>
                </button>
              </div>

              {/* Compact Trust Indicators */}
              <div className="w-full max-w-full flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 pt-1 text-[11px] sm:text-xs text-[#DFD3C3]/95 font-medium">
                {heroTrustBadges.map((badge, idx) => (
                  <div key={idx} className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full border border-[color:var(--ds-accent-2,#C5A059)]/70 bg-[color:var(--ds-accent-2,#C5A059)]/15 flex items-center justify-center text-[#DFBD78] shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[2.6]" />
                    </span>
                    <span>{badge}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 4-COLUMN BOTTOM FEATURE STRIP */}
          <div className="relative z-10 shrink-0 bg-gradient-to-t from-[#0A0604]/95 via-[#0E0906]/75 to-transparent pt-2 pb-4 lg:py-4">
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[color:var(--ds-accent-2,#C5A059)]/25">
                {heroBottomPillars.map((pillar, idx) => (
                  <div key={pillar.id || idx} className="px-3 lg:px-5 py-2.5 sm:py-1 flex flex-col items-center text-center group">
                    <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-[#1A120B]/85 border border-[color:var(--ds-accent-2,#C5A059)]/45 group-hover:border-[#DFBD78]/80 flex items-center justify-center text-[#DFBD78] mb-2 shadow-sm transition-colors">
                      {idx % 4 === 0 && (
                        <svg className="w-4 h-4 lg:w-5 lg:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 7v11m0-4h18m0 4V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2" />
                          <path d="M7 10h4a1 1 0 0 1 1 1v3H6v-3a1 1 0 0 1 1-1Z" />
                          <path d="M13 10h4a1 1 0 0 1 1 1v3h-6v-3a1 1 0 0 1 1-1Z" />
                        </svg>
                      )}
                      {idx % 4 === 1 && (
                        <svg className="w-4 h-4 lg:w-5 lg:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m19 5-7 7" />
                          <path d="m12 12-5.5 1.5L5 19l5.5-1.5L12 12Z" />
                          <path d="m8.5 13.5 2 2" />
                          <path d="M16 17h.01" />
                          <path d="M19 14v2" />
                          <path d="M18 15h2" />
                        </svg>
                      )}
                      {idx % 4 === 2 && (
                        <svg className="w-4 h-4 lg:w-5 lg:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="9" r="3" />
                          <path d="M6.5 19a5.5 5.5 0 0 1 11 0" />
                        </svg>
                      )}
                      {idx % 4 === 3 && <BarChart3 className="w-4 h-4 lg:w-5 lg:h-5" />}
                    </div>
                    <h3 className="font-serif font-bold text-sm lg:text-[15px] text-[#FAF6F0] tracking-tight">
                      {pillar.title}
                    </h3>
                    <p className="text-[11px] text-[#C8B9A6] leading-snug mt-0.5 max-w-[230px]">
                      {pillar.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
{/* CORE FEATURES — H2: Everything You Need to Manage Your Hotel */}
<section
        id="features"
        className="relative py-12 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 border-b border-[color:var(--ds-accent-2,#C5A059)]/15 bg-gradient-to-b from-[#0E0906] via-[#140D08] to-[#0E0906] overflow-hidden"
      >
        <div className="relative z-10 w-full max-w-[1440px] mx-auto space-y-10 lg:space-y-12">
          {/* Section Header */}
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF6A] font-bold block">
              All-In-One Cloud Hotel PMS Software
            </span>
            <h2 className="font-serif font-bold text-[#FAF6F0] tracking-tight leading-[1.15] text-2xl sm:text-3xl lg:text-4xl">
              Everything You Need to Manage Your Hotel
            </h2>
            <p className="text-[#D8CBB8]/85 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed font-normal">
              DirectStay PMS brings hotel reservations, front desk check-ins, room management, housekeeping, POS billing, and owner reports together in one fast, reliable platform.
            </p>
          </div>

          {/* Features Cards Grid (H3 hierarchy under H2) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {featureCards.map((card, idx) => (
              <div
                key={card.id || idx}
                className="group relative h-full flex flex-col justify-between bg-gradient-to-b from-[#1B130C]/95 to-[#120C07]/95 border border-[color:var(--ds-accent-2,#C5A059)]/25 hover:border-[#DFBD78]/60 rounded-2xl p-6 sm:p-7 shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#231810] border border-[color:var(--ds-accent-2,#C5A059)]/40 group-hover:border-[#DFBD78]/75 flex items-center justify-center text-[#DFBD78] shadow-inner transition-colors shrink-0">
                    {idx % 4 === 0 && <RefreshCw className="w-5 h-5 stroke-[1.85]" />}
                    {idx % 4 === 1 && <Users className="w-5 h-5 stroke-[1.85]" />}
                    {idx % 4 === 2 && <BarChart3 className="w-5 h-5 stroke-[1.85]" />}
                    {idx % 4 === 3 && <ShieldCheck className="w-5 h-5 stroke-[1.85]" />}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-[#FAF6F0] tracking-tight group-hover:text-[#F2D69B] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-[#D8CBB8]/80 text-xs sm:text-sm leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                {card.bullets && card.bullets.length > 0 && (
                  <div className="pt-4 mt-5 border-t border-[color:var(--ds-accent-2,#C5A059)]/15 space-y-2 text-xs text-[#C8B8A4] font-medium">
                    {card.bullets.map((bullet, bIdx) => (
                      <div key={bIdx} className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-[color:var(--ds-accent-2,#C5A059)]/15 border border-[color:var(--ds-accent-2,#C5A059)]/45 flex items-center justify-center text-[#DFBD78] shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                        </span>
                        <span>{bullet}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Feature Section Free-Trial & Product Module Internal Links Bar */}
          <div className="mt-8 pt-6 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#140D09]/80 border border-[color:var(--ds-accent-2,#C9A65B)]/20 rounded-2xl p-5">
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-sm font-serif font-semibold text-[#FAF6F0]">
                Explore Dedicated Hotel PMS Modules or Start Your 7-Day Free Trial
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs font-mono text-[#D4AF6A]">
                <a
                  href="/hotel-reservation-software/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('hotel-reservation-software', 'reservations');
                  }}
                  className="hover:text-[#FAF6F0] underline underline-offset-4"
                >
                  Hotel Reservation Software
                </a>
                <span>•</span>
                <a
                  href="/hotel-billing-software/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('hotel-billing-software', 'billing');
                  }}
                  className="hover:text-[#FAF6F0] underline underline-offset-4"
                >
                  Hotel Billing Software
                </a>
                <span>•</span>
                <a
                  href="/pricing/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('pricing', 'pricing');
                  }}
                  className="hover:text-[#FAF6F0] underline underline-offset-4"
                >
                  Hotel PMS Pricing
                </a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleStartOnboard('Trial')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs tracking-wide shadow-md cursor-pointer"
              >
                <span>Start 7-Day Free Trial</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowDemoModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241911] hover:bg-[#2F2016] text-[#EAE0D3] border border-[color:var(--ds-accent-2,#C9A65B)]/30 text-xs font-semibold cursor-pointer"
              >
                <span>Book a Free Demo</span>
              </button>
            </div>
          </div>
        </div>
      </section>
{/* H2 SECTION 2: SIMPLIFY HOTEL RESERVATIONS AND ROOM MANAGEMENT */}
<section
        id="reservations"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-3xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Hotel Reservation &amp; Front Desk Software
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Simplify Hotel Reservations and Room Management
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
              Manage walk-in check-ins, advance bookings, multi-room group reservations, and live housekeeping status from a single cloud-based hotel reservation software dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Centralized Booking &amp; Walk-In Desk
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Create instant walk-in check-ins or advance room reservations with automated conflict detection, guest ID document capture, and customizable room rate overrides.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <BedDouble className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Live Room Inventory &amp; Housekeeping
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Track Available, Occupied, Reserved, Dirty, and Maintenance rooms in real time so front-desk receptionists and housekeeping teams stay synchronized.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <Globe className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Direct Booking Engine &amp; OTA Sync
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Accept zero-commission direct website bookings alongside OTA reservation tracking to eliminate double-bookings and maximize room occupancy.
              </p>
            </div>
          </div>
        </div>
      </section>
{/* H2 SECTION 3: STREAMLINE HOTEL BILLING AND INVOICING */}
<section
        id="billing"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-3xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Hotel Billing &amp; GST Invoicing Software
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Streamline Hotel Billing and Invoicing
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
              Generate accurate GST and non-GST guest invoices, link room service POS orders directly to room folios, and record split payments across Cash, UPI, Card, and Bank Transfer.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <Receipt className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                GST-Compliant Hotel Folios &amp; Invoices
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Automatically calculate CGST, SGST, or IGST slabs, attach corporate B2B GSTIN details, and print or share clean A4 and thermal checkout invoices in one click.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Integrated Restaurant POS &amp; Add-On Services
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Post restaurant food orders, extra beds, laundry, airport transfers, and optional room amenities directly to the guest folio so zero billable items are missed at checkout.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)]">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Advance Deposits &amp; Multi-Mode Settlements
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Track booking advances, partial mid-stay payments, custom discounts, and pending checkout balances with complete cashier shift audit trails.
              </p>
            </div>
          </div>
        </div>
      </section>
{/* H2 SECTION 4: MONITOR HOTEL PERFORMANCE WITH DETAILED REPORTS */}
<section
        id="reports"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-3xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Real-Time Hotel Analytics &amp; Owner Console
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Monitor Hotel Performance with Detailed Reports
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
              Give hotel owners and managers instant visibility into daily occupancy rates, RevPAR, ADR, payment mode collections, and downloadable GST tax summaries from any device.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Daily Revenue &amp; Collection Ledgers
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Inspect room tariff revenue, food and beverage POS sales, extra service charges, and payment mode breakdowns across Cash, UPI, and Card settlements.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Occupancy, ADR &amp; RevPAR Metrics
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Compare room category demand, seasonal occupancy trends, and booking source performance across Walk-In, Direct Website, and OTA channels.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
              <h3 className="text-lg font-serif font-bold text-[#FAF6F0]">
                Accountant-Ready CSV &amp; GST Exports
              </h3>
              <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                Export itemized invoice registers, tax breakdowns, and guest police verification logs in one click for monthly GST filing and statutory compliance.
              </p>
            </div>
          </div>
        </div>
      </section>
{/* H2 SECTION 5: WHY CHOOSE DIRECTSTAY PMS? */}
    </>
  );
};
