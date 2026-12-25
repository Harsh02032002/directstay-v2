import React from 'react';
import { Quote } from 'lucide-react';
import type { PublicSiteData } from '@directstay/shared/seo/publicSite';
import { MobileSwipeGallery } from '../shared';

/**
 * Real client reviews entered in SuperAdmin -> Website CMS -> Client Testimonials.
 * Hidden until at least one review exists. Stars only when the client gave a rating.
 * The server renders the same reviews into the page HTML (publicSite.ts testimonialsHtml).
 */
export const ClientReviews: React.FC<{ data: PublicSiteData }> = ({ data }) => {
  if (!data.testimonials.length) return null;
  return (
    <div id="reviews" className="space-y-5">
      <div className="max-w-3xl mx-auto text-center space-y-2">
        <h3 className="text-xl sm:text-2xl font-serif font-semibold text-[#FAF6F0]">
          {data.testimonialsHeading || 'What Hotel Owners Say About DirectStay'}
        </h3>
        {data.testimonialsSubtitle && (
          <p className="text-[#C7B9A5] text-sm leading-relaxed">{data.testimonialsSubtitle}</p>
        )}
      </div>
      <MobileSwipeGallery
        desktopGridClass="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5"
        label="Swipe Reviews →"
      >
        {data.testimonials.map((t, idx) => (
          <figure
            key={`${t.authorName}-${idx}`}
            className="h-full flex flex-col gap-3 rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <Quote className="w-5 h-5 text-[color:var(--ds-accent-light,#E5C687)]/70 shrink-0" aria-hidden="true" />
              {t.rating > 0 && (
                <span
                  className="text-sm tracking-wider text-[color:var(--ds-accent-light,#E5C687)]"
                  role="img"
                  aria-label={`Rated ${t.rating} out of 5`}
                >
                  {'★'.repeat(t.rating)}
                  <span className="text-[#5A4A3A]">{'★'.repeat(5 - t.rating)}</span>
                </span>
              )}
            </div>
            <blockquote className="flex-1 text-sm text-[#EAE0D3] leading-relaxed whitespace-pre-line">
              {t.content}
            </blockquote>
            <figcaption className="pt-2 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
              <span className="block text-sm font-serif font-bold text-[#FAF6F0]">{t.authorName}</span>
              {t.hotelName && <span className="block text-xs text-[#C7B9A5]">{t.hotelName}</span>}
            </figcaption>
          </figure>
        ))}
      </MobileSwipeGallery>
    </div>
  );
};
