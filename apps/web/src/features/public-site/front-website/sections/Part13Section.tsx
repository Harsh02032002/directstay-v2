import React from 'react';
import { ArrowRight } from 'lucide-react';
import { sanitizeCmsHtml } from '../../../../shared/ui/RichTextEditor';
import { useFrontWebsite } from '../context';

export const Part13Section: React.FC = () => {
  const {
    systemWebsite,
    activeCustomPage,
    setActiveCustomPage,
  } = useFrontWebsite();
  return (
    <>
{/* CMS CUSTOM PAGE READER MODAL */}
{activeCustomPage && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="bg-[#1C140E] border border-luxury-gold-500/30 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden relative">
            <div className="bg-[color:var(--ds-primary-2,#120C08)] p-6 border-b border-luxury-gold-500/10 flex justify-between items-center">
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
              {(activeCustomPage.featuredImageUrl || activeCustomPage.imageUrl) && (
                <img
                  src={activeCustomPage.featuredImageUrl || activeCustomPage.imageUrl}
                  alt={activeCustomPage.featuredImageAlt || activeCustomPage.seo?.imageAlt || activeCustomPage.title}
                  className="w-full h-56 object-cover rounded-2xl border border-luxury-gold-500/20"
                />
              )}
              {Array.isArray(activeCustomPage.tags) && activeCustomPage.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeCustomPage.tags.map((t, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-0.5 rounded-full bg-luxury-gold-500/15 border border-luxury-gold-500/30 text-luxury-gold-300 text-[10px] font-mono"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              <div
                className="text-sm text-[#e2d5c5]/85 leading-relaxed font-sans space-y-3 prose prose-invert max-w-none"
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
            </div>
          </div>
        </div>
      )}
    </>
  );
};
