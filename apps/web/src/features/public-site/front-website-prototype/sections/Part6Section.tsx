import React from 'react';
import { Check, ChevronDown, Sparkles, ArrowRight, BookOpen } from 'lucide-react';
import { MobileSwipeGallery } from '../shared';
import { buildPublicSiteData, homeFaqs, pricingCardDisplay } from '@directstay/shared/seo/publicSite';
import { useFrontWebsitePrototype } from '../context';
import { ClientReviews } from './ClientReviews';
import { PricingPageLight } from './PricingPageLight';

export const Part6Section: React.FC = () => {
  const {
    systemWebsite,
    activeSeoPage,
    openFaqIndex,
    setOpenFaqIndex,
    isMainSixSectionPage,
    navigateSeo,
    isSubmittingOnboard,
    pricingCards,
    publishedBlogs,
    handleStartOnboard,
  } = useFrontWebsitePrototype();
  const publicData = buildPublicSiteData({ systemWebsite });
  return (
    <>
{activeSeoPage === 'pricing' && (
      <section id="pricing">
        <PricingPageLight />
      </section>
      )}
{(isMainSixSectionPage || activeSeoPage === 'free-trial') && activeSeoPage !== 'pricing' && (
      <section
        id="pricing"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="max-w-3xl mx-auto text-center space-y-2.5 mb-8 sm:mb-10">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Transparent Subscription Plans
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              DirectStay PMS – Pricing Plans
            </h2>

            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-normal">
              {systemWebsite.pricingSubtitle ||
                'Choose a transparent subscription plan for your property with full access to reservations, room management, GST billing, POS, and reports.'}
            </p>
          </div>

          {/* Pricing Cards Gallery (Swipeable on Mobile, 4-Col Grid on Desktop) */}
          <MobileSwipeGallery
            desktopGridClass="md:grid md:grid-cols-2 xl:grid-cols-4 md:gap-5 lg:gap-6 items-stretch"
            label="Swipe Pricing Plans →"
          >
            {pricingCards.map((plan, idx) => {
              const isHighlighted = Boolean(plan.isPopular ?? plan.isHighlighted);
              // GST total and discount are calculated from the price, not copied from the typed card text.
              const priceDisplay = pricingCardDisplay(plan);
              // A first-year offer: the card's GST text names a regular price above the price.
              const isOfferPlan = priceDisplay.regularPrice !== null;
              // Plans with the OTA channel manager carry the OTA note.
              const isOtaPlan = /channel manager|\bota\b/i.test(`${plan.title || ''} ${plan.description || ''}`);

              return (
                <div
                  key={plan.id || idx}
                  className={
                    isHighlighted
                      ? 'group relative mt-3 md:mt-0 flex flex-col justify-between h-full rounded-2xl bg-gradient-to-b from-[#2B1D13] via-[#1B120C] to-[color:var(--ds-primary-2,#120C08)] border-2 border-[#D4AF6A] p-5 sm:p-6 shadow-[0_18px_45px_rgba(212,175,106,0.14)] hover:-translate-y-1 transition-all duration-300'
                      : 'group relative mt-3 md:mt-0 flex flex-col justify-between h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-5 sm:p-6 shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300'
                  }
                >
                  {(isHighlighted || plan.badgeText) && (
                    <div className="absolute -top-3 right-5 bg-gradient-to-r from-[#E8CB8E] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] text-[10px] uppercase tracking-[0.12em] font-mono font-extrabold px-3 py-0.5 rounded-full shadow-md border border-[#FAF6F0]/30">
                      {plan.badgeText || 'Most Popular'}
                    </div>
                  )}

                  <div className="flex flex-col flex-1">
                    <div className="min-h-[68px]">
                      <h3 className="text-lg sm:text-xl font-serif font-semibold text-[#FAF6F0] tracking-tight flex items-center gap-2">
                        <span>{plan.title}</span>
                        {isHighlighted && <Sparkles className="w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] shrink-0" />}
                      </h3>
                      <p className={`text-xs leading-relaxed mt-1.5 font-medium ${isHighlighted ? 'text-[color:var(--ds-accent-light,#E5C687)]' : 'text-[#C4B5A2]'}`}>
                        {plan.description}
                      </p>
                    </div>

                    {/* Price & GST Block */}
                    <div
                      className={`my-4 py-4 border-y flex flex-col justify-center ${
                        isHighlighted ? 'border-[#D4AF6A]/30' : 'border-[color:var(--ds-accent-2,#C9A65B)]/15'
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span
                          className={`text-3xl sm:text-4xl font-serif font-bold tracking-tight leading-none ${
                            isHighlighted ? 'text-[color:var(--ds-accent-light,#E5C687)]' : 'text-[#FAF6F0]'
                          }`}
                        >
                          {plan.priceText}
                        </span>
                        <span className={`text-xs font-mono ${isHighlighted ? 'text-[#D7C8B5]' : 'text-[#B7A691]'}`}>
                          {plan.periodText}
                        </span>
                        {isOfferPlan && priceDisplay.saveAmount !== null && (
                          <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold">
                            Save ₹{priceDisplay.saveAmount.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      {isOfferPlan && priceDisplay.regularPrice !== null && (
                        <p className="text-xs font-mono text-[#B7A691] mt-1">
                          Regular Price:{' '}
                          <span className="line-through text-rose-300/90">₹{priceDisplay.regularPrice.toLocaleString('en-IN')}</span>
                          <span className="text-[#B7A691]"> · first year offer</span>
                        </p>
                      )}
                      <p
                        className={`text-[11px] font-mono mt-1.5 ${
                          plan.planKey === 'Trial' && !isHighlighted
                            ? 'text-[#9E8D78]'
                            : isHighlighted
                            ? 'text-[color:var(--ds-accent-light,#E5C687)]/90'
                            : 'text-[#D4AF6A]'
                        }`}
                      >
                        {priceDisplay.gstLine}
                      </p>
                    </div>

                    {/* Feature List */}
                    <ul className={`space-y-2 text-xs sm:text-[12.5px] flex-1 ${isHighlighted ? 'text-[#F5EFE6]' : 'text-[#E6DBD0]'}`}>
                      {(plan.features || []).map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-2">
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                              isHighlighted
                                ? 'bg-[#D4AF6A]/20 border border-[color:var(--ds-accent-light,#E5C687)]/50'
                                : 'bg-[#D4AF6A]/12 border border-[#D4AF6A]/30'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 text-[color:var(--ds-accent-light,#E5C687)]" />
                          </span>
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>

                    {isOtaPlan && (
                      <p className="mt-3 pt-2.5 border-t border-[#D4AF6A]/20 text-[10.5px] italic text-[#C7B9A5] leading-relaxed">
                        *OTA connections and synchronization are subject to supported integrations, OTA approvals and third-party charges.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartOnboard(plan.planKey || 'Trial', plan.id)}
                    disabled={isSubmittingOnboard}
                    className={
                      isHighlighted
                        ? 'mt-5 w-full py-3 px-3 bg-gradient-to-r from-[#E8CB8E] via-[#D4AF6A] to-[#B88E42] hover:from-[#F0D7A1] hover:to-[#C89E51] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 shadow-md cursor-pointer disabled:opacity-50 whitespace-normal'
                        : plan.planKey === 'Trial'
                        ? 'mt-5 w-full py-3 px-3 bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] font-semibold text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 border border-[color:var(--ds-accent-2,#C9A65B)]/30 hover:border-[#DFBD78]/60 cursor-pointer disabled:opacity-50 whitespace-normal'
                        : 'mt-5 w-full py-3 px-3 bg-gradient-to-r from-[#E2C281] via-[#D4AF6A] to-[#C29849] hover:from-[#EAD098] hover:to-[#CFA657] text-[#140D08] font-bold text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 shadow-md cursor-pointer disabled:opacity-50 whitespace-normal'
                    }
                  >
                    {plan.planKey === 'Trial' ? 'Onboard Hotel (7-Day Access)' : plan.buttonText || 'Select Package'}
                  </button>
                </div>
              );
            })}
          </MobileSwipeGallery>
        </div>
      </section>
      )}
{/* SECTION 5 ON MAIN PAGE: ABOUT DIRECTSTAY PMS, WHY CHOOSE DIRECTSTAY, VISION & FAQS */}
{isMainSixSectionPage && (
      <section
        id="about"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="max-w-3xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              About DirectStay PMS
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Why Choose DirectStay PMS?
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
              DirectStay combines cloud-based hotel management software, front-desk billing, POS, and direct booking tools into a fast, intuitive platform designed for Indian hospitality teams.
            </p>
          </div>

          <MobileSwipeGallery
            desktopGridClass="md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5"
            label="Swipe Benefits →"
          >
            <div className="h-full rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                15-Minute Rapid Setup
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Onboard your hotel identity, room categories, and GST billing settings in minutes without expensive hardware or IT servers.
              </p>
            </div>
            <div className="h-full rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Zero Commission Direct Bookings
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Keep 100% of your room revenue with flat, transparent SaaS subscriptions and zero per-booking commission fees.
              </p>
            </div>
            <div className="h-full rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Role-Based Staff &amp; Owner Access
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Separate Front-Desk Admin and Hotel Owner logins protect sensitive financial reports and audit logs from unauthorized edits.
              </p>
            </div>
            <div className="h-full rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Dedicated Onboarding Support
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Direct WhatsApp, phone, and email support for staff training, invoice customization, and property setup assistance.
              </p>
            </div>
          </MobileSwipeGallery>

          {/* Vision Statement Card */}
          <div className="rounded-3xl bg-gradient-to-b from-[#1B120C]/90 via-[#140D09]/95 to-[#0F0A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 sm:p-8 text-center shadow-[0_18px_45px_rgba(0,0,0,0.55)]">
            <h3 className="text-xl sm:text-2xl font-serif font-semibold text-[#FAF6F0]">
              {systemWebsite.visionTitle || 'Pioneering Commission-Free Hospitality'}
            </h3>
            <blockquote className="mt-3 text-[#EAE0D3] text-sm sm:text-base leading-relaxed font-serif italic max-w-3xl mx-auto">
              &ldquo;{systemWebsite.visionContent || 'Our vision is to bypass middleman OTAs and empower property owners to retain 100% of their profits.'}&rdquo;
            </blockquote>
          </div>

          {/* Real client reviews from SuperAdmin; hidden while there are none */}
          <ClientReviews data={publicData} />

          {/* Compact FAQs inside About Section */}
          <div className="max-w-5xl mx-auto space-y-3">
            <h3 className="text-lg sm:text-xl font-serif font-semibold text-[#FAF6F0] text-center">
              Frequently Asked Questions About DirectStay Hotel PMS
            </h3>
            {/* Same questions and answers as the FAQ schema and the server-rendered page; prices come from the Pricing cards */}
            {homeFaqs(publicData).map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-gradient-to-b from-[#1B120C]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-4 sm:px-6 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-xs sm:text-sm font-serif font-semibold text-[#FAF6F0]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-6 pb-4 pt-1 text-xs sm:text-sm text-[#C7B9A5] leading-relaxed border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}
{/* HOMEPAGE BLOG SECTION (Managed from SuperAdmin -> Blog Management) */}
{isMainSixSectionPage && publishedBlogs.length > 0 && (
        <section
          id="blog"
          className="relative py-12 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[#150E09] to-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="max-w-3xl mx-auto text-center space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/35 px-3.5 py-1 rounded-full font-bold">
                <BookOpen className="w-3.5 h-3.5 text-[#D4AF6A]" />
                <span>DirectStay Hospitality Blog &amp; Insights</span>
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
                {systemWebsite.blogHeading || 'Latest Hospitality & Hotel Tech Insights'}
              </h2>
              <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
                {systemWebsite.blogSubtitle ||
                  'Practical guides on hotel GST billing, direct booking growth, front-desk automation, and revenue management for Indian hoteliers.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigateSeo('blog')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#241911] hover:bg-[#2F2016] text-[color:var(--ds-accent-light,#E5C687)] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-xs font-mono font-bold cursor-pointer transition-all"
                >
                  <span>Explore All Hospitality Guides →</span>
                </button>
              </div>
            </div>

            <MobileSwipeGallery
              desktopGridClass="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 items-stretch"
              label="Swipe Blog Articles →"
            >
              {publishedBlogs.map((blog) => (
                <article
                  key={blog.id}
                  onClick={() => navigateSeo('blog-article', undefined, blog.slug)}
                  className="group h-full rounded-2xl bg-gradient-to-b from-[#1B130C]/95 to-[#110B07]/95 border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/65 overflow-hidden flex flex-col justify-between shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                >
                  <div>
                    <div className="relative h-48 overflow-hidden bg-[#140D08]">
                      <img
                        src={blog.imageUrl}
                        alt={blog.title}
                        width={800}
                        height={533}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="px-3 py-1 rounded-full bg-[color:var(--ds-primary-2,#120C08)]/90 border border-[color:var(--ds-accent-2,#C9A65B)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-[10px] font-mono uppercase tracking-wider font-bold">
                          {blog.category}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#A89882]">
                        <span>{blog.publishedAt}</span>
                        <span>{blog.readTime || '4 min read'}</span>
                      </div>
                      <h3 className="text-lg font-serif font-bold text-[#FAF6F0] group-hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors leading-snug line-clamp-2">
                        {blog.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed line-clamp-3">
                        {blog.summary || (blog as any).excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-5 pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-[#9E8D78]">
                      By <strong className="text-[#E6DBD0]">{blog.author}</strong>
                    </span>
                    <span className="font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                      <span>Read Article</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </article>
              ))}
            </MobileSwipeGallery>
          </div>
        </section>
      )}
{/* SECTION 6 ON MAIN PAGE: CONTACT US */}
    </>
  );
};
