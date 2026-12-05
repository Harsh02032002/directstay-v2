import React from 'react';
import { Check, ArrowRight } from 'lucide-react';
import { ADMIN_GALLERY_SLIDES } from '../shared';
import { useFrontWebsitePrototype } from '../context';

export const Part16Section: React.FC = () => {
  const {
    systemWebsite,
    activeCustomPage,
    setActiveCustomPage,
    lightboxSlideIndex,
    setLightboxSlideIndex,
    handleStartOnboard,
  } = useFrontWebsitePrototype();
  return (
    <>
{/* CMS CUSTOM PAGE READER MODAL */}
{activeCustomPage && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="bg-[#1C140E] border border-luxury-gold-500/30 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden relative">
            <div className="bg-[#120C08] p-6 border-b border-luxury-gold-500/10 flex justify-between items-center">
              <div>
                <span className="text-[9px] font-mono text-luxury-gold-400 uppercase tracking-widest font-black block">
                  {systemWebsite.businessName || 'DirectStay'} • Information Page
                </span>
                <h3 className="font-serif font-bold text-xl text-white">{activeCustomPage.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveCustomPage(null)}
                className="text-luxury-brown-300 hover:text-white px-3 py-1.5 text-xs border border-luxury-brown-100/10 rounded-lg bg-white/5 cursor-pointer"
              >
                ✕ Close
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {activeCustomPage.imageUrl && (
                <img
                  src={activeCustomPage.imageUrl}
                  alt={activeCustomPage.title}
                  className="w-full h-56 object-cover rounded-2xl border border-luxury-gold-500/20"
                />
              )}
              <div className="text-sm text-[#e2d5c5]/85 leading-relaxed whitespace-pre-line font-sans">
                {activeCustomPage.content}
              </div>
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
            </div>
          </div>
        </div>
      )}
{/* FULL-SCREEN /ADMIN SCREENSHOT LIGHTBOX ZOOM MODAL */}
{lightboxSlideIndex !== null && ADMIN_GALLERY_SLIDES[lightboxSlideIndex] && (
        <div
          onClick={() => setLightboxSlideIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#140D09] border-2 border-[#D4AF6A]/45 rounded-2xl sm:rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] max-w-6xl w-full overflow-hidden flex flex-col max-h-[94vh]"
          >
            {/* Top Bar */}
            <div className="bg-[#0C0805] px-4 sm:px-6 py-3.5 border-b border-[#C9A65B]/25 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#120C08] bg-[#E5C687] px-2.5 py-0.5 rounded-full font-extrabold shrink-0">
                  Screen {lightboxSlideIndex + 1} / {ADMIN_GALLERY_SLIDES.length}
                </span>
                <span className="text-[11px] font-mono text-[#E5C687] bg-[#1F150E] border border-[#C9A65B]/35 px-2.5 py-0.5 rounded-md truncate">
                  {ADMIN_GALLERY_SLIDES[lightboxSlideIndex].routeBadge}
                </span>
                <h3 className="text-sm sm:text-lg font-serif font-bold text-[#FAF6F0] truncate">
                  {ADMIN_GALLERY_SLIDES[lightboxSlideIndex].title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxSlideIndex((prev) =>
                      prev !== null
                        ? (prev - 1 + ADMIN_GALLERY_SLIDES.length) % ADMIN_GALLERY_SLIDES.length
                        : 0
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] border border-[#C9A65B]/35 text-xs font-mono cursor-pointer"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxSlideIndex((prev) =>
                      prev !== null ? (prev + 1) % ADMIN_GALLERY_SLIDES.length : 0
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] border border-[#C9A65B]/35 text-xs font-mono cursor-pointer"
                >
                  Next →
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxSlideIndex(null)}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/40 text-xs font-mono font-bold cursor-pointer"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            {/* Screenshot Image */}
            <div className="bg-black flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4">
              <img
                src={ADMIN_GALLERY_SLIDES[lightboxSlideIndex].imageUrl}
                alt={ADMIN_GALLERY_SLIDES[lightboxSlideIndex].title}
                width={2160}
                height={1350}
                loading="lazy"
                decoding="async"
                className="w-full h-auto max-h-[68vh] object-contain rounded-xl border border-[#C9A65B]/25 shadow-2xl"
              />
            </div>

            {/* Bottom Caption & Highlights */}
            <div className="bg-[#120C08] px-4 sm:px-6 py-4 border-t border-[#C9A65B]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0">
              <div className="space-y-1.5 max-w-3xl">
                <p className="text-xs sm:text-sm text-[#EAE0D3] leading-relaxed">
                  {ADMIN_GALLERY_SLIDES[lightboxSlideIndex].description}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ADMIN_GALLERY_SLIDES[lightboxSlideIndex].highlights.map((h, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#E5C687] bg-[#1E140D] border border-[#C9A65B]/30 px-2.5 py-0.5 rounded-full"
                    >
                      <Check className="w-3 h-3 text-[#E5C687]" />
                      <span>{h}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setLightboxSlideIndex(null);
                    handleStartOnboard('Trial');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E5C687] via-[#D4AF6A] to-[#B88E42] text-[#120C08] font-serif font-black text-xs shadow-md cursor-pointer"
                >
                  <span>Try This Module Free (7 Days)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
