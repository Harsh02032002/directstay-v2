import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useSuperAdminHub } from '../context';
import { DEFAULT_HOME_VIDEO_TITLE, DEFAULT_HOME_VIDEO_URL, youtubeVideoId } from '@directstay/shared/seo/homeVideo';

export const WebsiteCmsContentPart1: React.FC<any> = ({ heroTrustBadges, heroBottomPillars, featureCards }: any) => {
  const {
    cmsConfig,
    updateCmsField,
  } = useSuperAdminHub();
  return (
    <>
            {/* ============================================================== */}
            {/* SECTION 1: CORE IDENTITY, NAVBAR & FLOATING WHATSAPP           */}
            {/* ============================================================== */}
            <div id="cms-identity" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600 pb-2 border-b border-luxury-brown-100">
                1. Core Identity, Navbar &amp; Floating WhatsApp Configuration
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">SaaS Business Name</label>
                  <input
                    type="text"
                    value={cmsConfig.businessName || ''}
                    onChange={(e) => updateCmsField('businessName', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Navbar Top Tagline</label>
                  <input
                    type="text"
                    value={cmsConfig.brandTagline || ''}
                    onChange={(e) => updateCmsField('brandTagline', e.target.value)}
                    placeholder="Boutique SaaS Network"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">SaaS Brand Logo URL</label>
                  <input
                    type="text"
                    value={cmsConfig.logoUrl || ''}
                    onChange={(e) => updateCmsField('logoUrl', e.target.value)}
                    placeholder="URL or Base64 Image"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Navbar Sign-In Button Text</label>
                  <input
                    type="text"
                    value={cmsConfig.navSignInText || ''}
                    onChange={(e) => updateCmsField('navSignInText', e.target.value)}
                    placeholder="Sign In Console"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Navbar Onboard Button Text</label>
                  <input
                    type="text"
                    value={cmsConfig.navOnboardText || ''}
                    onChange={(e) => updateCmsField('navOnboardText', e.target.value)}
                    placeholder="Onboard My Hotel"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Support Helpline Phone Number</label>
                  <input
                    type="text"
                    value={cmsConfig.supportPhone || ''}
                    onChange={(e) => updateCmsField('supportPhone', e.target.value)}
                    placeholder="8260502545"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-emerald-700 block">Floating WhatsApp Number (Direct Redirect)</label>
                  <input
                    type="text"
                    value={cmsConfig.whatsappNumber || ''}
                    onChange={(e) => updateCmsField('whatsappNumber', e.target.value)}
                    placeholder="e.g. 918260502545 or 8260502545"
                    className="w-full text-sm bg-emerald-50/40 border border-emerald-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-luxury-brown-950 font-mono font-bold"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-emerald-700 block">WhatsApp Pre-Filled Welcome Message</label>
                  <input
                    type="text"
                    value={cmsConfig.whatsappDefaultMessage || ''}
                    onChange={(e) => updateCmsField('whatsappDefaultMessage', e.target.value)}
                    placeholder="Hello DirectStay Team, I would like to inquire about onboarding my hotel property."
                    className="w-full text-sm bg-emerald-50/40 border border-emerald-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <input
                  type="checkbox"
                  id="has-whatsapp-check"
                  checked={cmsConfig.hasWhatsapp !== false}
                  onChange={(e) => updateCmsField('hasWhatsapp', e.target.checked)}
                  className="w-4 h-4 text-emerald-600 border-luxury-brown-200 rounded focus:ring-emerald-500"
                />
                <label htmlFor="has-whatsapp-check" className="text-xs font-bold text-luxury-brown-800 cursor-pointer">
                  Show Floating WhatsApp Redirect Button on Bottom-Right of Public Website ({cmsConfig.whatsappNumber || cmsConfig.supportPhone})
                </label>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 2: LANDING HERO SECTION & 4 BOTTOM PILLARS             */}
            {/* ============================================================== */}
            <div id="cms-hero" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600 pb-2 border-b border-luxury-brown-100">
                2. Landing Hero Section &amp; Bottom 4 Feature Pillars
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Hero Top Pill Badge Text</label>
                  <input
                    type="text"
                    value={cmsConfig.heroBadgeText || ''}
                    onChange={(e) => updateCmsField('heroBadgeText', e.target.value)}
                    placeholder="Next-Generation Hospitality SaaS Engine"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Hero Background Image URL</label>
                  <input
                    type="text"
                    value={cmsConfig.heroBgImageUrl || ''}
                    onChange={(e) => updateCmsField('heroBgImageUrl', e.target.value)}
                    placeholder="/hero-resort.jpg"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-mono"
                  />
                </div>
              </div>

              <div data-testid="cms-home-video" className="p-4 rounded-xl bg-white border border-luxury-brown-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-luxury-brown-900">Home Page Video (below the hero)</span>
                  <label className="flex items-center gap-2 text-xs font-semibold text-luxury-brown-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cmsConfig.homeVideoHidden !== true}
                      onChange={(e) => updateCmsField('homeVideoHidden', !e.target.checked)}
                      className="accent-luxury-gold-600"
                    />
                    Show video on home page
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">YouTube Link</label>
                    <input
                      type="text"
                      value={cmsConfig.homeVideoUrl || ''}
                      onChange={(e) => updateCmsField('homeVideoUrl', e.target.value)}
                      placeholder={DEFAULT_HOME_VIDEO_URL}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-mono"
                    />
                    {cmsConfig.homeVideoUrl && !youtubeVideoId(cmsConfig.homeVideoUrl) ? (
                      <p className="text-[11px] text-rose-700 font-semibold">This is not a YouTube video link. Paste a youtu.be or youtube.com/watch link.</p>
                    ) : (
                      <p className="text-[11px] text-luxury-brown-500">Any YouTube link (youtu.be/… or youtube.com/watch?v=…). Empty = DirectStay demo video.</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Video Title</label>
                    <input
                      type="text"
                      value={cmsConfig.homeVideoTitle || ''}
                      onChange={(e) => updateCmsField('homeVideoTitle', e.target.value)}
                      placeholder={DEFAULT_HOME_VIDEO_TITLE}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Hero Headline Line 1</label>
                  <input
                    type="text"
                    value={cmsConfig.heroTitleLine1 || ''}
                    onChange={(e) => updateCmsField('heroTitleLine1', e.target.value)}
                    placeholder="The Definitive Property"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Hero Headline Line 2</label>
                  <input
                    type="text"
                    value={cmsConfig.heroTitleLine2 || ''}
                    onChange={(e) => updateCmsField('heroTitleLine2', e.target.value)}
                    placeholder="Management System for"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-gold-600 block">Hero Headline Line 3 (Gold Highlight)</label>
                  <input
                    type="text"
                    value={cmsConfig.heroTitleLine3 || ''}
                    onChange={(e) => updateCmsField('heroTitleLine3', e.target.value)}
                    placeholder="DirectStay Hoteliers"
                    className="w-full text-sm bg-white border border-luxury-gold-500/50 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-luxury-brown-700 block">Hero Subtitle / Description Paragraph</label>
                <textarea
                  rows={2}
                  value={cmsConfig.heroSubtitle || ''}
                  onChange={(e) => updateCmsField('heroSubtitle', e.target.value)}
                  className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Primary CTA Button Text</label>
                  <input
                    type="text"
                    value={cmsConfig.heroPrimaryCtaText || ''}
                    onChange={(e) => updateCmsField('heroPrimaryCtaText', e.target.value)}
                    placeholder="Start 7-Day Free Trial"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Secondary CTA Button Text</label>
                  <input
                    type="text"
                    value={cmsConfig.heroSecondaryCtaText || ''}
                    onChange={(e) => updateCmsField('heroSecondaryCtaText', e.target.value)}
                    placeholder="Explore Package Pricing"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                  />
                </div>
              </div>

              {/* Hero Trust Checkmark Badges */}
              <div className="space-y-2 pt-2 border-t border-luxury-brown-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-luxury-brown-800">Hero Checkmark Trust Badges</label>
                  <button
                    type="button"
                    onClick={() => updateCmsField('heroTrustBadges', [...heroTrustBadges, 'New Trust Benefit'])}
                    className="inline-flex items-center gap-1 text-xs font-bold text-luxury-gold-600 hover:text-luxury-brown-950 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Badge
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {heroTrustBadges.map((badge, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={badge}
                        onChange={(e) => {
                          const next = [...heroTrustBadges];
                          next[idx] = e.target.value;
                          updateCmsField('heroTrustBadges', next);
                        }}
                        className="flex-1 text-xs bg-white border border-luxury-brown-100 rounded-lg px-3 py-1.5 text-luxury-brown-950"
                      />
                      <button
                        type="button"
                        onClick={() => updateCmsField('heroTrustBadges', heroTrustBadges.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Remove badge"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hero Bottom 4 Feature Strip Pillars */}
              <div className="space-y-3 pt-2 border-t border-luxury-brown-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-luxury-brown-800">Hero Bottom Strip Pillars (4-Column Bar)</label>
                  <button
                    type="button"
                    onClick={() =>
                      updateCmsField('heroBottomPillars', [
                        ...heroBottomPillars,
                        { id: `hp-${Date.now()}`, title: 'New Pillar Title', subtitle: 'Short pillar description' }
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-luxury-gold-600 hover:text-luxury-brown-950 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Pillar
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {heroBottomPillars.map((pillar, idx) => (
                    <div key={pillar.id || idx} className="p-3 bg-white rounded-xl border border-luxury-brown-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Pillar #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => updateCmsField('heroBottomPillars', heroBottomPillars.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                          title="Delete pillar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={pillar.title}
                        onChange={(e) => {
                          const next = [...heroBottomPillars];
                          next[idx] = { ...pillar, title: e.target.value };
                          updateCmsField('heroBottomPillars', next);
                        }}
                        placeholder="Pillar Title"
                        className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                      />
                      <input
                        type="text"
                        value={pillar.subtitle}
                        onChange={(e) => {
                          const next = [...heroBottomPillars];
                          next[idx] = { ...pillar, subtitle: e.target.value };
                          updateCmsField('heroBottomPillars', next);
                        }}
                        placeholder="Pillar Subtitle"
                        className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 3: CORE FEATURES SECTION                               */}
            {/* ============================================================== */}
            <div id="cms-features" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-luxury-brown-100">
                <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600">
                  3. Core Features Section (#features)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateCmsField('featureCards', [
                      ...featureCards,
                      {
                        id: `fc-${Date.now()}`,
                        title: 'New Platform Capability',
                        description: 'Describe how this capability helps boutique hotels operate more profitably.',
                        bullets: ['Key highlight one', 'Key highlight two']
                      }
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-brown-900 hover:bg-luxury-brown-950 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Feature Card
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Features Section Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.featuresHeading || ''}
                    onChange={(e) => updateCmsField('featuresHeading', e.target.value)}
                    placeholder="Full-Spectrum Property Control"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Features Section Subtitle</label>
                  <input
                    type="text"
                    value={cmsConfig.featuresSubtitle || ''}
                    onChange={(e) => updateCmsField('featuresSubtitle', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {featureCards.map((card, idx) => (
                  <div key={card.id || idx} className="p-4 bg-white rounded-2xl border border-luxury-brown-100 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Feature Card #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => updateCmsField('featureCards', featureCards.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Delete Feature Card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Card Title</label>
                        <input
                          type="text"
                          value={card.title}
                          onChange={(e) => {
                            const next = [...featureCards];
                            next[idx] = { ...card, title: e.target.value };
                            updateCmsField('featureCards', next);
                          }}
                          className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-3 py-2 text-luxury-brown-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Card Description</label>
                        <textarea
                          rows={3}
                          value={card.description}
                          onChange={(e) => {
                            const next = [...featureCards];
                            next[idx] = { ...card, description: e.target.value };
                            updateCmsField('featureCards', next);
                          }}
                          className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-3 py-2 text-luxury-brown-800 resize-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-luxury-brown-700">Checkmark Bullets</label>
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...featureCards];
                              next[idx] = { ...card, bullets: [...(card.bullets || []), 'New Feature Highlight'] };
                              updateCmsField('featureCards', next);
                            }}
                            className="text-[11px] text-luxury-gold-600 font-bold hover:underline cursor-pointer"
                          >
                            + Add Bullet
                          </button>
                        </div>
                        {(card.bullets || []).map((b, bIdx) => (
                          <div key={bIdx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={b}
                              onChange={(e) => {
                                const nextBullets = [...(card.bullets || [])];
                                nextBullets[bIdx] = e.target.value;
                                const next = [...featureCards];
                                next[idx] = { ...card, bullets: nextBullets };
                                updateCmsField('featureCards', next);
                              }}
                              className="flex-1 text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextBullets = (card.bullets || []).filter((_, i) => i !== bIdx);
                                const next = [...featureCards];
                                next[idx] = { ...card, bullets: nextBullets };
                                updateCmsField('featureCards', next);
                              }}
                              className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

    </>
  );
};
