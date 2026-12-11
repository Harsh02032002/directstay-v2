import React from 'react';
import { Check, ArrowRight } from 'lucide-react';
import { ADMIN_GALLERY_SLIDES } from '../gallerySlides';
import { useFrontWebsitePrototype } from '../context';

export const GalleryLightboxModal: React.FC = () => {
  const { lightboxSlideIndex, setLightboxSlideIndex, handleStartOnboard } = useFrontWebsitePrototype();
  if (lightboxSlideIndex === null || !ADMIN_GALLERY_SLIDES[lightboxSlideIndex]) return null;
  const slide = ADMIN_GALLERY_SLIDES[lightboxSlideIndex];

  return (
    <div
      onClick={() => setLightboxSlideIndex(null)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#140D09] border-2 border-[#D4AF6A]/45 rounded-2xl sm:rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] max-w-6xl w-full overflow-hidden flex flex-col max-h-[94vh]"
      >
        {/* Top Bar */}
        <div className="bg-[#0C0805] px-4 sm:px-6 py-3.5 border-b border-[color:var(--ds-accent-2,#C9A65B)]/25 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[color:var(--ds-primary-2,#120C08)] bg-[color:var(--ds-accent-light,#E5C687)] px-2.5 py-0.5 rounded-full font-extrabold shrink-0">
              Screen {lightboxSlideIndex + 1} / {ADMIN_GALLERY_SLIDES.length}
            </span>
            <span className="text-[11px] font-mono text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/35 px-2.5 py-0.5 rounded-md truncate">
              {slide.routeBadge}
            </span>
            <h3 className="text-sm sm:text-lg font-serif font-bold text-[#FAF6F0] truncate">
              {slide.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLightboxSlideIndex((prev: number | null) =>
                  prev !== null
                    ? (prev - 1 + ADMIN_GALLERY_SLIDES.length) % ADMIN_GALLERY_SLIDES.length
                    : 0
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-xs font-mono cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() =>
                setLightboxSlideIndex((prev: number | null) =>
                  prev !== null ? (prev + 1) % ADMIN_GALLERY_SLIDES.length : 0
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#241911] hover:bg-[#2F2016] text-[#FAF6F0] border border-[color:var(--ds-accent-2,#C9A65B)]/35 text-xs font-mono cursor-pointer"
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
            src={slide.imageUrl}
            alt={slide.title}
            width={2160}
            height={1350}
            loading="lazy"
            decoding="async"
            className="w-full h-auto max-h-[68vh] object-contain rounded-xl border border-[color:var(--ds-accent-2,#C9A65B)]/25 shadow-2xl"
          />
        </div>

        {/* Bottom Caption & Highlights */}
        <div className="bg-[color:var(--ds-primary-2,#120C08)] px-4 sm:px-6 py-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs sm:text-sm text-[#EAE0D3] leading-relaxed">
              {slide.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {slide.highlights.map((h, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[color:var(--ds-accent-light,#E5C687)] bg-[#1E140D] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-2.5 py-0.5 rounded-full"
                >
                  <Check className="w-3 h-3 text-[color:var(--ds-accent-light,#E5C687)]" />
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs shadow-md cursor-pointer"
            >
              <span>Try This Module Free (7 Days)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
