import React from 'react';
import { SystemWebsiteConfig, SeoMetaConfig, SeoRedirectRule } from '@directstay/shared/types/pms';
import { Save } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { runSiteSeoAudit, DIRECTSTAY_DOMAIN, PUBLIC_SEO_PAGES, PublicSeoPageKey } from '../../../public-site/seoManager';
import { useSuperAdminHub } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { LANDING_PAGES } from '@directstay/shared/seo/landingPages';
import { buildLlmsTxt, buildPublicSiteData, buildRobotsTxt, DEFAULT_HOME_FAQS } from '@directstay/shared/seo/publicSite';
import { SeoAiSearchControls } from './SeoAiSearchControls';

export const WebsiteCmsSeoPanel: React.FC<any> = ({ handleSaveWebsiteCms }: any) => {
  const {
    customPagesList,
    cmsSubPanel,
    selectedBuiltInSeoKey,
    setSelectedBuiltInSeoKey,
    newRedirectFrom,
    setNewRedirectFrom,
    newRedirectTo,
    setNewRedirectTo,
    newRedirectCode,
    setNewRedirectCode,
    cmsConfig,
    setCmsConfig,
  } = useSuperAdminHub();
  return (
    <>
            {cmsSubPanel === 'seo' && (() => {
              const seoCfg = cmsConfig.seoSettings || {};
              const updateSeo = (patch: Partial<NonNullable<SystemWebsiteConfig['seoSettings']>>) =>
                setCmsConfig({ ...cmsConfig, seoSettings: { ...seoCfg, ...patch } });
              const redirectsList: SeoRedirectRule[] = Array.isArray(seoCfg.redirects) ? seoCfg.redirects : [];
              const auditReport = runSiteSeoAudit({ systemWebsite: cmsConfig, customPages: customPagesList });

              const builtInPageKeys: PublicSeoPageKey[] = [
                'home',
                'features',
                'gallery',
                'pricing',
                'free-trial',
                'hotel-reservation-software',
                'hotel-billing-software',
                ...LANDING_PAGES.map((lp) => lp.slug as PublicSeoPageKey).filter(
                  (k) => k !== 'hotel-reservation-software' && k !== 'hotel-billing-software'
                ),
                'blog',
                'about',
                'contact',
                'privacy-policy',
                'terms-and-conditions',
                'refund-policy',
                'data-security',
              ];
              const pageOverrides: Record<string, SeoMetaConfig> = seoCfg.pageSeoOverrides || {};
              const activeBuiltInDef = PUBLIC_SEO_PAGES[selectedBuiltInSeoKey] || PUBLIC_SEO_PAGES.home;
              const activeOverride: SeoMetaConfig = pageOverrides[selectedBuiltInSeoKey] || {};
              const updateActivePageOverride = (patch: Partial<SeoMetaConfig>) => {
                updateSeo({
                  pageSeoOverrides: {
                    ...pageOverrides,
                    [selectedBuiltInSeoKey]: { ...activeOverride, ...patch },
                  },
                });
              };
              const resetActivePageOverride = () => {
                const nextOverrides = { ...pageOverrides };
                delete nextOverrides[selectedBuiltInSeoKey];
                updateSeo({ pageSeoOverrides: nextOverrides });
                showToast(`Reset SEO for "${activeBuiltInDef.breadcrumbLabel}" to defaults`, 'info');
              };

              const siteBase = String(seoCfg.siteUrl || DIRECTSTAY_DOMAIN).replace(/\/+$/, '');
              const titleInputVal = activeOverride.seoTitle !== undefined ? activeOverride.seoTitle : activeBuiltInDef.title;
              const keywordInputVal = activeOverride.focusKeyword !== undefined ? activeOverride.focusKeyword : activeBuiltInDef.primaryKeyword;
              const descInputVal = activeOverride.metaDescription !== undefined ? activeOverride.metaDescription : activeBuiltInDef.description;
              const slugInputVal = activeOverride.customSlug !== undefined ? activeOverride.customSlug : activeBuiltInDef.path;
              const canonicalInputVal =
                activeOverride.canonicalUrl !== undefined
                  ? activeOverride.canonicalUrl
                  : `${siteBase}${activeBuiltInDef.path}`;

              const effectiveTitle = titleInputVal.trim() || activeBuiltInDef.title;
              const effectiveDesc = descInputVal.trim() || activeBuiltInDef.description;
              const effectiveSlug = slugInputVal.trim() || activeBuiltInDef.path;
              const effectiveCanonical =
                canonicalInputVal.trim() ||
                (activeOverride.customSlug
                  ? `${siteBase}/${String(activeOverride.customSlug).replace(/^\/+|\/+$/g, '')}/`
                  : `${siteBase}${activeBuiltInDef.path}`);
              const effectiveOgImage = activeOverride.ogImage?.trim() || seoCfg.defaultOgImage?.trim() || '';

              return (
                <div className="space-y-6 text-xs">
                  {/* PER-PAGE SEO MANAGER FOR EVERY BUILT-IN WEBSITE PAGE (14 ROUTES) */}
                  <div className="p-5 rounded-2xl border-2 border-luxury-gold-300/80 bg-white space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-luxury-gold-700 block">
                          Per-Page SEO Control • All {builtInPageKeys.length} Website Pages
                        </span>
                        <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                          Individual Website Page SEO, Meta, OG, Robots &amp; Schema Editor
                        </h3>
                        <p className="text-[11px] text-luxury-brown-500">
                          Existing live SEO values are pre-filled and directly editable below; unset optional fields stay blank until you add them. Click Save SEO Live to immediately reflect on the website &amp; /sitemap.xml.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={resetActivePageOverride}
                          className="px-3 py-1.5 rounded-lg border border-luxury-brown-200 bg-luxury-beige-50 hover:bg-luxury-beige-100 text-luxury-brown-800 font-bold text-[11px] cursor-pointer"
                        >
                          Reset "{activeBuiltInDef.breadcrumbLabel}"
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveWebsiteCms}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-[11px] shadow-xs cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save SEO Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Page Selector Pills (All 14 Public Website Pages) */}
                    <div className="flex flex-wrap gap-1.5">
                      {builtInPageKeys.map((pk) => {
                        const def = PUBLIC_SEO_PAGES[pk];
                        const ov = pageOverrides[pk];
                        const hasCustom = Boolean(ov && Object.values(ov).some((v) => v !== undefined && v !== ''));
                        const isNoIndex = ov?.robotsIndex === 'noindex';
                        const isSelected = selectedBuiltInSeoKey === pk;
                        return (
                          <button
                            key={pk}
                            type="button"
                            onClick={() => setSelectedBuiltInSeoKey(pk)}
                            className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-luxury-brown-950 text-luxury-gold-400 border-luxury-brown-950 shadow-sm'
                                : 'bg-luxury-beige-50/70 text-luxury-brown-800 border-luxury-brown-200 hover:bg-luxury-beige-100'
                            }`}
                          >
                            <span>{def.breadcrumbLabel}</span>
                            <span className={`text-[9px] ${isSelected ? 'text-luxury-gold-200/80' : 'text-luxury-brown-400'}`}>
                              {def.path}
                            </span>
                            {isNoIndex && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[8px] uppercase">
                                NOINDEX
                              </span>
                            )}
                            {hasCustom && !isNoIndex && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" title="Customized SEO" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Page SEO Fields */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-luxury-brown-100">
                      <div className="lg:col-span-7 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700">
                                SEO Title
                              </label>
                              <span className={`font-mono text-[10px] ${effectiveTitle.length > 60 ? 'text-amber-600 font-bold' : 'text-emerald-700'}`}>
                                {effectiveTitle.length}/60 chars
                              </span>
                            </div>
                            <input
                              type="text"
                              value={titleInputVal}
                              onChange={(e) => updateActivePageOverride({ seoTitle: e.target.value })}
                              placeholder="Enter SEO title"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950 font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Focus Keyword
                            </label>
                            <input
                              type="text"
                              value={keywordInputVal}
                              onChange={(e) => updateActivePageOverride({ focusKeyword: e.target.value })}
                              placeholder="Enter focus keyword"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950 font-medium"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700">
                              Meta Description
                            </label>
                            <span className={`font-mono text-[10px] ${effectiveDesc.length > 160 ? 'text-amber-600 font-bold' : 'text-emerald-700'}`}>
                              {effectiveDesc.length}/160 chars
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={descInputVal}
                            onChange={(e) => updateActivePageOverride({ metaDescription: e.target.value })}
                            placeholder="Enter meta description"
                            className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Custom URL Slug
                            </label>
                            <input
                              type="text"
                              value={slugInputVal}
                              onChange={(e) => updateActivePageOverride({ customSlug: e.target.value })}
                              placeholder="/page-slug/"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono text-luxury-brown-950"
                            />
                          </div>
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Canonical URL
                            </label>
                            <input
                              type="text"
                              value={canonicalInputVal}
                              onChange={(e) => updateActivePageOverride({ canonicalUrl: e.target.value })}
                              placeholder="https://directstay.online/..."
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono text-luxury-brown-950"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Open Graph / Social Sharing Image URL
                            </label>
                            <input
                              type="text"
                              value={activeOverride.ogImage ?? ''}
                              onChange={(e) => updateActivePageOverride({ ogImage: e.target.value })}
                              placeholder="Not set — enter OG image URL"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono text-luxury-brown-950"
                            />
                          </div>
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Image Alt Text
                            </label>
                            <input
                              type="text"
                              value={activeOverride.imageAlt ?? ''}
                              onChange={(e) => updateActivePageOverride({ imageAlt: e.target.value })}
                              placeholder="Not set — enter image alt text"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Open Graph Title (Optional)
                            </label>
                            <input
                              type="text"
                              value={activeOverride.ogTitle ?? ''}
                              onChange={(e) => updateActivePageOverride({ ogTitle: e.target.value })}
                              placeholder="Not set — uses SEO Title if blank"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950"
                            />
                          </div>
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Open Graph Description (Optional)
                            </label>
                            <input
                              type="text"
                              value={activeOverride.ogDescription ?? ''}
                              onChange={(e) => updateActivePageOverride({ ogDescription: e.target.value })}
                              placeholder="Not set — uses Meta Description if blank"
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-950"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Robots Index
                            </label>
                            <select
                              value={activeOverride.robotsIndex || 'index'}
                              onChange={(e) => updateActivePageOverride({ robotsIndex: e.target.value as 'index' | 'noindex' })}
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 bg-white font-mono"
                            >
                              <option value="index">index (Allow Google)</option>
                              <option value="noindex">noindex (Hide from Google &amp; Sitemap)</option>
                            </select>
                          </div>
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Robots Follow
                            </label>
                            <select
                              value={activeOverride.robotsFollow || 'follow'}
                              onChange={(e) => updateActivePageOverride({ robotsFollow: e.target.value as 'follow' | 'nofollow' })}
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 bg-white font-mono"
                            >
                              <option value="follow">follow</option>
                              <option value="nofollow">nofollow</option>
                            </select>
                          </div>
                          <div>
                            <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                              Schema Markup (+ Breadcrumbs)
                            </label>
                            <select
                              value={activeOverride.schemaType || (selectedBuiltInSeoKey === 'home' ? 'SoftwareApplication' : selectedBuiltInSeoKey === 'about' ? 'Organization' : selectedBuiltInSeoKey === 'blog' ? 'Article' : 'WebPage')}
                              onChange={(e) =>
                                updateActivePageOverride({
                                  schemaType: e.target.value as SeoMetaConfig['schemaType'],
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 bg-white font-mono"
                            >
                              <option value="SoftwareApplication">SoftwareApplication + Organization</option>
                              <option value="Organization">Organization + Breadcrumbs</option>
                              <option value="FAQPage">FAQPage + Breadcrumbs</option>
                              <option value="Article">Article + Breadcrumbs</option>
                              <option value="WebPage">WebPage + Breadcrumbs</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Live Google SERP & Social Card Preview */}
                      <div className="lg:col-span-5 space-y-3">
                        <div className="p-4 rounded-2xl border border-luxury-brown-200 bg-luxury-beige-50/60 space-y-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-luxury-gold-700 block">
                            Live Google Search (SERP) Preview
                          </span>
                          <div className="bg-white rounded-xl p-3.5 border border-luxury-brown-100 space-y-1">
                            <p className="text-[11px] text-emerald-700 font-mono truncate">{effectiveCanonical}</p>
                            <p className="text-sm font-bold text-blue-700 leading-snug line-clamp-2">{effectiveTitle}</p>
                            <p className="text-[11px] text-gray-600 leading-relaxed line-clamp-3">{effectiveDesc}</p>
                            <div className="pt-1 flex flex-wrap gap-1.5 text-[9px] font-mono">
                              <span className="px-1.5 py-0.5 rounded bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-700">
                                Keyword: {activeOverride.focusKeyword || activeBuiltInDef.primaryKeyword}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded font-bold ${activeOverride.robotsIndex === 'noindex' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}`}>
                                {activeOverride.robotsIndex || 'index'}, {activeOverride.robotsFollow || 'follow'}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                Slug: {effectiveSlug}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl border border-luxury-brown-200 bg-white space-y-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-luxury-brown-600 block">
                            Social / Open Graph Card Preview
                          </span>
                          <div className="rounded-xl overflow-hidden border border-luxury-brown-200 bg-luxury-beige-50/40">
                            {effectiveOgImage ? (
                              <img
                                src={effectiveOgImage}
                                alt={activeOverride.imageAlt || effectiveTitle}
                                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                                className="w-full h-28 object-cover bg-luxury-brown-100"
                              />
                            ) : (
                              <div className="w-full h-20 flex items-center justify-center bg-luxury-beige-50 text-[10px] font-mono text-luxury-brown-400 border-b border-luxury-brown-100">
                                No Social / OG Image set yet
                              </div>
                            )}
                            <div className="p-2.5 space-y-0.5">
                              <p className="text-[9px] font-mono uppercase text-luxury-brown-500">{siteBase.replace(/^https?:\/\//, '')}</p>
                              <p className="text-xs font-bold text-luxury-brown-950 line-clamp-1">
                                {activeOverride.ogTitle || effectiveTitle}
                              </p>
                              <p className="text-[10px] text-luxury-brown-600 line-clamp-2">
                                {activeOverride.ogDescription || effectiveDesc}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* GSC, GA4, Site URL & Default Meta */}
                  <div className="p-5 rounded-2xl border border-luxury-brown-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                          Google Search Console, Analytics (GA4) &amp; Global SEO Defaults
                        </h3>
                        <p className="text-[11px] text-luxury-brown-500">
                          Configure site verification, GA4 tracking, and default Open Graph metadata across all public routes.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100">
                          Open /sitemap.xml ↗
                        </a>
                        <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-800 font-bold hover:bg-luxury-beige-100">
                          Open /robots.txt ↗
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Canonical Site URL</label>
                        <input
                          type="text"
                          value={seoCfg.siteUrl || DIRECTSTAY_DOMAIN}
                          onChange={(e) => updateSeo({ siteUrl: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Google Search Console Verification</label>
                        <input
                          type="text"
                          value={seoCfg.googleSiteVerification || ''}
                          onChange={(e) => updateSeo({ googleSiteVerification: e.target.value })}
                          placeholder="Paste GSC verification meta content token"
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Google Analytics 4 ID (GA4)</label>
                        <input
                          type="text"
                          value={seoCfg.googleAnalyticsId || ''}
                          onChange={(e) => updateSeo({ googleAnalyticsId: e.target.value })}
                          placeholder="G-XXXXXXXXXX"
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">
                        robots.txt Rules (Served live at /robots.txt)
                      </label>
                      <p className="text-[11px] text-luxury-brown-600 mb-1.5">
                        Leave empty to use the built-in rules (recommended): Google, Bing, ChatGPT, Perplexity and Claude may read public
                        pages; admin panels, APIs and private booking links stay blocked. Text typed here replaces the built-in rules.
                      </p>
                      <textarea
                        rows={6}
                        value={seoCfg.robotsTxt || ''}
                        placeholder={buildRobotsTxt(buildPublicSiteData({ systemWebsite: { ...cmsConfig, seoSettings: { ...seoCfg, robotsTxt: '' } } }))}
                        onChange={(e) => updateSeo({ robotsTxt: e.target.value })}
                        className="w-full p-3 rounded-xl border border-luxury-brown-200 font-mono text-[11px] bg-luxury-beige-50/40"
                      />
                      {String(seoCfg.robotsTxt || '').trim() !== '' && (
                        <button
                          type="button"
                          onClick={() => updateSeo({ robotsTxt: '' })}
                          className="mt-1.5 text-[11px] font-bold text-luxury-brown-800 underline cursor-pointer"
                        >
                          Use built-in robots.txt rules
                        </button>
                      )}
                    </div>

                    <SeoAiSearchControls
                      seoCfg={seoCfg}
                      updateSeo={updateSeo}
                      llmsPlaceholder={buildLlmsTxt(buildPublicSiteData({ systemWebsite: { ...cmsConfig, seoSettings: { ...seoCfg, llmsTxt: '' } } }))}
                      defaultFaqs={DEFAULT_HOME_FAQS}
                      siteUrl={seoCfg.siteUrl || DIRECTSTAY_DOMAIN}
                    />
                  </div>

                  {/* 301 / 302 Redirect Manager */}
                  <div className="p-5 rounded-2xl border border-luxury-brown-200 space-y-4">
                    <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                      URL Redirect Manager (301 Permanent / 302 Temporary)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={newRedirectFrom}
                        onChange={(e) => setNewRedirectFrom(e.target.value)}
                        placeholder="From path (e.g. /old-pricing)"
                        className="sm:col-span-4 px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                      />
                      <input
                        type="text"
                        value={newRedirectTo}
                        onChange={(e) => setNewRedirectTo(e.target.value)}
                        placeholder="To path (e.g. /pricing/)"
                        className="sm:col-span-4 px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                      />
                      <select
                        value={newRedirectCode}
                        onChange={(e) => setNewRedirectCode(Number(e.target.value) as 301 | 302)}
                        className="sm:col-span-2 px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono font-bold bg-white"
                      >
                        <option value={301}>301</option>
                        <option value={302}>302</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newRedirectFrom.trim() || !newRedirectTo.trim()) {
                            showToast('Enter both From Path and To Path.', 'warning');
                            return;
                          }
                          const rule: SeoRedirectRule = {
                            id: `redir-${Date.now()}`,
                            fromPath: newRedirectFrom.trim().startsWith('/') ? newRedirectFrom.trim() : `/${newRedirectFrom.trim()}`,
                            toPath: newRedirectTo.trim(),
                            statusCode: newRedirectCode,
                            isActive: true,
                            createdAt: getTodayIst(),
                          };
                          updateSeo({ redirects: [rule, ...redirectsList] });
                          setNewRedirectFrom('');
                          setNewRedirectTo('');
                          showToast('Redirect rule added — click "Save All Website Changes" to activate live.', 'success');
                        }}
                        className="sm:col-span-2 px-3 py-2 rounded-xl bg-luxury-brown-950 text-luxury-gold-400 font-bold cursor-pointer"
                      >
                        + Add Rule
                      </button>
                    </div>

                    {redirectsList.length > 0 && (
                      <div className="overflow-x-auto border border-luxury-brown-100 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-luxury-beige-50 border-b border-luxury-brown-100 text-[10px] font-mono uppercase text-luxury-brown-600">
                              <th className="py-2 px-3">From Path</th>
                              <th className="py-2 px-3">Target Path</th>
                              <th className="py-2 px-3">Code</th>
                              <th className="py-2 px-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-luxury-brown-100">
                            {redirectsList.map((r) => (
                              <tr key={r.id}>
                                <td className="py-2 px-3 font-mono font-semibold">{r.fromPath}</td>
                                <td className="py-2 px-3 font-mono text-emerald-700">{r.toPath}</td>
                                <td className="py-2 px-3 font-mono font-bold">{r.statusCode}</td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => updateSeo({ redirects: redirectsList.filter((x) => x.id !== r.id) })}
                                    className="text-rose-600 hover:underline font-bold cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* SEO Audit & Broken-Link Checker */}
                  <div className="p-5 rounded-2xl border border-luxury-brown-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                          Live SEO Audit &amp; Broken-Link Checker
                        </h3>
                        <p className="text-[11px] text-luxury-brown-500">
                          Automatically inspects titles, meta descriptions, image alt text, duplicate slugs, Schema readiness, and broken internal links across all CMS pages &amp; blogs.
                        </p>
                      </div>
                      <div className="px-4 py-2 rounded-2xl bg-luxury-brown-950 text-luxury-gold-400 font-mono font-bold text-sm">
                        SEO Health Score: {auditReport.score} / 100
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {auditReport.issues.map((issue) => (
                        <div
                          key={issue.id}
                          className={`p-3 rounded-xl border text-[11px] flex items-start gap-2.5 ${
                            issue.severity === 'error'
                              ? 'bg-rose-50 border-rose-200 text-rose-900'
                              : issue.severity === 'warning'
                              ? 'bg-amber-50 border-amber-200 text-amber-950'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          }`}
                        >
                          <span className="font-mono font-bold uppercase text-[9px] px-1.5 py-0.5 rounded bg-white/80 border shrink-0">
                            {issue.severity}
                          </span>
                          <div>
                            <p className="font-bold">{issue.target} ({issue.area})</p>
                            <p className="opacity-90">{issue.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

    </>
  );
};
