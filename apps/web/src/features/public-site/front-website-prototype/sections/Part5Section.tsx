import React from 'react';
import { Check, ChevronLeft, ChevronRight, CreditCard, ArrowRight, Globe, Calendar, BedDouble, Receipt, FileSpreadsheet } from 'lucide-react';
import { MobileSwipeGallery } from '../shared';
import { ADMIN_GALLERY_SLIDES } from '../gallerySlides';
import { useFrontWebsitePrototype } from '../context';

export const Part5Section: React.FC = () => {
  const {
    activeSeoPage,
    demoSliderIndex,
    setDemoSliderIndex,
    isDemoSliderAutoPlay,
    setIsDemoSliderAutoPlay,
    setLightboxSlideIndex,
    isMainSixSectionPage,
    navigateToSeoRoute,
  } = useFrontWebsitePrototype();
  const activeDemoSlide = ADMIN_GALLERY_SLIDES[demoSliderIndex] || ADMIN_GALLERY_SLIDES[0];
  const sliderRef = React.useRef<HTMLDivElement>(null);
  const [sliderVisible, setSliderVisible] = React.useState(false);
  React.useEffect(() => {
    if (!isMainSixSectionPage || sliderVisible || !sliderRef.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSliderVisible(true);
      return;
    }
    // Native lazy loading can start the entire thumbnail grid while the visitor is still at the hero.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSliderVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(sliderRef.current);
    return () => observer.disconnect();
  }, [isMainSixSectionPage, sliderVisible]);
  return (
    <>
{isMainSixSectionPage && (
        <section
          id="demo-slider"
          className="relative py-12 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 overflow-hidden"
        >
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="max-w-4xl mx-auto text-center space-y-2.5">
              <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/35 px-3.5 py-1 rounded-full font-bold">
                Interactive Product Walkthrough • Booking-to-Checkout Lifecycle
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#FAF6F0] tracking-tight leading-[1.15]">
                Connected Hotel Onboarding → Advance Booking → Check-In → Checkout Demo
              </h2>
              <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
                Every field entered during <strong className="text-[color:var(--ds-accent-light,#E5C687)]">Hotel Onboarding &amp; Advance Reservation</strong> automatically carries forward to <strong className="text-[color:var(--ds-accent-light,#E5C687)]">Pre-Arrival, Check-In &amp; GRC, In-House Folio, Checkout Preparation, Split-Payment GST Invoice, Housekeeping Turnaround, and Reports</strong>. Click any screen below to open the full product walkthrough.
              </p>
            </div>

            {/* Interactive Picture Slider Box */}
            <div ref={sliderRef} className="rounded-3xl bg-gradient-to-b from-[#1D140E] via-[#140D09] to-[#0D0805] border border-[color:var(--ds-accent-2,#C9A65B)]/40 p-4 sm:p-6 lg:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-6">
              {/* Workflow Quick-Jump Bar */}
              <div
                style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[color:var(--ds-accent-2,#C9A65B)]/15 [&::-webkit-scrollbar]:hidden"
              >
                {ADMIN_GALLERY_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setDemoSliderIndex(idx);
                      setIsDemoSliderAutoPlay(false);
                    }}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                      demoSliderIndex === idx
                        ? 'bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] to-[#C89D52] text-[color:var(--ds-primary-2,#120C08)] border-[#FAF6F0]/50 shadow-md'
                        : 'bg-[#221710] text-[#E6DBD0] border-[color:var(--ds-accent-2,#C9A65B)]/30 hover:border-[color:var(--ds-accent-light,#E5C687)]/60'
                    }`}
                  >
                    {s.categoryLabel}
                  </button>
                ))}
              </div>

              {/* Top Slider Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[color:var(--ds-accent-light,#E5C687)]/15 border border-[color:var(--ds-accent-light,#E5C687)]/40 text-[color:var(--ds-accent-light,#E5C687)] text-[10px] font-mono uppercase tracking-widest font-bold">
                    {activeDemoSlide.categoryLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDemoSliderAutoPlay((p) => !p)}
                    className={`px-3 py-1 rounded-xl text-[10.5px] font-mono font-bold border transition-all cursor-pointer ${
                      isDemoSliderAutoPlay
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#241911] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/30'
                    }`}
                  >
                    {isDemoSliderAutoPlay ? '● Auto-Demo ON' : '○ Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDemoSliderIndex(
                        (prev) => (prev - 1 + ADMIN_GALLERY_SLIDES.length) % ADMIN_GALLERY_SLIDES.length
                      )
                    }
                    aria-label="Previous slide"
                    className="w-8 h-8 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDemoSliderIndex((prev) => (prev + 1) % ADMIN_GALLERY_SLIDES.length)
                    }
                    aria-label="Next slide"
                    className="w-8 h-8 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Main Slide Picture + Explanation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7">
                  <div
                    onClick={() => navigateToSeoRoute('gallery')}
                    className="group relative rounded-2xl overflow-hidden border-2 border-[color:var(--ds-accent-2,#C9A65B)]/40 hover:border-[color:var(--ds-accent-light,#E5C687)] bg-[#080503] shadow-2xl cursor-pointer"
                  >
                    <div className="bg-[#160F0A] px-3.5 py-2 border-b border-[color:var(--ds-accent-2,#C9A65B)]/25 flex items-center justify-between text-[11px] font-mono text-[#C8B9A6]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shrink-0" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 shrink-0" />
                        <span className="ml-2 text-[color:var(--ds-accent-light,#E5C687)] font-bold truncate">
                          DirectStay PMS • {activeDemoSlide.categoryLabel}
                        </span>
                      </div>
                      <span className="text-[10px] text-[color:var(--ds-accent-light,#E5C687)] font-bold shrink-0 group-hover:underline">
                        ↗ Click to Open Full Product Demo
                      </span>
                    </div>
                    <img
                      src={sliderVisible ? activeDemoSlide.imageUrl : undefined}
                      style={sliderVisible ? undefined : { visibility: 'hidden' }}
                      alt={activeDemoSlide.title}
                      width={2160}
                      height={1350}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto max-h-[410px] object-cover object-top transition-transform duration-500 group-hover:scale-[1.01]"
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <span className="inline-block text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 px-3 py-1 rounded-full font-bold">
                    {activeDemoSlide.categoryLabel}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0] leading-snug">
                    {activeDemoSlide.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                    {activeDemoSlide.description}
                  </p>
                  <ul className="space-y-2 text-xs text-[#E6DBD0]">
                    {activeDemoSlide.highlights.map((hl, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] shrink-0 mt-0.5" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateToSeoRoute('gallery')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs shadow-md cursor-pointer"
                    >
                      <span>Open Full Product Demo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxSlideIndex(demoSliderIndex)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] text-xs font-mono font-bold cursor-pointer"
                    >
                      <span>🔍 Zoom Screen</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Horizontal Swipe Thumbnail Selector Strip */}
              <div
                style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                className="flex items-center gap-2.5 overflow-x-auto pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/20 [&::-webkit-scrollbar]:hidden"
              >
                {ADMIN_GALLERY_SLIDES.map((slide, sIdx) => {
                  const isCurrent = sIdx === demoSliderIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => {
                        setDemoSliderIndex(sIdx);
                        setIsDemoSliderAutoPlay(false);
                      }}
                      className={`shrink-0 w-36 sm:w-44 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#2A1D13] border-[color:var(--ds-accent-light,#E5C687)] shadow-md'
                          : 'bg-[#140D09] border-[color:var(--ds-accent-2,#C9A65B)]/25 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={sliderVisible ? slide.imageUrl : undefined}
                        style={sliderVisible ? undefined : { visibility: 'hidden' }}
                        alt={slide.title}
                        width={2160}
                        height={1350}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-14 object-cover object-top rounded-lg border border-[color:var(--ds-accent-2,#C9A65B)]/20 mb-1"
                      />
                      <div className="text-[9.5px] font-mono text-[color:var(--ds-accent-light,#E5C687)] font-bold truncate">
                        {slide.categoryLabel}
                      </div>
                      <div className="text-[11px] font-serif text-[#FAF6F0] truncate">
                        {slide.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
{/* INNER PAGE ONLY: SIMPLIFY HOTEL RESERVATIONS AND ROOM MANAGEMENT */}
{activeSeoPage === 'hotel-reservation-software' && (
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

          <MobileSwipeGallery
            desktopGridClass="md:grid md:grid-cols-3 md:gap-5 sm:gap-6"
            label="Swipe Reservation Cards →"
          >
            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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

            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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

            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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
          </MobileSwipeGallery>
        </div>
      </section>
      )}
{/* INNER PAGE ONLY: STREAMLINE HOTEL BILLING AND INVOICING */}
{activeSeoPage === 'hotel-billing-software' && (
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

          <MobileSwipeGallery
            desktopGridClass="md:grid md:grid-cols-3 md:gap-5 sm:gap-6"
            label="Swipe Billing Cards →"
          >
            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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

            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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

            <div className="h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 space-y-3">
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
          </MobileSwipeGallery>
        </div>
      </section>
      )}
{/* SECTION 4 OF 6 ON MAIN PAGE: PRICING PLANS (/pricing/) */}
    </>
  );
};
