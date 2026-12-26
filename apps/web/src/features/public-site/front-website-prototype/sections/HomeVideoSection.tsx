import React from 'react';
import { Play, Youtube } from 'lucide-react';
import { resolveHomeVideo } from '@directstay/shared/seo/homeVideo';
import { useFrontWebsitePrototype } from '../context';

/**
 * Home page product video (SuperAdmin -> Website CMS -> Hero). Shows the YouTube thumbnail first and loads the
 * player only after the visitor presses play, so the home page stays fast.
 */
export const HomeVideoSection: React.FC = () => {
  const { systemWebsite, isMainSixSectionPage } = useFrontWebsitePrototype();
  const video = React.useMemo(() => resolveHomeVideo(systemWebsite), [systemWebsite]);
  const [playing, setPlaying] = React.useState(false);
  const [thumbFailed, setThumbFailed] = React.useState(false);

  React.useEffect(() => {
    setPlaying(false);
    setThumbFailed(false);
  }, [video?.id]);

  if (!isMainSixSectionPage || !video) return null;

  return (
    <section
      id="product-video"
      data-testid="home-video-section"
      className="relative py-12 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 border-b border-[color:var(--ds-accent-2,#C5A059)]/15 bg-gradient-to-b from-[#0E0906] via-[#120B07] to-[#0E0906]"
    >
      <div className="w-full max-w-5xl mx-auto space-y-6 lg:space-y-8">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF6A] font-bold block">
            Product walkthrough
          </span>
          <h2 className="font-serif font-bold text-[#FAF6F0] tracking-tight leading-[1.15] text-2xl sm:text-3xl lg:text-4xl">
            See DirectStay in Action
          </h2>
          <p className="text-[#D8CBB8]/85 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">{video.title}</p>
        </div>

        <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-[color:var(--ds-accent-2,#C5A059)]/35 bg-black shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
          {playing ? (
            <iframe
              data-testid="home-video-player"
              src={video.autoplayEmbedUrl}
              title={video.title}
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              data-testid="home-video-play"
              onClick={() => setPlaying(true)}
              aria-label={`Play video: ${video.title}`}
              className="group absolute inset-0 w-full h-full cursor-pointer"
            >
              {!thumbFailed && (
                <img
                  src={video.thumbnailUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={() => setThumbFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#D4AF6A] text-[#1A0F08] shadow-xl ring-8 ring-[#D4AF6A]/25 group-hover:scale-105 transition-transform">
                  <Play className="w-7 h-7 sm:w-9 sm:h-9 ml-1" fill="currentColor" />
                </span>
              </span>
              <span className="absolute left-4 bottom-4 right-4 flex items-center gap-2 text-left text-[#FAF6F0] text-xs sm:text-sm font-semibold">
                <Youtube className="w-4 h-4 text-[#FF4E45] shrink-0" />
                <span className="truncate">{video.title}</span>
              </span>
            </button>
          )}
        </div>

        <p className="text-center text-[11px] text-[#D8CBB8]/60">
          Video not playing?{' '}
          <a href={video.watchUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#D4AF6A]">
            Watch it on YouTube
          </a>
        </p>
      </div>
    </section>
  );
};
