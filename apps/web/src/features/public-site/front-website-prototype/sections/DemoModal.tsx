import React from 'react';
import { ArrowRight, CheckCircle, X, Calendar } from 'lucide-react';
import { PUBLIC_SEO_PAGES, SEO_HOTELIER_GUIDES } from '../../seoManager';
import { useFrontWebsitePrototype } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const DemoModal: React.FC = () => {
  const {
    activeGuideIndex,
    setActiveGuideIndex,
    showDemoModal,
    setShowDemoModal,
    demoHotelName,
    setDemoHotelName,
    demoEmail,
    setDemoEmail,
    demoPhone,
    setDemoPhone,
    demoCity,
    setDemoCity,
    demoDate,
    setDemoDate,
    demoPreferredTime,
    setDemoPreferredTime,
    confirmedDemoBooking,
    setConfirmedDemoBooking,
    demoName,
    setDemoName,
    demoRooms,
    setDemoRooms,
    navigateToSeoRoute,
    handleStartOnboard,
    DEMO_TIME_SLOTS,
    isDemoSlotBooked,
    handleBookDemoSubmit,
    handleCancelDemoBooking,
  } = useFrontWebsitePrototype();
  return (
    <>
{showDemoModal && (
        <div
          onClick={() => setShowDemoModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1C140E] border border-[color:var(--ds-accent-2,#C9A65B)]/40 rounded-2xl sm:rounded-3xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto"
          >
            <div className="bg-[color:var(--ds-primary-2,#120C08)] px-6 py-4 border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 flex items-center justify-between sticky top-0 z-10">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] block">
                  Calendly Appointment Scheduling • 15-Minute Live Walkthrough
                </span>
                <h3 className="font-serif font-bold text-lg text-[#FAF6F0]">
                  DirectStay PMS — Free 15-Minute Demo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/20 text-[#FAF6F0] border border-[color:var(--ds-accent-2,#C5A059)]/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmedDemoBooking ? (
              <div className="p-6 space-y-5">
                <div className="rounded-2xl bg-emerald-950/40 border border-emerald-500/40 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                    <CheckCircle className="w-5 h-5 shrink-0" />
                    <span>Demo Appointment Confirmed!</span>
                  </div>
                  <p className="text-xs text-[#EAE0D3] leading-relaxed">
                    Your <strong>DirectStay PMS — Free 15-Minute Demo</strong> is scheduled for <strong>{confirmedDemoBooking.date}</strong> at <strong>{confirmedDemoBooking.slot}</strong>. A confirmation and reminder notification have been queued for <strong>{confirmedDemoBooking.email}</strong> and WhatsApp <strong>{confirmedDemoBooking.phone}</strong>.
                  </p>
                </div>

                <div className="rounded-xl bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-4 font-mono text-xs space-y-1.5 text-[#D8CBB8]">
                  <div><strong className="text-[color:var(--ds-accent-light,#E5C687)]">Event:</strong> DirectStay PMS — Free 15-Minute Demo</div>
                  <div><strong className="text-[color:var(--ds-accent-light,#E5C687)]">Attendee:</strong> {confirmedDemoBooking.name} ({confirmedDemoBooking.hotelName})</div>
                  <div><strong className="text-[color:var(--ds-accent-light,#E5C687)]">City &amp; Rooms:</strong> {confirmedDemoBooking.city} • {confirmedDemoBooking.rooms} Rooms</div>
                  <div><strong className="text-[color:var(--ds-accent-light,#E5C687)]">Scheduled Slot:</strong> {confirmedDemoBooking.date} ({confirmedDemoBooking.slot})</div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmedDemoBooking(null)}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-[#FAF6F0] font-mono cursor-pointer"
                    >
                      Reschedule Slot
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancelDemoBooking(confirmedDemoBooking.id)}
                      className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 font-mono cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDemoModal(false);
                      handleStartOnboard('Trial');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs shadow-md cursor-pointer"
                  >
                    <span>Start Your 7-Day Free Trial Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookDemoSubmit} className="p-6 space-y-4">
                <p className="text-xs text-[#C7B9A5] leading-relaxed">
                  Select a convenient 15-minute slot connected to our hospitality specialist calendar, or start your 7-day free trial immediately with no credit card required.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rajesh Sharma"
                      value={demoName}
                      onChange={(e) => setDemoName(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Hotel / Property Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Grand Heritage Residency"
                      value={demoHotelName}
                      onChange={(e) => setDemoHotelName(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="owner@yourhotel.com"
                      value={demoEmail}
                      onChange={(e) => setDemoEmail(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Phone / WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={demoPhone}
                      onChange={(e) => setDemoPhone(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Puri / Jaipur / Manali"
                      value={demoCity}
                      onChange={(e) => setDemoCity(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Approximate Number of Rooms *
                    </label>
                    <select
                      value={demoRooms}
                      onChange={(e) => setDemoRooms(e.target.value)}
                      aria-label="Number of Rooms"
                      className="w-full text-sm bg-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    >
                      <option value="1-10">1 to 10 Rooms</option>
                      <option value="10-20">10 to 20 Rooms</option>
                      <option value="20-30">20 to 30 Rooms</option>
                      <option value="30-50">30 to 50+ Rooms</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Preferred Demo Date *
                    </label>
                    <input
                      type="date"
                      required
                      min={getTodayIst()}
                      value={demoDate}
                      onChange={(e) => setDemoDate(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white font-mono focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[color:var(--ds-accent-light,#E5C687)] block mb-1">
                      Available 15-Min Calendar Slot *
                    </label>
                    <select
                      value={demoPreferredTime}
                      onChange={(e) => setDemoPreferredTime(e.target.value)}
                      aria-label="Available 15-Min Calendar Slot"
                      className="w-full text-sm bg-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/30 rounded-xl px-3.5 py-2.5 text-white focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                    >
                      {DEMO_TIME_SLOTS.map((slot) => {
                        const booked = isDemoSlotBooked(demoDate, slot);
                        return (
                          <option key={slot} value={slot} disabled={booked}>
                            {slot} {booked ? '(Booked)' : '(Available)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDemoModal(false);
                      handleStartOnboard('Trial');
                    }}
                    className="text-xs font-mono text-[color:var(--ds-accent-light,#E5C687)] hover:underline cursor-pointer"
                  >
                    Or Start Your 7-Day Free Trial Now →
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs shadow-md cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule 15-Min Demo</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
{/* HOTELIER GUIDE ARTICLE MODAL (Section 8 Content Strategy) */}
{activeGuideIndex !== null && SEO_HOTELIER_GUIDES[activeGuideIndex] && (
        <div
          onClick={() => setActiveGuideIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1C140E] border border-[color:var(--ds-accent-2,#C9A65B)]/40 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden"
          >
            <div className="bg-[color:var(--ds-primary-2,#120C08)] px-6 py-4 border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-light,#E5C687)] block">
                  DirectStay Hotelier Resource Guide • {SEO_HOTELIER_GUIDES[activeGuideIndex].readTime}
                </span>
                <h3 className="font-serif font-bold text-lg sm:text-xl text-[#FAF6F0]">
                  {SEO_HOTELIER_GUIDES[activeGuideIndex].title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuideIndex(null)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/20 text-[#FAF6F0] border border-[color:var(--ds-accent-2,#C5A059)]/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {SEO_HOTELIER_GUIDES[activeGuideIndex].content.map((para, pIdx) => (
                <p key={pIdx} className="text-sm sm:text-base text-[#EAE0D3] leading-relaxed font-serif">
                  {para}
                </p>
              ))}
              <div className="pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex flex-wrap items-center justify-between gap-3">
                <a
                  href={PUBLIC_SEO_PAGES[SEO_HOTELIER_GUIDES[activeGuideIndex].relatedPage].path}
                  onClick={(e) => {
                    e.preventDefault();
                    const route = SEO_HOTELIER_GUIDES[activeGuideIndex!].relatedPage;
                    setActiveGuideIndex(null);
                    navigateToSeoRoute(route);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[color:var(--ds-accent-light,#E5C687)] hover:underline"
                >
                  <span>{SEO_HOTELIER_GUIDES[activeGuideIndex].relatedLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGuideIndex(null);
                    handleStartOnboard('Trial');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs shadow-md cursor-pointer"
                >
                  <span>Start 7-Day Free Trial</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
{/* ONBOARDING DIALOG WIZARD MODAL */}
    </>
  );
};
