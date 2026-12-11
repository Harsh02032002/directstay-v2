import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { MobileSwipeGallery } from '../shared';
import { ADMIN_GALLERY_SLIDES } from '../gallerySlides';
import { useFrontWebsitePrototype } from '../context';

export const Part3Section: React.FC = () => {
  const {
    activeSeoPage,
    setShowDemoModal,
    setConfirmedDemoBooking,
    demoSliderIndex,
    setDemoSliderIndex,
    isDemoSliderAutoPlay,
    setIsDemoSliderAutoPlay,
    galleryCategoryFilter,
    setGalleryCategoryFilter,
    setLightboxSlideIndex,
    handleStartOnboard,
  } = useFrontWebsitePrototype();
  const activeDemoSlide = ADMIN_GALLERY_SLIDES[demoSliderIndex] || ADMIN_GALLERY_SLIDES[0];
  const filteredGallerySlides =
    galleryCategoryFilter === 'all'
      ? ADMIN_GALLERY_SLIDES
      : ADMIN_GALLERY_SLIDES.filter((s) => s.category === galleryCategoryFilter);
  return (
    <>
{activeSeoPage === 'gallery' && (
        <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[#130C08] to-[#0B0705] border-b border-[color:var(--ds-accent-2,#C9A65B)]/20">
          <div className="max-w-7xl mx-auto space-y-12">
            {/* WORKFLOW QUICK-JUMP BAR */}
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[color:var(--ds-accent-light,#E5C687)] font-bold">
                  DirectStay PMS • Interactive Product Walkthrough
                </span>
                <span className="text-[11px] font-mono text-emerald-300">
                  Advance Booking → Confirmation → Arrival → Check-In → In-House → Checkout → Invoice → Housekeeping → Room Available
                </span>
              </div>
              <div
                style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                className="flex items-center gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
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
            </div>

            {/* TOP INTERACTIVE DEMO SLIDER */}
            <div className="rounded-3xl bg-gradient-to-b from-[#1D140E] via-[#140D09] to-[#0D0805] border border-[color:var(--ds-accent-2,#C9A65B)]/40 p-4 sm:p-7 lg:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="px-3 py-1 rounded-full bg-[color:var(--ds-accent-light,#E5C687)]/15 border border-[color:var(--ds-accent-light,#E5C687)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-[10px] font-mono uppercase tracking-widest font-bold">
                    {activeDemoSlide.categoryLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDemoSliderAutoPlay((p) => !p)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                      isDemoSliderAutoPlay
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#241911] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/30'
                    }`}
                  >
                    {isDemoSliderAutoPlay ? '● Auto-Slide ON' : '○ Auto-Slide Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDemoSliderIndex(
                        (prev) => (prev - 1 + ADMIN_GALLERY_SLIDES.length) % ADMIN_GALLERY_SLIDES.length
                      )
                    }
                    aria-label="Previous admin screen"
                    className="w-8 h-8 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDemoSliderIndex((prev) => (prev + 1) % ADMIN_GALLERY_SLIDES.length)
                    }
                    aria-label="Next admin screen"
                    className="w-8 h-8 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Screenshot Frame */}
                <div className="lg:col-span-8">
                  <div
                    onClick={() => setLightboxSlideIndex(demoSliderIndex)}
                    className="group relative rounded-2xl overflow-hidden border-2 border-[color:var(--ds-accent-2,#C9A65B)]/40 bg-[#080503] shadow-2xl cursor-zoom-in"
                  >
                    <div className="bg-[#160F0A] px-3.5 py-2 border-b border-[color:var(--ds-accent-2,#C9A65B)]/25 flex items-center justify-between text-[11px] font-mono text-[#C8B9A6]">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                        <span className="ml-2 text-[color:var(--ds-accent-light,#E5C687)] font-bold truncate">
                          https://directstay.online{activeDemoSlide.routeBadge}
                        </span>
                      </div>
                      <span className="text-[10px] text-[color:var(--ds-accent-light,#E5C687)] group-hover:underline">
                        🔍 Click to Full-Screen Zoom
                      </span>
                    </div>
                    <img
                      src={activeDemoSlide.imageUrl}
                      alt={activeDemoSlide.title}
                      width={2160}
                      height={1350}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto max-h-[460px] object-cover object-top transition-transform duration-500 group-hover:scale-[1.01]"
                    />
                  </div>
                </div>

                {/* Slide Explanation & Highlights */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-[color:var(--ds-accent-light,#E5C687)] text-[10px] font-mono uppercase tracking-wider font-bold">
                    <span>{activeDemoSlide.categoryLabel}</span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0] leading-snug">
                    {activeDemoSlide.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                    {activeDemoSlide.description}
                  </p>

                  <ul className="space-y-2 text-xs text-[#E6DBD0] pt-1">
                    {activeDemoSlide.highlights.map((hl, hIdx) => (
                      <li key={hIdx} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[color:var(--ds-accent-2,#C5A059)]/20 border border-[color:var(--ds-accent-2,#C5A059)]/50 flex items-center justify-center text-[color:var(--ds-accent-light,#E5C687)] shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                        </span>
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setLightboxSlideIndex(demoSliderIndex)}
                      className="px-4 py-2.5 rounded-xl bg-[#241911] hover:bg-[#312217] border border-[color:var(--ds-accent-2,#C9A65B)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-xs font-mono font-bold cursor-pointer"
                    >
                      🔍 Full-Screen Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmedDemoBooking(null);
                        setShowDemoModal(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs cursor-pointer"
                    >
                      Book a Free Demo →
                    </button>
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleStartOnboard('Trial')}
                      className="text-xs font-mono text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] underline underline-offset-4 cursor-pointer"
                    >
                      Want to onboard your hotel? Register &amp; Onboard Property →
                    </button>
                  </div>
                </div>
              </div>

              {/* Thumbnail Strip Selector */}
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
                        src={slide.imageUrl}
                        alt={slide.title}
                        width={2160}
                        height={1350}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-16 object-cover object-top rounded-lg border border-[color:var(--ds-accent-2,#C9A65B)]/20 mb-1.5"
                      />
                      <div className="text-[10px] font-mono text-[color:var(--ds-accent-light,#E5C687)] font-bold truncate">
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

            {/* CATEGORY FILTER & ALL 12 ADMIN SCREENSHOT CARDS */}
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-bold block">
                    DirectStay PMS Visual Directory
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#FAF6F0] mt-1">
                    All DirectStay PMS Product Screens
                  </h2>
                </div>

                {/* Filter Pills */}
                <div
                  style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  className="flex items-center gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
                >
                  {[
                    { id: 'all', label: `All Screens (${ADMIN_GALLERY_SLIDES.length})` },
                    { id: 'frontdesk', label: 'Front Desk & Rooms' },
                    { id: 'checkin', label: 'Check-In & Housekeeping' },
                    { id: 'billing', label: 'GST Billing & POS' },
                    { id: 'finance', label: 'Finance & Reports' }
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setGalleryCategoryFilter(cat.id as any)}
                      className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                        galleryCategoryFilter === cat.id
                          ? 'bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] to-[#C89D52] text-[color:var(--ds-primary-2,#120C08)] border-[#FAF6F0]/40'
                          : 'bg-[#18110B] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[color:var(--ds-accent-light,#E5C687)]/60'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <MobileSwipeGallery
                desktopGridClass="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 items-stretch"
                label="Swipe Product Screenshots →"
              >
                {filteredGallerySlides.map((slide) => {
                  const fullIdx = ADMIN_GALLERY_SLIDES.findIndex((s) => s.id === slide.id);
                  return (
                    <div
                      key={slide.id}
                      className="group h-full rounded-2xl bg-gradient-to-b from-[#1B130C] to-[#110B07] border border-[color:var(--ds-accent-2,#C9A65B)]/30 hover:border-[color:var(--ds-accent-light,#E5C687)]/70 overflow-hidden flex flex-col justify-between shadow-[0_14px_35px_rgba(0,0,0,0.5)] transition-all"
                    >
                      <div>
                        <div
                          onClick={() => setLightboxSlideIndex(fullIdx >= 0 ? fullIdx : 0)}
                          className="relative overflow-hidden border-b border-[color:var(--ds-accent-2,#C9A65B)]/25 bg-black cursor-zoom-in"
                        >
                          <img
                            src={slide.imageUrl}
                            alt={slide.title}
                            width={2160}
                            height={1350}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-48 sm:h-52 object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[10px] font-mono text-[color:var(--ds-accent-light,#E5C687)] font-bold">
                            {slide.categoryLabel}
                          </div>
                          <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-[color:var(--ds-accent-light,#E5C687)]/40 text-[10px] font-mono text-white">
                            🔍 Tap to Zoom
                          </div>
                        </div>

                        <div className="p-5 space-y-2.5">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF6A] font-bold block">
                            {slide.categoryLabel}
                          </span>
                          <h3 className="text-base sm:text-lg font-serif font-bold text-[#FAF6F0] leading-snug">
                            {slide.title}
                          </h3>
                          <p className="text-xs text-[#C7B9A5] leading-relaxed">
                            {slide.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setLightboxSlideIndex(fullIdx >= 0 ? fullIdx : 0)}
                          className="text-xs font-mono font-bold text-[color:var(--ds-accent-light,#E5C687)] hover:underline cursor-pointer"
                        >
                          Open Full Screen →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDemoSliderIndex(fullIdx >= 0 ? fullIdx : 0);
                            window.scrollTo({ top: 180, behavior: 'smooth' });
                          }}
                          className="text-[11px] font-mono text-[#B7A691] hover:text-white cursor-pointer"
                        >
                          Load in Tour Slider
                        </button>
                      </div>
                    </div>
                  );
                })}
              </MobileSwipeGallery>
            </div>
          </div>
        </section>
      )}
{/* SECTION 1 OF 6 (HOMEPAGE HERO): NAVBAR + CINEMATIC RESORT HERO + 4-PILLAR BAR IN 1 VIEWPORT */}
    </>
  );
};
