import React from 'react';
import { SystemWebsiteConfig, WebsiteNavItem } from '@directstay/shared/types/pms';
import { DEFAULT_WHATSAPP_NUMBER } from '../../../../shared/ui/WhatsAppSupportWidget';
import { Plus, Trash2, Globe, Save, CheckCircle } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import { WebsiteCmsSeoPanel } from './WebsiteCmsSeoPanel';
import { WebsiteCmsContentPart1 } from './WebsiteCmsContentPart1';
import { WebsiteCmsContentPart2 } from './WebsiteCmsContentPart2';
import { WebsiteCmsContentPart3 } from './WebsiteCmsContentPart3';
import { useSuperAdminHub } from '../context';

export const WebsiteCmsTab: React.FC<any> = () => {
  const {
    onUpdateSystemWebsite,
    activeSubTab,
    cmsSubPanel,
    setCmsSubPanel,
    cmsConfig,
    setCmsConfig,
    saveSuccess,
    setSaveSuccess,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'website' && (() => {
        const handleSaveWebsiteCms = async () => {
          const syncedHeroTitle = [
            cmsConfig.heroTitleLine1,
            cmsConfig.heroTitleLine2,
            cmsConfig.heroTitleLine3
          ]
            .filter(Boolean)
            .join(' ') || cmsConfig.heroTitle;

          const updatedConfig: SystemWebsiteConfig = {
            ...cmsConfig,
            heroTitle: syncedHeroTitle
          };
          onUpdateSystemWebsite(updatedConfig);
          try {
            const res = await syncAllToSupabase({ systemWebsite: updatedConfig });
            if (res && res.success) {
              setSaveSuccess(true);
              showToast('Website CMS saved successfully to live database!', 'success');
              setTimeout(() => setSaveSuccess(false), 3500);
            } else {
              showToast(res?.error || 'Failed to sync Website CMS to server', 'error');
            }
          } catch (e: any) {
            showToast(e?.message || 'Error saving Website CMS', 'error');
          }
        };

        const heroTrustBadges = cmsConfig.heroTrustBadges || [];
        const heroBottomPillars = cmsConfig.heroBottomPillars || [];
        const featureCards = cmsConfig.featureCards || [];
        const pricingCards = cmsConfig.pricingCards || [];
        const visionPillars = cmsConfig.visionPillars || [];
        const testimonials = cmsConfig.testimonials || [];
        const customSections = cmsConfig.customSections || [];

        return (
          <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 md:p-8 space-y-8 shadow-sm">
            {/* Top Header & Save Action */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-luxury-brown-100">
              <div>
                <h2 className="text-2xl font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Globe className="w-6 h-6 text-luxury-gold-500" />{' '}
                  {cmsConfig.businessName || 'DirectStay'} Full Website CMS Editor
                </h2>
                <p className="text-xs text-luxury-brown-500 mt-1">
                  Customize every section of the public website: Navbar, WhatsApp, Hero, Features, Pricing Plans, Vision, Testimonials, Contact, Footer &amp; Custom Sections.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveWebsiteCms}
                  className="inline-flex items-center gap-2 py-3 px-6 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-md transition-all duration-200 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save All Website Changes</span>
                </button>
              </div>
            </div>

            {saveSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-3 text-sm font-semibold">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>All website sections, pricing cards, WhatsApp settings, footer, and custom sections have been saved!</span>
              </div>
            )}

            {/* Master Sub-View Tabs inside Website CMS: Content | Navigation | Complete SEO | UPI & WhatsApp */}
            <div className="flex flex-wrap items-center gap-2 border-b border-luxury-brown-100 pb-4">
              {[
                { id: 'content' as const, label: 'Website Content & Sections' },
                { id: 'navigation' as const, label: 'Header / Footer Nav & Dynamic Pricing' },
                { id: 'seo' as const, label: 'Complete SEO, Sitemap, Redirects & Audit' },
                { id: 'payments' as const, label: 'UPI Payment, GST & WhatsApp Config' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCmsSubPanel(t.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    cmsSubPanel === t.id
                      ? 'bg-luxury-brown-950 text-luxury-gold-400 border-luxury-brown-950 shadow-sm'
                      : 'bg-luxury-beige-50/70 text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {cmsSubPanel === 'navigation' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl border border-luxury-brown-200 bg-luxury-beige-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                      Dynamic Pricing Page Connection
                    </h3>
                    <p className="text-xs text-luxury-brown-600 mt-0.5">
                      When enabled, the public <code>/pricing</code> page automatically renders active plans from <strong>Packages &amp; Plans</strong> (₹5,999 / ₹12,999 / ₹14,999 + 18% GST).
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-luxury-brown-200 text-xs font-bold cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(cmsConfig.useDynamicPackagesOnPricing)}
                      onChange={(e) =>
                        setCmsConfig({ ...cmsConfig, useDynamicPackagesOnPricing: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Connect Pricing Page to Package Manager</span>
                  </label>
                </div>

                {/* Header Navigation Links */}
                <div className="p-5 rounded-2xl border border-luxury-brown-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                        Custom Header Navigation Menu Links
                      </h3>
                      <p className="text-xs text-luxury-brown-500">
                        Add custom links (e.g. <code>/page/offers</code>, <code>/blog/</code>, or external URLs) to the public header navbar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = Array.isArray(cmsConfig.headerNavLinks) ? cmsConfig.headerNavLinks : [];
                        const next: WebsiteNavItem[] = [
                          ...cur,
                          { id: `hnav-${Date.now()}`, label: 'New Link', href: '/pricing', isVisible: true, isExternal: false },
                        ];
                        setCmsConfig({ ...cmsConfig, headerNavLinks: next });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-luxury-brown-950 text-luxury-gold-400 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Header Link
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(cmsConfig.headerNavLinks || []).map((nav, idx) => (
                      <div key={nav.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-luxury-beige-50/50 p-2.5 rounded-xl border border-luxury-brown-100 text-xs">
                        <input
                          type="text"
                          value={nav.label}
                          onChange={(e) => {
                            const next = [...(cmsConfig.headerNavLinks || [])];
                            next[idx] = { ...nav, label: e.target.value };
                            setCmsConfig({ ...cmsConfig, headerNavLinks: next });
                          }}
                          placeholder="Label"
                          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-luxury-brown-200 bg-white font-semibold"
                        />
                        <input
                          type="text"
                          value={nav.href}
                          onChange={(e) => {
                            const next = [...(cmsConfig.headerNavLinks || [])];
                            next[idx] = { ...nav, href: e.target.value };
                            setCmsConfig({ ...cmsConfig, headerNavLinks: next });
                          }}
                          placeholder="/page/slug or https://..."
                          className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-luxury-brown-200 bg-white font-mono"
                        />
                        <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={nav.isVisible !== false}
                            onChange={(e) => {
                              const next = [...(cmsConfig.headerNavLinks || [])];
                              next[idx] = { ...nav, isVisible: e.target.checked };
                              setCmsConfig({ ...cmsConfig, headerNavLinks: next });
                            }}
                          />
                          Visible
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (cmsConfig.headerNavLinks || []).filter((_, i) => i !== idx);
                            setCmsConfig({ ...cmsConfig, headerNavLinks: next });
                          }}
                          className="sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer justify-self-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {(!cmsConfig.headerNavLinks || cmsConfig.headerNavLinks.length === 0) && (
                      <p className="text-xs text-luxury-brown-400 italic">No custom header links added yet (core links Home, Features, Pricing, About, Contact remain active).</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Save SEO Live needs the same save as the rest of the Website CMS (it did nothing without it). */}
            <WebsiteCmsSeoPanel handleSaveWebsiteCms={handleSaveWebsiteCms} />
            {cmsSubPanel === 'payments' && (() => {
              const payCfg = cmsConfig.paymentSettings || {};
              const updatePay = (patch: Partial<NonNullable<SystemWebsiteConfig['paymentSettings']>>) =>
                setCmsConfig({ ...cmsConfig, paymentSettings: { ...payCfg, ...patch } });

              return (
                <div className="space-y-6 text-xs">
                  <div className="p-5 rounded-2xl border border-luxury-brown-200 space-y-4">
                    <div>
                      <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                        DirectStay UPI QR, GST Billing &amp; WhatsApp Support Configuration
                      </h3>
                      <p className="text-[11px] text-luxury-brown-500">
                        Controls the live UPI QR &amp; deep link shown on Membership Renewal Checkout, 18% GST tax invoice header, and floating WhatsApp Support across website, pricing, renewal, and customer dashboards.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">DirectStay UPI ID *</label>
                        <input
                          type="text"
                          value={payCfg.upiId || '7684023584-4@ybl'}
                          onChange={(e) => updatePay({ upiId: e.target.value })}
                          placeholder="merchant@upi"
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">UPI Merchant / Payee Name</label>
                        <input
                          type="text"
                          value={payCfg.upiPayeeName || cmsConfig.businessName || 'DirectStay Hospitality SaaS'}
                          onChange={(e) => updatePay({ upiPayeeName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">WhatsApp Support Number</label>
                        <input
                          type="text"
                          value={cmsConfig.whatsappNumber || DEFAULT_WHATSAPP_NUMBER}
                          onChange={(e) => setCmsConfig({ ...cmsConfig, whatsappNumber: e.target.value })}
                          placeholder="+91 7978563771"
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Default SaaS GST Rate (%)</label>
                        <input
                          type="number"
                          min="0"
                          max="28"
                          value={payCfg.defaultGstRate ?? 18}
                          onChange={(e) => updatePay({ defaultGstRate: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">DirectStay Company GSTIN</label>
                        <input
                          type="text"
                          value={payCfg.gstNumber || '21AABCU9603R1ZM'}
                          onChange={(e) => updatePay({ gstNumber: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">SAC Code</label>
                        <input
                          type="text"
                          value={payCfg.sacCode || '998315'}
                          onChange={(e) => updatePay({ sacCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Bank Name (NEFT/IMPS)</label>
                        <input
                          type="text"
                          value={payCfg.bankName || ''}
                          onChange={(e) => updatePay({ bankName: e.target.value })}
                          placeholder="e.g. HDFC Bank"
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Bank Account Number</label>
                        <input
                          type="text"
                          value={payCfg.bankAccountNumber || ''}
                          onChange={(e) => updatePay({ bankAccountNumber: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1">Bank IFSC Code</label>
                        <input
                          type="text"
                          value={payCfg.bankIfsc || ''}
                          onChange={(e) => updatePay({ bankIfsc: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Quick Section Jump Pills */}
            {cmsSubPanel === 'content' && (<>
            <div className="flex flex-wrap gap-2 bg-luxury-beige-50/70 p-3 rounded-2xl border border-luxury-brown-100 text-[11px] font-mono font-bold">
              <button type="button" onClick={() => document.getElementById('cms-identity')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">1. Identity, Navbar &amp; WhatsApp</button>
              <button type="button" onClick={() => document.getElementById('cms-hero')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">2. Hero &amp; 4 Bottom Pillars</button>
              <button type="button" onClick={() => document.getElementById('cms-features')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">3. Features Cards</button>
              <button type="button" onClick={() => document.getElementById('cms-pricing')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">4. Pricing Plans</button>
              <button type="button" onClick={() => document.getElementById('cms-vision')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">5. Our Vision</button>
              <button type="button" onClick={() => document.getElementById('cms-testimonials')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">6. Testimonials</button>
              <button type="button" onClick={() => document.getElementById('cms-contact')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">7. Contact Us</button>
              <button type="button" onClick={() => document.getElementById('cms-footer')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-100 text-luxury-brown-800 hover:border-luxury-gold-500 cursor-pointer">8. Footer</button>
              <button type="button" onClick={() => document.getElementById('cms-custom-sections')?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-lg bg-luxury-gold-500/20 border border-luxury-gold-500 text-luxury-brown-950 cursor-pointer">+ 9. Add New Custom Sections</button>
            </div>

              <WebsiteCmsContentPart1
                heroTrustBadges={heroTrustBadges}
                heroBottomPillars={heroBottomPillars}
                featureCards={featureCards}
              />
              <WebsiteCmsContentPart2
                pricingCards={pricingCards}
                visionPillars={visionPillars}
                testimonials={testimonials}
              />
              <WebsiteCmsContentPart3 customSections={customSections} />
            </>)}

            {/* Bottom Sticky Save Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-luxury-brown-100">
              <p className="text-xs text-luxury-brown-500">
                Changes made above will immediately reflect on the live Public Website once saved.
              </p>
              <button
                type="button"
                onClick={handleSaveWebsiteCms}
                className="inline-flex items-center gap-2 py-3 px-8 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-md transition-all duration-200 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save All Website Changes</span>
              </button>
            </div>
          </div>
        );
      })()}
    </>
  );
};
