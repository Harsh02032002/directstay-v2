import React from 'react';
import { Check, ChevronDown, Sparkles, ArrowRight, BookOpen } from 'lucide-react';
import { PUBLIC_SEO_PAGES, SEO_HOTELIER_GUIDES, trackSeoConversionEvent, isCmsItemPublished } from '../../seoManager';
import { buildDirectStayWhatsappUrl, DEFAULT_WHATSAPP_NUMBER } from '../../../../shared/ui/WhatsAppSupportWidget';
import { buildPublicSiteData, homeFaqs, pricingCardDisplay } from '@directstay/shared/seo/publicSite';
import { useFrontWebsite } from '../context';

export const Part3Section: React.FC = () => {
  const {
    systemWebsite,
    setActiveCustomPage,
    setActiveGuideIndex,
    openFaqIndex,
    setOpenFaqIndex,
    navigateToSeoRoute,
    isSubmittingOnboard,
    pricingCards,
    handleStartOnboard,
  } = useFrontWebsite();
  return (
    <>
<section
        id="why-directstay"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-3xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Built for Modern Hotels, Resorts &amp; Boutique Stays
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Why Choose DirectStay PMS?
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed">
              DirectStay combines cloud-based hotel management software, front-desk billing, POS, and direct booking tools into a fast, intuitive platform designed for Indian hospitality teams.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                15-Minute Rapid Setup
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Onboard your hotel identity, room categories, and GST billing settings in minutes without expensive hardware or IT servers.
              </p>
            </div>
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Zero Commission Direct Bookings
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Keep 100% of your room revenue with flat, transparent SaaS subscriptions and zero per-booking commission fees.
              </p>
            </div>
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Role-Based Staff &amp; Owner Access
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Separate Front-Desk Admin and Hotel Owner logins protect sensitive financial reports and audit logs from unauthorized edits.
              </p>
            </div>
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-2">
              <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                Dedicated Onboarding Support
              </h3>
              <p className="text-xs text-[#C7B9A5] leading-relaxed">
                Direct WhatsApp, phone, and email support for staff training, invoice customization, and property setup assistance.
              </p>
            </div>
          </div>
        </div>
      </section>
{/* H2 SECTION 6: START YOUR 7-DAY FREE TRIAL / PRICING PLANS SECTION */}
<section
        id="pricing"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#0E0906] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="max-w-3xl mx-auto text-center space-y-2.5 mb-8 sm:mb-10">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              DirectStay PMS – Simple. Powerful. Affordable.
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              DirectStay PMS – Pricing Plans
            </h2>

            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-normal">
              {systemWebsite.pricingSubtitle ||
                'Try DirectStay PMS free for 7 days with full access to reservations, room management, GST billing, POS, and reports. No credit card required to start — choose a transparent subscription plan anytime.'}
            </p>
          </div>

          {/* Pricing Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 lg:gap-6 items-stretch">
            {pricingCards.map((plan, idx) => {
              const isHighlighted = Boolean(plan.isPopular ?? plan.isHighlighted);
              // GST total and discount are calculated from the price, not copied from the typed card text.
              const priceDisplay = pricingCardDisplay(plan);
              const isAnnualSpecial =
                plan.planKey === 'HalfYearly' ||
                String(plan.title || '').toLowerCase().includes('annual') ||
                String(plan.priceText || '').includes('5,999');
              const isPremiumPack =
                plan.planKey === 'Yearly' ||
                String(plan.title || '').toLowerCase().includes('premium') ||
                String(plan.priceText || '').includes('17,000') ||
                String(plan.priceText || '').includes('18,000') ||
                String(plan.priceText || '').includes('12,999');

              return (
                <div
                  key={plan.id || idx}
                  className={
                    isHighlighted
                      ? 'group relative flex flex-col justify-between h-full rounded-2xl bg-gradient-to-b from-[#2B1D13] via-[#1B120C] to-[color:var(--ds-primary-2,#120C08)] border-2 border-[#D4AF6A] p-5 sm:p-6 shadow-[0_18px_45px_rgba(212,175,106,0.14)] hover:-translate-y-1 transition-all duration-300'
                      : 'group relative flex flex-col justify-between h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-5 sm:p-6 shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300'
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
                        {isAnnualSpecial && priceDisplay.discountPercent !== null && (
                          <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold">
                            {priceDisplay.discountPercent}% OFF
                          </span>
                        )}
                      </div>
                      {isAnnualSpecial && priceDisplay.regularPrice !== null && !/regular/i.test(String(plan.gstText || '')) && (
                        <p className="text-xs font-mono text-[#B7A691] mt-1">
                          Regular Price:{' '}
                          <span className="line-through text-rose-300/90">₹{priceDisplay.regularPrice.toLocaleString('en-IN')}</span>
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

                    {isPremiumPack && (
                      <p className="mt-3 pt-2.5 border-t border-[#D4AF6A]/20 text-[10.5px] italic text-[#C7B9A5] leading-relaxed">
                        *OTA connections and synchronization are subject to supported integrations, OTA approvals and third-party charges.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartOnboard(plan.planKey || 'Trial')}
                    disabled={isSubmittingOnboard}
                    className={
                      isHighlighted
                        ? 'mt-5 w-full py-3 px-3 bg-gradient-to-r from-[#E8CB8E] via-[#D4AF6A] to-[#B88E42] hover:from-[#F0D7A1] hover:to-[#C89E51] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 shadow-md cursor-pointer disabled:opacity-50 whitespace-normal'
                        : plan.planKey === 'Trial'
                        ? 'mt-5 w-full py-3 px-3 bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] font-semibold text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 border border-[color:var(--ds-accent-2,#C9A65B)]/30 hover:border-[#DFBD78]/60 cursor-pointer disabled:opacity-50 whitespace-normal'
                        : 'mt-5 w-full py-3 px-3 bg-gradient-to-r from-[#E2C281] via-[#D4AF6A] to-[#C29849] hover:from-[#EAD098] hover:to-[#CFA657] text-[#140D08] font-bold text-xs sm:text-[13px] tracking-wide rounded-xl transition-all duration-200 shadow-md cursor-pointer disabled:opacity-50 whitespace-normal'
                    }
                  >
                    {plan.planKey === 'Trial' ? 'Start 7-Day Free Trial' : plan.buttonText || 'Select Package'}
                  </button>
                  {systemWebsite.hasWhatsapp !== false && (
                    <a
                      href={buildDirectStayWhatsappUrl({
                        phone: systemWebsite.whatsappNumber || systemWebsite.supportPhone || DEFAULT_WHATSAPP_NUMBER,
                        context: 'pricing',
                        packageName: `${plan.title} (${plan.priceText} ${plan.periodText})`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackSeoConversionEvent('whatsapp_click', {
                          leadSource: 'WhatsApp',
                          pagePath: '/pricing/',
                        })
                      }
                      className="mt-2 w-full py-2 px-3 rounded-xl border border-emerald-500/35 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 text-[11px] font-mono font-bold flex items-center justify-center gap-1.5 transition-all"
                    >
                      <span>💬 Ask on WhatsApp ({systemWebsite.whatsappNumber || DEFAULT_WHATSAPP_NUMBER})</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
{/* H2 SECTION 7: FREQUENTLY ASKED QUESTIONS ABOUT HOTEL PMS & HOTELIER GUIDES */}
<section
        id="faq"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Setup, Features, Pricing, Data Security &amp; Support
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              Frequently Asked Questions About Hotel PMS
            </h2>
            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
              Answers to common questions from hotel owners and managers about setting up DirectStay PMS, 7-day free trial terms, GST billing, data security, and support.
            </p>
          </div>

          <div className="space-y-3">
            {homeFaqs(buildPublicSiteData({ systemWebsite })).map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-gradient-to-b from-[#1B120C]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-4 sm:px-6 py-4 text-left flex items-center justify-between gap-3 sm:gap-4 cursor-pointer whitespace-normal min-w-0"
                  >
                    <h3 className="text-sm sm:text-base font-serif font-semibold text-[#FAF6F0] whitespace-normal break-words min-w-0 flex-1">
                      {item.q}
                    </h3>
                    <ChevronDown
                      className={`w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 pt-1 text-xs sm:text-sm text-[#C7B9A5] leading-relaxed border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hotelier Knowledge Base & Guides (Section 8 Content Strategy) */}
          <div className="pt-8 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF6A] block">
                  Hotel Management Knowledge Base
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-semibold text-[#FAF6F0] mt-1">
                  Practical Guides for Hotel Owners &amp; Managers
                </h3>
              </div>
              <p className="text-xs text-[#B7A691] max-w-md">
                Click any guide to read actionable hospitality advice on choosing and operating a hotel property management system.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {SEO_HOTELIER_GUIDES.map((guide, gIdx) => (
                <div
                  key={guide.id}
                  className="rounded-2xl bg-[#150E0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-5 flex flex-col justify-between gap-4 transition-all"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[color:var(--ds-accent-light,#E5C687)]">
                      <BookOpen className="w-3 h-3" />
                      <span>{guide.readTime}</span>
                    </span>
                    <h3 className="text-sm sm:text-base font-serif font-bold text-[#FAF6F0] leading-snug">
                      {guide.title}
                    </h3>
                    <p className="text-xs text-[#C4B5A2] leading-relaxed">
                      {guide.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveGuideIndex(gIdx)}
                      className="text-xs font-mono font-semibold text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Read Guide</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <a
                      href={PUBLIC_SEO_PAGES[guide.relatedPage].path}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToSeoRoute(guide.relatedPage);
                      }}
                      className="text-[11px] text-[#B7A691] hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2"
                    >
                      {guide.relatedLabel}
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Published & Live-Scheduled CMS Blog Posts */}
            {Array.isArray(systemWebsite.blogs) &&
              systemWebsite.blogs.filter((b) => b && isCmsItemPublished(b)).length > 0 && (
                <div className="pt-8 mt-6 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 space-y-4">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF6A] block">
                      {systemWebsite.blogHeading || 'Latest DirectStay Blog Posts'}
                    </span>
                    <h3 className="text-lg sm:text-xl font-serif font-semibold text-[#FAF6F0] mt-1">
                      {systemWebsite.blogSubtitle || 'Hospitality Insights, OTA Strategies & PMS Updates'}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {systemWebsite.blogs
                      .filter((b) => b && isCmsItemPublished(b))
                      .map((blog) => (
                        <article
                          key={blog.id}
                          className="rounded-2xl bg-[#150E0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 overflow-hidden flex flex-col justify-between transition-all"
                        >
                          <div>
                            {blog.imageUrl && (
                              <img
                                src={blog.imageUrl}
                                alt={blog.featuredImageAlt || blog.seo?.imageAlt || blog.title}
                                width={800}
                                height={533}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-40 object-cover border-b border-[color:var(--ds-accent-2,#C9A65B)]/15"
                              />
                            )}
                            <div className="p-4 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[color:var(--ds-accent-light,#E5C687)]">
                                <span className="uppercase">{blog.category || 'Hospitality'}</span>
                                <span className="text-[#B7A691]">{blog.publishedAt}</span>
                              </div>
                              <h4 className="text-sm sm:text-base font-serif font-bold text-[#FAF6F0] leading-snug">
                                {blog.title}
                              </h4>
                              <p className="text-xs text-[#C4B5A2] leading-relaxed line-clamp-3">
                                {blog.summary}
                              </p>
                              {Array.isArray(blog.tags) && blog.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {blog.tags.slice(0, 4).map((t, ti) => (
                                    <span
                                      key={ti}
                                      className="px-2 py-0.5 rounded-full bg-[color:var(--ds-accent-2,#C9A65B)]/10 border border-[color:var(--ds-accent-2,#C9A65B)]/25 text-[10px] font-mono text-[color:var(--ds-accent-light,#E5C687)]"
                                    >
                                      #{t}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="px-4 py-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveCustomPage({
                                  id: blog.id,
                                  title: blog.title,
                                  slug: blog.slug || blog.id,
                                  content: blog.content,
                                  imageUrl: blog.imageUrl,
                                  featuredImageAlt: blog.featuredImageAlt || blog.seo?.imageAlt,
                                  tags: blog.tags,
                                  category: blog.category,
                                  published: true,
                                  seo: blog.seo,
                                })
                              }
                              className="text-xs font-mono font-semibold text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>Read Article</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <span className="text-[10px] font-mono text-[#9E8D78]">
                              {blog.readTime || '4 min read'}
                            </span>
                          </div>
                        </article>
                      ))}
                  </div>
                </div>
              )}
          </div>
        </div>
      </section>
{/* OUR VISION SECTION */}
    </>
  );
};
