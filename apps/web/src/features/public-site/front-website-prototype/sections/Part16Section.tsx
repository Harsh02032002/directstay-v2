import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useFrontWebsitePrototype } from '../context';
import { sanitizeCmsHtml } from '../../../../shared/ui/RichTextEditor';

const GalleryLightboxModal = React.lazy(() =>
  import('./GalleryLightboxModal').then((m) => ({ default: m.GalleryLightboxModal }))
);

export const Part16Section: React.FC = () => {
  const {
    systemWebsite,
    activeCustomPage,
    setActiveCustomPage,
    lightboxSlideIndex,
  } = useFrontWebsitePrototype();
  return (
    <>
{/* CMS CUSTOM PAGE: opens as a full page of its own (URL /page/<slug>), not a popup */}
{activeCustomPage && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#120C08]" data-custom-page>
          <header className="sticky top-0 z-10 bg-[#120C08]/95 backdrop-blur border-b border-luxury-gold-500/15">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveCustomPage(null)}
                className="flex items-center gap-2 text-white font-serif font-bold text-lg cursor-pointer"
              >
                {systemWebsite.logoUrl ? (
                  <img src={systemWebsite.logoUrl} alt={systemWebsite.businessName || 'DirectStay'} className="h-8 w-auto" />
                ) : null}
                <span>{systemWebsite.businessName || 'DirectStay'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCustomPage(null)}
                className="text-luxury-brown-200 hover:text-white px-3 py-1.5 text-xs border border-luxury-brown-100/15 rounded-lg bg-white/5 cursor-pointer"
                data-custom-page-home
              >
                ← Home
              </button>
            </div>
          </header>
          <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <h1 className="font-serif font-bold text-3xl sm:text-4xl text-white leading-tight">{activeCustomPage.title}</h1>
            {(activeCustomPage.featuredImageUrl || activeCustomPage.imageUrl) && (
              <img
                src={activeCustomPage.featuredImageUrl || activeCustomPage.imageUrl}
                alt={activeCustomPage.featuredImageAlt || activeCustomPage.seo?.imageAlt || activeCustomPage.title}
                className="w-full max-h-[420px] object-cover rounded-2xl border border-luxury-gold-500/20"
              />
            )}
            <div
              className="ds-cms-page text-base text-[#e2d5c5]/90 leading-relaxed font-sans"
              dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(activeCustomPage.content || '') }}
            />
            {activeCustomPage.linkUrl && (
              <div className="pt-2">
                <a
                  href={activeCustomPage.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-luxury-gold-500 to-[#8C7355] text-luxury-brown-950 font-serif font-bold text-xs rounded-xl"
                >
                  <span>{activeCustomPage.linkText || 'Learn More'}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            )}
          </article>
          <style>{`
            .ds-cms-page h2{font-family:Georgia,serif;font-weight:700;font-size:1.6rem;color:#fff;margin:2rem 0 .75rem}
            .ds-cms-page h3{font-weight:700;font-size:1.2rem;color:#fff;margin:1.5rem 0 .5rem}
            .ds-cms-page p{margin:0 0 1rem}
            .ds-cms-page ul,.ds-cms-page ol{margin:0 0 1rem 1.25rem}
            .ds-cms-page ul{list-style:disc}.ds-cms-page ol{list-style:decimal}
            .ds-cms-page li{margin:.25rem 0}
            .ds-cms-page a{color:#e8c98a;text-decoration:underline}
            .ds-cms-page img{max-width:100%;height:auto;border-radius:12px}
            .ds-cms-page table{width:100%;border-collapse:collapse;margin:0 0 1rem}
            .ds-cms-page td,.ds-cms-page th{border:1px solid rgba(232,201,138,.2);padding:.5rem}
          `}</style>
        </div>
      )}
{/* FULL-SCREEN /ADMIN SCREENSHOT LIGHTBOX ZOOM MODAL */}
{lightboxSlideIndex !== null && (
        <React.Suspense fallback={null}>
          <GalleryLightboxModal />
        </React.Suspense>
      )}
    </>
  );
};
