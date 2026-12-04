import React from 'react';
import { WebsiteCustomSection, WebsiteCustomSectionItem } from '@directstay/shared/types/pms';
import { Plus, Trash2, Sparkles, X } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const WebsiteCmsContentPart3: React.FC<any> = ({ customSections }: any) => {
  const {
    cmsConfig,
    updateCmsField,
  } = useSuperAdminHub();
  return (
    <>
            {/* ============================================================== */}
            {/* SECTION 7: CONTACT US SECTION                                  */}
            {/* ============================================================== */}
            <div id="cms-contact" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600 pb-2 border-b border-luxury-brown-100">
                7. Contact Us Section (#contact)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Contact Section Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.contactHeading || ''}
                    onChange={(e) => updateCmsField('contactHeading', e.target.value)}
                    placeholder="Let's Discuss Your Growth"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Contact Section Subtitle</label>
                  <input
                    type="text"
                    value={cmsConfig.contactSubtitle || ''}
                    onChange={(e) => updateCmsField('contactSubtitle', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Card 1: Email */}
                <div className="p-4 bg-white rounded-xl border border-luxury-brown-100 space-y-2.5">
                  <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Contact Card 1 (Email)</span>
                  <input
                    type="text"
                    value={cmsConfig.contactEmailTitle || ''}
                    onChange={(e) => updateCmsField('contactEmailTitle', e.target.value)}
                    placeholder="Email Us"
                    className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                  <input
                    type="text"
                    value={cmsConfig.contactEmailSubtitle || ''}
                    onChange={(e) => updateCmsField('contactEmailSubtitle', e.target.value)}
                    placeholder="Direct Enterprise & Onboarding Desk"
                    className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700"
                  />
                  <input
                    type="email"
                    value={cmsConfig.supportEmail || ''}
                    onChange={(e) => updateCmsField('supportEmail', e.target.value)}
                    placeholder="ops@directstay.in"
                    className="w-full text-xs font-mono bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                </div>

                {/* Card 2: Helpline */}
                <div className="p-4 bg-white rounded-xl border border-luxury-brown-100 space-y-2.5">
                  <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Contact Card 2 (Phone Helpline)</span>
                  <input
                    type="text"
                    value={cmsConfig.contactPhoneTitle || ''}
                    onChange={(e) => updateCmsField('contactPhoneTitle', e.target.value)}
                    placeholder="Call Helpline"
                    className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                  <input
                    type="text"
                    value={cmsConfig.contactPhoneSubtitle || ''}
                    onChange={(e) => updateCmsField('contactPhoneSubtitle', e.target.value)}
                    placeholder="Priority Setup & Technical Support Line"
                    className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700"
                  />
                  <input
                    type="text"
                    value={cmsConfig.supportPhone || ''}
                    onChange={(e) => updateCmsField('supportPhone', e.target.value)}
                    placeholder="8260502545"
                    className="w-full text-xs font-mono bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                </div>

                {/* Card 3: Headquarters */}
                <div className="p-4 bg-white rounded-xl border border-luxury-brown-100 space-y-2.5">
                  <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Contact Card 3 (Headquarters)</span>
                  <input
                    type="text"
                    value={cmsConfig.contactAddressTitle || ''}
                    onChange={(e) => updateCmsField('contactAddressTitle', e.target.value)}
                    placeholder="Headquarters"
                    className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                  <input
                    type="text"
                    value={cmsConfig.contactAddressSubtitle || ''}
                    onChange={(e) => updateCmsField('contactAddressSubtitle', e.target.value)}
                    placeholder="Registered Hospitality Operations Hub"
                    className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700"
                  />
                  <input
                    type="text"
                    value={cmsConfig.contactAddress || ''}
                    onChange={(e) => updateCmsField('contactAddress', e.target.value)}
                    placeholder="Physical Address"
                    className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                  />
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 8: WEBSITE FOOTER CONFIGURATION                        */}
            {/* ============================================================== */}
            <div id="cms-footer" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600 pb-2 border-b border-luxury-brown-100">
                8. Website Footer Content &amp; Legal/GST Disclaimers
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Footer Brand Subtitle</label>
                  <input
                    type="text"
                    value={cmsConfig.footerTagline || ''}
                    onChange={(e) => updateCmsField('footerTagline', e.target.value)}
                    placeholder="Boutique SaaS System"
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Column 1 Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.footerPlatformTitle || ''}
                    onChange={(e) => updateCmsField('footerPlatformTitle', e.target.value)}
                    placeholder="Platform"
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Column 2 Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.footerEnterpriseTitle || ''}
                    onChange={(e) => updateCmsField('footerEnterpriseTitle', e.target.value)}
                    placeholder="Enterprise & Portals"
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Column 3 Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.footerDirectDeskTitle || ''}
                    onChange={(e) => updateCmsField('footerDirectDeskTitle', e.target.value)}
                    placeholder="Direct Desk"
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-luxury-brown-700 block">Footer Brand Description Paragraph</label>
                <textarea
                  rows={2}
                  value={cmsConfig.footerDescription || ''}
                  onChange={(e) => updateCmsField('footerDescription', e.target.value)}
                  className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Custom Copyright Line (Leave blank for automatic)</label>
                  <input
                    type="text"
                    value={cmsConfig.footerCopyrightText || ''}
                    onChange={(e) => updateCmsField('footerCopyrightText', e.target.value)}
                    placeholder={`© 2026 ${cmsConfig.businessName || 'DirectStay'}. All rights reserved.`}
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Bottom GST &amp; Tax Disclaimer</label>
                  <input
                    type="text"
                    value={cmsConfig.footerGstDisclaimer || ''}
                    onChange={(e) => updateCmsField('footerGstDisclaimer', e.target.value)}
                    placeholder="All listed premium plan packages are subject to 18% GST standard regulations."
                    className="w-full text-xs bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 9: CUSTOM DYNAMIC WEBSITE SECTIONS BUILDER             */}
            {/* ============================================================== */}
            <div id="cms-custom-sections" className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-luxury-beige-50/70 to-white border-2 border-luxury-gold-500/40 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-luxury-brown-100">
                <div>
                  <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-brown-950 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-luxury-gold-500" /> 9. Custom Homepage Sections Builder (Add Unlimited New Sections)
                  </h3>
                  <p className="text-xs text-luxury-brown-500 mt-0.5">
                    Create brand new sections that automatically appear on the public website with custom headings, subtitles, cards, and bullet points.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const newSec: WebsiteCustomSection = {
                      id: `csec-${Date.now()}`,
                      heading: 'New Custom Website Section',
                      subtitle: 'Introduce additional modules, partnerships, or hospitality highlights.',
                      items: [
                        {
                          id: `citem-${Date.now()}-1`,
                          title: 'Highlight Card One',
                          description: 'Describe your custom feature, service, or announcement here.',
                          badgeText: 'Featured',
                          bullets: ['Key benefit one', 'Key benefit two']
                        }
                      ]
                    };
                    updateCmsField('customSections', [...customSections, newSec]);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 text-xs font-bold shadow-sm cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" /> Add New Website Section
                </button>
              </div>

              {customSections.length === 0 ? (
                <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-luxury-brown-200 space-y-2">
                  <p className="text-sm font-serif font-bold text-luxury-brown-800">No extra custom sections added yet.</p>
                  <p className="text-xs text-luxury-brown-500">
                    Click &ldquo;+ Add New Website Section&rdquo; above to insert a new custom section onto the public website.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {customSections.map((sec, sIdx) => (
                    <div key={sec.id || sIdx} className="p-5 bg-white rounded-2xl border border-luxury-brown-200 space-y-4 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-luxury-brown-100">
                        <span className="text-xs font-mono uppercase font-bold text-luxury-gold-600">
                          Custom Section #{sIdx + 1}: {sec.heading}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...customSections];
                              const nextItems: WebsiteCustomSectionItem[] = [
                                ...(sec.items || []),
                                {
                                  id: `citem-${Date.now()}`,
                                  title: 'New Section Card',
                                  description: 'Card description text.',
                                  badgeText: '',
                                  bullets: ['Point 1']
                                }
                              ];
                              next[sIdx] = { ...sec, items: nextItems };
                              updateCmsField('customSections', next);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-luxury-brown-900 text-white text-xs font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Card to Section
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCmsField('customSections', customSections.filter((_, i) => i !== sIdx))}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove Section
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-luxury-brown-700 block">Section Heading</label>
                          <input
                            type="text"
                            value={sec.heading}
                            onChange={(e) => {
                              const next = [...customSections];
                              next[sIdx] = { ...sec, heading: e.target.value };
                              updateCmsField('customSections', next);
                            }}
                            className="w-full text-sm bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-luxury-brown-700 block">Section Subtitle</label>
                          <input
                            type="text"
                            value={sec.subtitle}
                            onChange={(e) => {
                              const next = [...customSections];
                              next[sIdx] = { ...sec, subtitle: e.target.value };
                              updateCmsField('customSections', next);
                            }}
                            className="w-full text-sm bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                          />
                        </div>
                      </div>

                      {/* Cards inside this Custom Section */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        {(sec.items || []).map((item, iIdx) => (
                          <div key={item.id || iIdx} className="p-3.5 bg-luxury-beige-50/40 rounded-xl border border-luxury-brown-100 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono uppercase text-luxury-brown-600 font-bold">Card #{iIdx + 1}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...customSections];
                                  next[sIdx] = {
                                    ...sec,
                                    items: (sec.items || []).filter((_, idx) => idx !== iIdx)
                                  };
                                  updateCmsField('customSections', next);
                                }}
                                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => {
                                const nextItems = [...(sec.items || [])];
                                nextItems[iIdx] = { ...item, title: e.target.value };
                                const next = [...customSections];
                                next[sIdx] = { ...sec, items: nextItems };
                                updateCmsField('customSections', next);
                              }}
                              placeholder="Card Title"
                              className="w-full text-xs font-bold bg-white border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                            />

                            <input
                              type="text"
                              value={item.badgeText || ''}
                              onChange={(e) => {
                                const nextItems = [...(sec.items || [])];
                                nextItems[iIdx] = { ...item, badgeText: e.target.value };
                                const next = [...customSections];
                                next[sIdx] = { ...sec, items: nextItems };
                                updateCmsField('customSections', next);
                              }}
                              placeholder="Optional Badge (e.g. New / 24x7)"
                              className="w-full text-xs font-mono bg-white border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-gold-600"
                            />

                            <textarea
                              rows={2}
                              value={item.description}
                              onChange={(e) => {
                                const nextItems = [...(sec.items || [])];
                                nextItems[iIdx] = { ...item, description: e.target.value };
                                const next = [...customSections];
                                next[sIdx] = { ...sec, items: nextItems };
                                updateCmsField('customSections', next);
                              }}
                              placeholder="Card Description"
                              className="w-full text-xs bg-white border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-800 resize-none"
                            />

                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-semibold text-luxury-brown-600">Bullet Points</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextItems = [...(sec.items || [])];
                                    nextItems[iIdx] = {
                                      ...item,
                                      bullets: [...(item.bullets || []), 'New Point']
                                    };
                                    const next = [...customSections];
                                    next[sIdx] = { ...sec, items: nextItems };
                                    updateCmsField('customSections', next);
                                  }}
                                  className="text-[10px] font-bold text-luxury-gold-600 hover:underline cursor-pointer"
                                >
                                  + Add Point
                                </button>
                              </div>
                              {(item.bullets || []).map((bp, bpIdx) => (
                                <div key={bpIdx} className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={bp}
                                    onChange={(e) => {
                                      const nextBullets = [...(item.bullets || [])];
                                      nextBullets[bpIdx] = e.target.value;
                                      const nextItems = [...(sec.items || [])];
                                      nextItems[iIdx] = { ...item, bullets: nextBullets };
                                      const next = [...customSections];
                                      next[sIdx] = { ...sec, items: nextItems };
                                      updateCmsField('customSections', next);
                                    }}
                                    className="flex-1 text-xs bg-white border border-luxury-brown-100 rounded-lg px-2 py-1 text-luxury-brown-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextBullets = (item.bullets || []).filter((_, idx) => idx !== bpIdx);
                                      const nextItems = [...(sec.items || [])];
                                      nextItems[iIdx] = { ...item, bullets: nextBullets };
                                      const next = [...customSections];
                                      next[sIdx] = { ...sec, items: nextItems };
                                      updateCmsField('customSections', next);
                                    }}
                                    className="text-rose-500 p-0.5 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
    </>
  );
};
