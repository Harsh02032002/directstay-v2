// The product video shown on the DirectStay marketing home page (SPA and server-rendered HTML).
// SuperAdmin -> Website CMS -> Hero sets it; when no link is saved the DirectStay demo video is used.

export const DEFAULT_HOME_VIDEO_URL = 'https://youtu.be/6gOOIYrzM_M';
export const DEFAULT_HOME_VIDEO_TITLE = 'Hotel Management Software (PMS) in Hindi – complete DirectStay walkthrough';

export interface HomeVideo {
  id: string;
  title: string;
  /** Public watch page, used for links and for visitors without JavaScript. */
  watchUrl: string;
  /** Player URL without autoplay (server-rendered page). */
  embedUrl: string;
  /** Player URL that starts playing at once (opened after the visitor clicks play). */
  autoplayEmbedUrl: string;
  thumbnailUrl: string;
}

/** YouTube video id from a youtu.be, watch, shorts, live or embed link; '' when the link is not a YouTube video. */
export function youtubeVideoId(url: unknown): string {
  const s = String(url ?? '').trim();
  if (!s) return '';
  const m =
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i.exec(s);
  return m ? m[1] : '';
}

/** The home page video to show, or null when it is switched off or the saved link is not a YouTube video. */
export function resolveHomeVideo(systemWebsite: any): HomeVideo | null {
  const sw = systemWebsite && typeof systemWebsite === 'object' ? systemWebsite : {};
  if (sw.homeVideoHidden === true) return null;
  const savedUrl = String(sw.homeVideoUrl ?? '').trim();
  const id = youtubeVideoId(savedUrl || DEFAULT_HOME_VIDEO_URL);
  if (!id) return null;
  const title = String(sw.homeVideoTitle ?? '').replace(/\s+/g, ' ').trim().slice(0, 160) || DEFAULT_HOME_VIDEO_TITLE;
  const embed = `https://www.youtube-nocookie.com/embed/${id}`;
  return {
    id,
    title,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
    embedUrl: `${embed}?rel=0`,
    autoplayEmbedUrl: `${embed}?autoplay=1&rel=0`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}
