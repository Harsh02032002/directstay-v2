import React from 'react';
import { Hotel } from 'lucide-react';
import { useFrontWebsitePrototype } from '../context';
import type { PublicSeoPageKey } from '../../seoManager';
import { LANDING_PAGES } from '@directstay/shared/seo/landingPages';

export const Part8Section: React.FC = () => {
  const {
    onNavigateToLogin,
    systemWebsite,
    navigateToSeoRoute,
    publishedCustomPages,
    setActiveCustomPage,
    formattedSupportPhone,
    telHref,
  } = useFrontWebsitePrototype();
  return (
    <>
<footer className="border-t border-[color:var(--ds-accent-2,#C9A65B)]/25 bg-[#080503] text-[#C7B9A5] pb-24 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-[color:var(--ds-accent-2,#C9A65B)]/15">
            {/* Brand Column */}
            <div className="lg:col-span-3 space-y-4">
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
              <ul className="space-y-2 text-xs sm:text-[13px]">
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

            {/* Company & Portals */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                {systemWebsite.footerEnterpriseTitle || 'Company & Portals'}
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px]">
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
                  <a
                    href="/blog/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('blog');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Hospitality Blog &amp; Guides
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onNavigateToLogin}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Sign In
                  </button>
                </li>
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

            {/* Legal & Compliance Pages */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                Legal &amp; Compliance
              </h3>
              <ul className="space-y-2 text-xs sm:text-[13px]">
                <li>
                  <a
                    href="/privacy-policy/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('privacy-policy');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/terms-and-conditions/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('terms-and-conditions');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </a>
                </li>
                <li>
                  <a
                    href="/refund-policy/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('refund-policy');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Refund &amp; Cancellation
                  </a>
                </li>
                <li>
                  <a
                    href="/data-security/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSeoRoute('data-security');
                    }}
                    className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                  >
                    Data Security &amp; Isolation
                  </a>
                </li>
                {(publishedCustomPages || []).map((p) => (
                  <li key={p.id}>
                    <a
                      href={`/page/${p.slug}`}
                      data-testid="footer-custom-page"
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveCustomPage(p);
                      }}
                      className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors text-left cursor-pointer"
                    >
                      {p.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Direct Contact Summary */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-semibold">
                {systemWebsite.footerDirectDeskTitle || 'Direct Desk'}
              </h3>
              <ul className="space-y-2 text-xs text-[#B7A691]">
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
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] sm:text-xs text-[#B7A691]">
                {`© 2026 DirectStay Luxury Cloud PMS. Powered by DirectStay SaaS. • Software Version 3.0 • Email: ${systemWebsite.supportEmail || 'contact@directstay.online'} • Support: ${formattedSupportPhone}`}
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-[11px] text-[#C7B9A5]">
                <a
                  href="/privacy-policy/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('privacy-policy');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2 cursor-pointer"
                >
                  Privacy Policy
                </a>
                <span>•</span>
                <a
                  href="/terms-and-conditions/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('terms-and-conditions');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2 cursor-pointer"
                >
                  Terms &amp; Conditions
                </a>
                <span>•</span>
                <a
                  href="/refund-policy/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('refund-policy');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2 cursor-pointer"
                >
                  Refund Policy
                </a>
                <span>•</span>
                <a
                  href="/data-security/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('data-security');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2 cursor-pointer"
                >
                  Data Security
                </a>
                <span>•</span>
                <a
                  href="/blog/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSeoRoute('blog');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] underline underline-offset-2 cursor-pointer"
                >
                  Blog &amp; Articles
                </a>
              </div>
            </div>
            <p className="text-[11px] text-[#9E8D78]">
              All listed subscription packages are subject to 18% GST (9% CGST + 9% SGST, or 18% IGST outside Odisha).
            </p>
          </div>
        </div>
      </footer>
{/* CALENDLY DEMO BOOKING MODAL: DirectStay PMS — Free 15-Minute Demo (Fires demo_booking conversion event) */}
    </>
  );
};
