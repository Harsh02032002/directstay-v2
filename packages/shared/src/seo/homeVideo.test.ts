import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HOME_VIDEO_URL, resolveHomeVideo, youtubeVideoId } from './homeVideo';
import { buildPublicSiteData, injectPublicSeo, resolvePublicRoute } from './publicSite';

const TEMPLATE = '<!doctype html><html lang="en"><head><title>x</title></head><body><div id="root"></div></body></html>';

test('youtubeVideoId reads every common YouTube link shape', () => {
  for (const url of [
    'https://youtu.be/6gOOIYrzM_M?si=uHzTQCnDl27KGHQp',
    'https://www.youtube.com/watch?v=6gOOIYrzM_M',
    'https://youtube.com/watch?feature=share&v=6gOOIYrzM_M&t=10',
    'https://m.youtube.com/watch?v=6gOOIYrzM_M',
    'https://www.youtube.com/shorts/6gOOIYrzM_M',
    'https://www.youtube.com/embed/6gOOIYrzM_M?rel=0',
    'https://www.youtube-nocookie.com/embed/6gOOIYrzM_M',
    'youtu.be/6gOOIYrzM_M',
  ]) {
    assert.equal(youtubeVideoId(url), '6gOOIYrzM_M', url);
  }
  for (const url of ['', 'https://vimeo.com/123', 'https://evil.example/youtu.be/6gOOIYrzM_M', 'https://youtu.be/short', 'javascript:alert(1)']) {
    assert.equal(youtubeVideoId(url), '', url);
  }
});

test('home video: default demo video, custom link, title, hidden', () => {
  const def = resolveHomeVideo({});
  assert.equal(def?.id, youtubeVideoId(DEFAULT_HOME_VIDEO_URL));
  assert.equal(def?.autoplayEmbedUrl, 'https://www.youtube-nocookie.com/embed/6gOOIYrzM_M?autoplay=1&rel=0');
  assert.equal(def?.thumbnailUrl, 'https://i.ytimg.com/vi/6gOOIYrzM_M/hqdefault.jpg');

  const custom = resolveHomeVideo({ homeVideoUrl: 'https://www.youtube.com/watch?v=abcdefghijk', homeVideoTitle: '  New   demo ' });
  assert.equal(custom?.id, 'abcdefghijk');
  assert.equal(custom?.title, 'New demo');

  assert.equal(resolveHomeVideo({ homeVideoHidden: true }), null);
  assert.equal(resolveHomeVideo({ homeVideoUrl: 'https://vimeo.com/1' }), null);
});

test('server-rendered home page embeds the video; other pages do not', () => {
  const data = buildPublicSiteData({ systemWebsite: {} });
  const home = injectPublicSeo(TEMPLATE, resolvePublicRoute('/', data)!, data);
  assert.match(home, /<iframe src="https:\/\/www\.youtube-nocookie\.com\/embed\/6gOOIYrzM_M\?rel=0"[^>]*loading="lazy"/);
  assert.match(home, /href="https:\/\/www\.youtube\.com\/watch\?v=6gOOIYrzM_M"/);
  const pricing = injectPublicSeo(TEMPLATE, resolvePublicRoute('/pricing/', data)!, data);
  assert.doesNotMatch(pricing, /youtube-nocookie/);

  const hidden = buildPublicSiteData({ systemWebsite: { homeVideoHidden: true } });
  assert.doesNotMatch(injectPublicSeo(TEMPLATE, resolvePublicRoute('/', hidden)!, hidden), /youtube-nocookie/);

  const titled = buildPublicSiteData({ systemWebsite: { homeVideoTitle: 'Demo <b>"x"</b>' } });
  const html = injectPublicSeo(TEMPLATE, resolvePublicRoute('/', titled)!, titled);
  assert.ok(html.includes('title="Demo &lt;b&gt;&quot;x&quot;&lt;/b&gt;"'));
});
