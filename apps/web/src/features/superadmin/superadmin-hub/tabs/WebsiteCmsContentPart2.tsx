import React from 'react';
import { Testimonial, WebsitePricingCard } from '@directstay/shared/types/pms';
import { Plus, Trash2, X, PlusCircle } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { DIRECTSTAY_PRICING_CARDS } from '@directstay/shared/seo/pricingCards';
import { useSuperAdminHub } from '../context';

export const WebsiteCmsContentPart2: React.FC<any> = ({ pricingCards, visionPillars, testimonials }: any) => {
  const {
    cmsConfig,
    updateCmsField,
    newAuthor,
    setNewAuthor,
    newHotelNameTestimonial,
    setNewHotelNameTestimonial,
    newContent,
    setNewContent,
    newRating,
    setNewRating,
    persistTestimonials,
  } = useSuperAdminHub();
  return (
    <>
            {/* ============================================================== */}
            {/* SECTION 4: PRICING PLANS SECTION                               */}
            {/* ============================================================== */}
            <div id="cms-pricing" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-luxury-brown-100">
                <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600">
                  4. Pricing Plans Section (#pricing)
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !window.confirm(
                        'Replace all pricing cards with the current DirectStay plans?\n\n7-Day Free Trial (₹0)\nStandard Plan – PMS (₹5,999 first year, renewal ₹6,999)\nProfessional Plan – PMS + Channel Manager (₹13,999 first year, renewal ₹17,999)\nAdvanced Plan – PMS + Channel Manager (₹24,000 / year)\n\nNothing changes on the website until you click "Save All Website Changes".'
                      )
                    ) {
                      return;
                    }
                    updateCmsField(
                      'pricingCards',
                      DIRECTSTAY_PRICING_CARDS.map((c) => ({ ...c, features: [...c.features] }))
                    );
                    showToast('New plans loaded. Click "Save All Website Changes" to publish them.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-600 text-luxury-brown-950 text-xs font-bold cursor-pointer"
                >
                  Load Standard / Professional / Advanced plans
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCmsField('pricingCards', [
                      ...pricingCards,
                      {
                        id: `pc-${Date.now()}`,
                        planKey: 'Yearly',
                        title: 'Custom Enterprise Pack',
                        description: 'Tailored package for multi-property hotel groups.',
                        priceText: '₹24,999',
                        periodText: '/ Year',
                        gstText: '+ 18% GST Applicable',
                        features: ['Unlimited Rooms capability', '24/7 Priority Concierge Desk'],
                        buttonText: 'Select Enterprise Pack',
                        isPopular: false,
                        badgeText: ''
                      }
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-brown-900 hover:bg-luxury-brown-950 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Pricing Plan Card
                </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Pricing Section Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.pricingHeading || ''}
                    onChange={(e) => updateCmsField('pricingHeading', e.target.value)}
                    placeholder="Select Your Premium SaaS Package"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Pricing Section Subtitle</label>
                  <input
                    type="text"
                    value={cmsConfig.pricingSubtitle || ''}
                    onChange={(e) => updateCmsField('pricingSubtitle', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pricingCards.map((plan, idx) => (
                  <div
                    key={plan.id || idx}
                    className={`p-4 bg-white rounded-2xl border space-y-3 ${
                      (plan.isPopular ?? plan.isHighlighted) ? 'border-luxury-gold-500 ring-1 ring-luxury-gold-500/30' : 'border-luxury-brown-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">
                        Pricing Card #{idx + 1} ({plan.planKey})
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-luxury-brown-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(plan.isPopular ?? plan.isHighlighted)}
                            onChange={(e) => {
                              const next = [...pricingCards];
                              next[idx] = { ...plan, isPopular: e.target.checked, isHighlighted: e.target.checked };
                              updateCmsField('pricingCards', next);
                            }}
                            className="rounded text-luxury-gold-500"
                          />
                          <span>Highlight Popular</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => updateCmsField('pricingCards', pricingCards.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Delete Plan Card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Plan Title</label>
                        <input
                          type="text"
                          value={plan.title}
                          onChange={(e) => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, title: e.target.value };
                            updateCmsField('pricingCards', next);
                          }}
                          className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Onboarding Plan Target</label>
                        <select
                          value={plan.planKey}
                          onChange={(e) => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, planKey: e.target.value as WebsitePricingCard['planKey'] };
                            updateCmsField('pricingCards', next);
                          }}
                          className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                        >
                          <option value="Trial">Trial (7-Day Free Trial)</option>
                          <option value="Monthly">Monthly (1 Month Pack)</option>
                          <option value="HalfYearly">HalfYearly (6 Month Pack)</option>
                          <option value="Yearly">Yearly (1 Year Pack)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Displayed Price (e.g. ₹1,899)</label>
                        <input
                          type="text"
                          value={plan.priceText}
                          onChange={(e) => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, priceText: e.target.value };
                            updateCmsField('pricingCards', next);
                          }}
                          className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Billing Period (e.g. / Month)</label>
                        <input
                          type="text"
                          value={plan.periodText}
                          onChange={(e) => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, periodText: e.target.value };
                            updateCmsField('pricingCards', next);
                          }}
                          className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">GST / Tax Subtext</label>
                        <input
                          type="text"
                          value={plan.gstText}
                          onChange={(e) => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, gstText: e.target.value };
                            updateCmsField('pricingCards', next);
                          }}
                          className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-luxury-brown-700 block">Button Text &amp; Badge</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={plan.buttonText}
                            onChange={(e) => {
                              const next = [...pricingCards];
                              next[idx] = { ...plan, buttonText: e.target.value };
                              updateCmsField('pricingCards', next);
                            }}
                            placeholder="Button Text"
                            className="w-1/2 text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2 py-1.5 text-luxury-brown-950"
                          />
                          <input
                            type="text"
                            value={plan.badgeText || ''}
                            onChange={(e) => {
                              const next = [...pricingCards];
                              next[idx] = { ...plan, badgeText: e.target.value };
                              updateCmsField('pricingCards', next);
                            }}
                            placeholder="Ribbon Badge (optional)"
                            className="w-1/2 text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2 py-1.5 text-luxury-brown-950"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-luxury-brown-700 block">Plan Short Description</label>
                      <input
                        type="text"
                        value={plan.description}
                        onChange={(e) => {
                          const next = [...pricingCards];
                          next[idx] = { ...plan, description: e.target.value };
                          updateCmsField('pricingCards', next);
                        }}
                        className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-800"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-luxury-brown-700">Included Plan Features</label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...pricingCards];
                            next[idx] = { ...plan, features: [...(plan.features || []), 'New Plan Feature'] };
                            updateCmsField('pricingCards', next);
                          }}
                          className="text-[11px] text-luxury-gold-600 font-bold hover:underline cursor-pointer"
                        >
                          + Add Feature Line
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {(plan.features || []).map((feat, fIdx) => (
                          <div key={fIdx} className="flex items-center gap-1">
                            <input
                              type="text"
                              value={feat}
                              onChange={(e) => {
                                const nextFeats = [...(plan.features || [])];
                                nextFeats[fIdx] = e.target.value;
                                const next = [...pricingCards];
                                next[idx] = { ...plan, features: nextFeats };
                                updateCmsField('pricingCards', next);
                              }}
                              className="flex-1 text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2 py-1 text-luxury-brown-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextFeats = (plan.features || []).filter((_, i) => i !== fIdx);
                                const next = [...pricingCards];
                                next[idx] = { ...plan, features: nextFeats };
                                updateCmsField('pricingCards', next);
                              }}
                              className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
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

            {/* ============================================================== */}
            {/* SECTION 5: OUR VISION SECTION                                  */}
            {/* ============================================================== */}
            <div id="cms-vision" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-luxury-brown-100">
                <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600">
                  5. Our Vision Section (#vision)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateCmsField('visionPillars', [
                      ...visionPillars,
                      { id: `vp-${Date.now()}`, title: 'New Vision Pillar', description: 'Supporting vision statement.' }
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-luxury-gold-600 hover:text-luxury-brown-950 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Vision Pillar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Vision Section Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.visionTitle || ''}
                    onChange={(e) => updateCmsField('visionTitle', e.target.value)}
                    placeholder="Pioneering Commission-Free Hospitality"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Vision Statement Quote</label>
                  <textarea
                    rows={2}
                    value={cmsConfig.visionContent || ''}
                    onChange={(e) => updateCmsField('visionContent', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {visionPillars.map((vp, idx) => (
                  <div key={vp.id || idx} className="p-3.5 bg-white rounded-xl border border-luxury-brown-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-luxury-gold-600 font-bold">Vision Pillar #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => updateCmsField('visionPillars', visionPillars.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={vp.title}
                      onChange={(e) => {
                        const next = [...visionPillars];
                        next[idx] = { ...vp, title: e.target.value };
                        updateCmsField('visionPillars', next);
                      }}
                      placeholder="Pillar Title"
                      className="w-full text-xs font-bold bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-950"
                    />
                    <textarea
                      rows={2}
                      value={vp.description}
                      onChange={(e) => {
                        const next = [...visionPillars];
                        next[idx] = { ...vp, description: e.target.value };
                        updateCmsField('visionPillars', next);
                      }}
                      placeholder="Pillar Description"
                      className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700 resize-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 6: CLIENT TESTIMONIALS SECTION                         */}
            {/* ============================================================== */}
            <div id="cms-testimonials" className="p-5 sm:p-6 rounded-2xl bg-luxury-beige-50/40 border border-luxury-brown-100 space-y-5">
              <h3 className="text-sm uppercase font-mono tracking-wider font-bold text-luxury-gold-600 pb-2 border-b border-luxury-brown-100">
                6. Client Testimonials Section (#testimonials)
              </h3>
              <p className="text-[11px] text-luxury-brown-600 bg-white border border-luxury-brown-100 rounded-xl px-3 py-2">
                Add only real reviews from DirectStay clients, in their own words, with their permission to show their name. Choose "No rating" if the client did not give stars. The reviews section appears on the website only after the first review is saved.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Testimonials Section Heading</label>
                  <input
                    type="text"
                    value={cmsConfig.testimonialsHeading || ''}
                    onChange={(e) => updateCmsField('testimonialsHeading', e.target.value)}
                    placeholder="Client Success Stories"
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950 font-serif font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-luxury-brown-700 block">Testimonials Section Subtitle</label>
                  <input
                    type="text"
                    value={cmsConfig.testimonialsSubtitle || ''}
                    onChange={(e) => updateCmsField('testimonialsSubtitle', e.target.value)}
                    className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-3.5 py-2 text-luxury-brown-950"
                  />
                </div>
              </div>

              {/* Existing Testimonials Editable List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {testimonials.map((t, idx) => (
                  <div key={t.id} className="p-4 bg-white rounded-2xl border border-luxury-brown-100 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={t.authorName}
                        onChange={(e) => {
                          const next = [...testimonials];
                          next[idx] = { ...t, authorName: e.target.value };
                          updateCmsField('testimonials', next);
                        }}
                        placeholder="Author Name"
                        className="font-bold text-luxury-brown-950 bg-luxury-beige-50/60 border border-luxury-brown-100 rounded-lg px-2.5 py-1 flex-1"
                      />
                      <input
                        type="text"
                        value={t.hotelName}
                        onChange={(e) => {
                          const next = [...testimonials];
                          next[idx] = { ...t, hotelName: e.target.value };
                          updateCmsField('testimonials', next);
                        }}
                        placeholder="Hotel Name"
                        className="font-mono text-luxury-gold-600 bg-luxury-beige-50/60 border border-luxury-brown-100 rounded-lg px-2.5 py-1 flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Delete the review by ${t.authorName || 'this client'} from the website?`)) return;
                          void persistTestimonials(
                            testimonials.filter((item) => item.id !== t.id),
                            'Review deleted from the website.'
                          );
                        }}
                        className="p-1.5 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg shrink-0 cursor-pointer"
                        title="Delete testimonial"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <select
                      value={Number(t.rating) || 0}
                      onChange={(e) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, rating: Number(e.target.value) };
                        updateCmsField('testimonials', next);
                      }}
                      className="text-xs bg-luxury-beige-50/60 border border-luxury-brown-100 rounded-lg px-2 py-1 text-luxury-brown-700"
                      aria-label="Rating given by the client"
                    >
                      <option value={0}>No rating</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{n} ★</option>
                      ))}
                    </select>
                    <textarea
                      rows={3}
                      value={t.content}
                      onChange={(e) => {
                        const next = [...testimonials];
                        next[idx] = { ...t, content: e.target.value };
                        updateCmsField('testimonials', next);
                      }}
                      className="w-full text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-lg px-2.5 py-1.5 text-luxury-brown-700 resize-none"
                    />
                  </div>
                ))}
                {testimonials.length === 0 && (
                  <p className="col-span-full text-center text-xs text-luxury-brown-400 font-mono py-3">
                    No testimonials added yet. Use the form below to add a client review.
                  </p>
                )}
              </div>

              {/* Add New Testimonial Form */}
              <div className="bg-white border border-luxury-brown-100 p-4 rounded-2xl space-y-3">
                <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-600 flex items-center gap-1">
                  <PlusCircle className="w-3.5 h-3.5" /> Add New Client Testimonial
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Client name"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    className="text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                  <input
                    type="text"
                    placeholder="Hotel name, city (optional)"
                    value={newHotelNameTestimonial}
                    onChange={(e) => setNewHotelNameTestimonial(e.target.value)}
                    className="text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <button
                      type="button"
                      onClick={() => setNewRating(0)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                        newRating === 0
                          ? 'bg-luxury-gold-500 text-luxury-brown-950'
                          : 'bg-luxury-beige-50 border border-luxury-brown-100 text-luxury-brown-600'
                      }`}
                    >
                      No rating
                    </button>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                          newRating === star
                            ? 'bg-luxury-gold-500 text-luxury-brown-950'
                            : 'bg-luxury-beige-50 border border-luxury-brown-100 text-luxury-brown-600'
                        }`}
                      >
                        {star} ★
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <textarea
                    rows={3}
                    placeholder="Review in the client's own words"
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    className="flex-1 resize-y text-xs bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl px-3 py-2 text-luxury-brown-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAuthor.trim() || !newContent.trim()) {
                        showToast('Please specify author name and testimonial message content.', 'warning');
                        return;
                      }
                      const newTestimonial: Testimonial = {
                        id: `t-${Date.now()}`,
                        authorName: newAuthor.trim(),
                        hotelName: newHotelNameTestimonial.trim(),
                        content: newContent.trim(),
                        rating: newRating
                      };
                      void persistTestimonials([...testimonials, newTestimonial], 'Review added and live on the website.');
                      setNewAuthor('');
                      setNewHotelNameTestimonial('');
                      setNewContent('');
                      setNewRating(0);
                    }}
                    className="px-5 py-2 bg-luxury-brown-900 hover:bg-luxury-brown-950 text-white font-serif font-bold text-xs rounded-xl cursor-pointer shrink-0"
                  >
                    + Add Testimonial
                  </button>
                </div>
              </div>
            </div>

    </>
  );
};
