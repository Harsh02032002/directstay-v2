import React from 'react';
import { Hotel, ArrowRight, Phone, Mail, MapPin } from 'lucide-react';
import { INITIAL_CUSTOM_PAGES } from '../../../../data/dummyData';
import { trackSeoConversionEvent, type PublicSeoPageKey } from '../../seoManager';
import { LANDING_PAGES } from '@directstay/shared/seo/landingPages';
import { useFrontWebsite } from '../context';

export const Part5Section: React.FC = () => {
  const {
    onNavigateToLogin,
    systemWebsite,
    setActiveCustomPage,
    contactFormTopic,
    setContactFormTopic,
    contactFormName,
    setContactFormName,
    contactFormHotel,
    setContactFormHotel,
    contactFormPhone,
    setContactFormPhone,
    contactFormMessage,
    setContactFormMessage,
    contactFormSubmitted,
    publishedCustomPages,
    navigateToSeoRoute,
    openNamedCustomPage,
    formattedSupportPhone,
    whatsappNumberDigits,
    telHref,
    whatsappHref,
    handleContactFormSubmit,
  } = useFrontWebsite();
  return (
    <>
<section
        id="contact"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-[#0B0705] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Section Header */}
          <div className="max-w-2xl mx-auto text-center space-y-2.5">
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              {systemWebsite.contactHeading || "Let's Discuss Your Growth"}
            </h3>

            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-xl mx-auto font-normal">
              {systemWebsite.contactSubtitle ||
                'Get in touch directly with our support specialists for product demonstrations, subscription enquiries, onboarding and hotel management software support.'}
            </p>
          </div>

          {/* 3 Equal-Height Contact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 items-stretch">
            {/* Card 1: Email Us */}
            <div className="group rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <Mail className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactEmailTitle || 'Email Us'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactEmailSubtitle || 'Direct Enterprise & Onboarding Desk'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <a
                  href={`mailto:${systemWebsite.supportEmail}`}
                  className="text-xs sm:text-sm text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] hover:underline font-mono font-medium break-all transition-colors"
                >
                  {systemWebsite.supportEmail}
                </a>
              </div>
            </div>

            {/* Card 2: Call Helpline */}
            <div className="group rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <Phone className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactPhoneTitle || 'Call Helpline'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactPhoneSubtitle || 'Priority Setup & Technical Support Line'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <a
                  href={telHref}
                  className="text-sm sm:text-base text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] hover:underline font-mono font-bold tracking-wide transition-colors"
                >
                  {formattedSupportPhone}
                </a>
              </div>
            </div>

            {/* Card 3: Headquarters */}
            <div className="group rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <MapPin className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactAddressTitle || 'Headquarters'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactAddressSubtitle || 'Registered Hospitality Operations Hub'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <p className="text-xs sm:text-sm text-[#EAE0D3] font-serif leading-relaxed">
                  {systemWebsite.contactAddress}
                </p>
              </div>
            </div>
          </div>

          {/* Direct Contact & Demo Enquiry Form (Fires contact_form_submission event) */}
          <div className="rounded-2xl bg-gradient-to-b from-[#1B120C]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 sm:p-8 shadow-[0_14px_35px_rgba(0,0,0,0.45)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] block">
                  Demo &amp; Subscription Enquiry Desk
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                  Send an Enquiry or Request Onboarding Support
                </h3>
                <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                  Share your hotel details below and our DirectStay onboarding specialists will assist you with a live product demonstration, room inventory setup, or custom GST invoice configuration.
                </p>
              </div>

              <form onSubmit={handleContactFormSubmit} className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={contactFormName}
                  onChange={(e) => setContactFormName(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Hotel / Property Name"
                  value={contactFormHotel}
                  onChange={(e) => setContactFormHotel(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone / WhatsApp Number *"
                  value={contactFormPhone}
                  onChange={(e) => setContactFormPhone(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <select
                  value={contactFormTopic}
                  onChange={(e) => setContactFormTopic(e.target.value)}
                  aria-label="Enquiry Topic"
                  className="w-full text-xs sm:text-sm bg-[#140D09] border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                >
                  <option value="Product Demo">Request Product Demo</option>
                  <option value="7-Day Free Trial Setup">7-Day Free Trial Setup</option>
                  <option value="Subscription Pricing">Subscription Pricing Enquiry</option>
                  <option value="Technical Support">Hotel PMS Technical Support</option>
                </select>
                <textarea
                  rows={2}
                  placeholder="Tell us about your hotel rooms or requirements (optional)"
                  value={contactFormMessage}
                  onChange={(e) => setContactFormMessage(e.target.value)}
                  className="sm:col-span-2 w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none resize-none"
                />
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[#9E8D78]">
                    {contactFormSubmitted
                      ? '✓ Enquiry recorded! Our onboarding specialist will contact you shortly.'
                      : 'We respect your privacy and never share hotel contact details.'}
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs tracking-wide shadow-md cursor-pointer"
                  >
                    <span>Submit Hotel Enquiry</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
{/* FLOATING WHATSAPP BUTTON (Fires whatsapp_click event) */}
{systemWebsite.hasWhatsapp !== false && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackSeoConversionEvent('whatsapp_click', {
              leadSource: 'WhatsApp',
              pagePath: typeof window !== 'undefined' ? window.location.pathname : '/'
            })
          }
          aria-label="Chat on WhatsApp"
          title={`WhatsApp Live Chat (+${whatsappNumberDigits})`}
          className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#20BD5A] text-white flex items-center justify-center shadow-[0_8px_28px_rgba(37,211,102,0.45)] hover:shadow-[0_12px_36px_rgba(37,211,102,0.65)] hover:scale-105 active:scale-95 transition-all duration-200 border-2 border-white/25 cursor-pointer"
        >
          <svg
            className="w-7 h-7 fill-current"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.37a9.85 9.85 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.89-9.89 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
          </svg>
        </a>
      )}
{/* FOOTER */}
<footer className="border-t border-[color:var(--ds-accent-2,#C9A65B)]/20 bg-[#080503] text-[#C7B9A5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-[color:var(--ds-accent-2,#C9A65B)]/15">
            {/* Brand Column */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                {systemWebsite.logoUrl ? (
                  <img
                    src={systemWebsite.logoUrl}
                    alt={`${systemWebsite.businessName || 'DirectStay'} Hotel Management Software Logo`}
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    className="w-10 h-10 object-cover rounded-xl border border-[#DFBD78]/40"
                  />
                ) : (
                  <div className="w-10 h-10 bg-gradient-to-b from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B68D43] rounded-xl flex items-center justify-center text-[color:var(--ds-primary-2,#120C08)] border border-[#F5DFA3]/40">
                    <Hotel className="w-5 h-5 stroke-[2.2]" />
                  </div>
                )}
                <div className="text-left leading-tight">
                  <span className="text-[9.5px] uppercase font-mono tracking-[0.2em] text-[#D4AF6A] block font-bold">
                    {systemWebsite.footerTagline || 'Boutique SaaS System'}
                  </span>
                  <span className="font-serif font-bold text-[#FAF6F0] text-xl tracking-tight">
                    {systemWebsite.businessName || 'DirectStay'}
                  </span>
                </div>
              </div>
              <p className="text-xs sm:text-[13px] text-[#A89882] leading-relaxed max-w-sm">
                {systemWebsite.footerDescription ||
                  'Commission-free Hotel Property Management & Direct Booking SaaS built for independent boutique hotels, resorts, and heritage stays.'}
              </p>
            </div>

            {/* Platform Navigation (Internal SEO Links) */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                {systemWebsite.footerPlatformTitle || 'Hotel PMS Solutions'}
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px]">
                <li>
                  <a
                    href="/features/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('features', 'features');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Hotel PMS Features
                  </a>
                </li>
                <li>
                  <a
                    href="/hotel-reservation-software/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('hotel-reservation-software', 'reservations');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Hotel Reservation Software
                  </a>
                </li>
                <li>
                  <a
                    href="/hotel-billing-software/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('hotel-billing-software', 'billing');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Hotel Billing &amp; Invoice Software
                  </a>
                </li>
                {LANDING_PAGES.filter((lp) => lp.slug !== 'hotel-reservation-software' && lp.slug !== 'hotel-billing-software').map((lp) => (
                  <li key={lp.slug}>
                    <a
                      href={`/${lp.slug}/`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToSeoRoute(lp.slug as PublicSeoPageKey);
                      }}
                      className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                    >
                      {lp.breadcrumb}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="/pricing/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('pricing', 'pricing');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Hotel Management Software Pricing
                  </a>
                </li>
                <li>
                  <a
                    href="/free-trial/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('free-trial', 'pricing');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    7-Day Free Trial
                  </a>
                </li>
              </ul>
            </div>

            {/* Architecture & Portals */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                {systemWebsite.footerEnterpriseTitle || 'Company & Portals'}
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-[13px]">
                <li>
                  <a
                    href="/about/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('about', 'vision');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    About DirectStay PMS
                  </a>
                </li>
                <li>
                  <a
                    href="/contact/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('contact', 'contact');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Contact &amp; Product Demo
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openNamedCustomPage('security', INITIAL_CUSTOM_PAGES[1])}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Data Security &amp; Isolation
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onNavigateToLogin}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    {systemWebsite.navSignInText || 'Sign In Console'}
                  </button>
                </li>
                {publishedCustomPages
                  .filter((p) => p.showInFooter !== false)
                  .slice(0, 6)
                  .map((p) => (
                    <li key={`footer-cms-${p.id}`}>
                      <a
                        href={`/page/${p.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setActiveCustomPage(p);
                          if (typeof window !== 'undefined') {
                            window.history.pushState({}, '', `/page/${p.slug}`);
                          }
                        }}
                        className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                      >
                        {p.title}
                      </a>
                    </li>
                  ))}
                <li>
                  <a
                    href="/sitemap.xml"
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    XML Sitemap
                  </a>
                </li>
              </ul>
            </div>

            {/* Direct Contact Summary */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                {systemWebsite.footerDirectDeskTitle || 'Direct Desk'}
              </h3>
              <ul className="space-y-2.5 text-xs text-[#B7A691]">
                <li>
                  <a
                    href={`mailto:${systemWebsite.supportEmail}`}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] break-all font-mono transition-colors"
                  >
                    {systemWebsite.supportEmail}
                  </a>
                </li>
                <li>
                  <a
                    href={telHref}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] font-mono font-semibold transition-colors"
                  >
                    {formattedSupportPhone}
                  </a>
                </li>
                <li className="text-[11px] text-[#9E8D78] leading-relaxed">
                  {systemWebsite.contactAddress}
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Legal & Tax Disclaimer Bar */}
          <div className="pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-[#9E8D78] text-center md:text-left">
            <p className="font-mono text-[11px] sm:text-xs text-[#B7A691]">
              {`© 2026 DirectStay Luxury Cloud PMS. Powered by DirectStay SaaS. • Software Version 3.0 • Email: ${systemWebsite.supportEmail || 'contact@directstay.online'} • Support: ${formattedSupportPhone}`}
            </p>
            <p className="text-[11px] text-[#9E8D78]">
              {systemWebsite.footerGstDisclaimer ||
                'All listed premium plan packages are subject to 18% GST standard regulations.'}
            </p>
          </div>
        </div>
      </footer>
{/* CALENDLY DEMO BOOKING MODAL: DirectStay PMS — Free 15-Minute Demo (Fires demo_booking conversion event) */}
    </>
  );
};
