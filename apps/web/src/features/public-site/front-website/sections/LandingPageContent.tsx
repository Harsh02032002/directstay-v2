import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { findLandingPage, LANDING_PAGES } from '@directstay/shared/seo/landingPages';
import { buildPublicSiteData, routeFaqs, resolvePublicRoute } from '@directstay/shared/seo/publicSite';
import type { PublicSeoPageKey } from '../../seoManager';

/**
 * Body of an SEO landing page (/hotel-channel-manager/, /hotel-pos-software/ …). The text is the shared copy the
 * server also puts in the page HTML, and the FAQs are the same ones as the FAQPage schema.
 */
export const LandingPageContent: React.FC<{
  slug: string;
  systemWebsite: any;
  navigateSeo: (key: PublicSeoPageKey) => void;
}> = ({ slug, systemWebsite, navigateSeo }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const page = findLandingPage(slug);
  if (!page) return null;
  const data = buildPublicSiteData({ systemWebsite });
  const route = resolvePublicRoute(`/${page.slug}/`, data);
  const faqs = route ? routeFaqs(route, data) : page.faqs;
  const related = page.related.map((r) => LANDING_PAGES.find((p) => p.slug === r)).filter(Boolean) as typeof LANDING_PAGES;

  const link = (key: string, label: string) => (
    <a
      key={key}
      href={`/${key}/`}
      onClick={(e) => {
        e.preventDefault();
        navigateSeo(key as PublicSeoPageKey);
      }}
      className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#1D140E] border border-[color:var(--ds-accent-2,#C5A059)]/35 text-[#E8DCCB] hover:text-[color:var(--ds-accent-light,#E5C687)] text-xs font-semibold"
    >
      {label}
    </a>
  );

  return (
    <div className="pt-6 border-t border-[color:var(--ds-accent-2,#C5A059)]/15 space-y-8 max-w-4xl">
      <p className="text-sm sm:text-base text-[#DED2C2] leading-relaxed">{page.intro}</p>

      {page.sections.map((section) => (
        <section key={section.h2} className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">{section.h2}</h2>
          {section.paragraphs.map((text, i) => (
            <p key={i} className="text-sm text-[#D5C7B4] leading-relaxed">
              {text}
            </p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#D5C7B4] leading-relaxed">
              {section.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
          {section.h3s && section.h3s.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {section.h3s.map((sub) => (
                <div key={sub.h3} className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 p-4 space-y-1.5">
                  <h3 className="text-sm sm:text-base font-serif font-bold text-[#FAF6F0]">{sub.h3}</h3>
                  <p className="text-xs sm:text-sm text-[#D5C7B4] leading-relaxed">{sub.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      {faqs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)]">Frequently asked questions</h2>
          <div className="space-y-2.5">
            {faqs.map((f, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={f.q} className="rounded-2xl bg-[#18110B] border border-[color:var(--ds-accent-2,#C5A059)]/25 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <h3 className="text-sm sm:text-base font-serif font-semibold text-[#FAF6F0] min-w-0 flex-1 break-words">{f.q}</h3>
                    <ChevronDown className={`w-4 h-4 text-[color:var(--ds-accent-light,#E5C687)] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <div className="px-4 pb-4 text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">{f.a}</div>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <nav aria-label="Related solutions" className="space-y-2">
          <h2 className="text-base font-serif font-bold text-[#FAF6F0]">Related solutions</h2>
          <div className="flex flex-wrap gap-2">
            {related.map((r) => link(r.slug, r.breadcrumb))}
            {link('pricing', 'Pricing')}
            {link('features', 'All features')}
          </div>
        </nav>
      )}
    </div>
  );
};
