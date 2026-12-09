import React from 'react';
import { Trash2 } from 'lucide-react';
import { getConversionEventsLog } from '../../../public-site/seoManager';
import { useSuperAdminHub } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const SuperAdminLeadsTab: React.FC<any> = () => {
  const {
    activeSubTab,
    LEAD_STATUS_OPTIONS,
    crmStatusFilter,
    setCrmStatusFilter,
    crmExpiryFilter,
    setCrmExpiryFilter,
    crmSourceFilter,
    setCrmSourceFilter,
    crmSearch,
    setCrmSearch,
    crmDateFrom,
    setCrmDateFrom,
    crmDateTo,
    setCrmDateTo,
    editingLeadId,
    setEditingLeadId,
    leadNoteDraft,
    setLeadNoteDraft,
    leadNextFollowUpDraft,
    setLeadNextFollowUpDraft,
    mergedSalesLeads,
    selectedLeadIds,
    setSelectedLeadIds,
    handleDeleteLead,
    handleBulkDeleteLeads,
    handleUpdateLeadField,
    handleTriggerTrialFollowUp,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'leads' && (() => {
        const conversionEvents = getConversionEventsLog();
        const countEvt = (name: string) => conversionEvents.filter((e) => e.eventName === name).length;
        const nowMs = Date.now();
        const isExpiringWithin48h = (expiryStr?: string) => {
          if (!expiryStr) return false;
          const diff = new Date(expiryStr + 'T23:59:59').getTime() - nowMs;
          return diff >= 0 && diff <= 48 * 60 * 60 * 1000;
        };

        const filteredLeads = mergedSalesLeads.filter((l) => {
          if (crmStatusFilter !== 'All' && l.subscriptionStatus !== crmStatusFilter) return false;
          if (crmSourceFilter !== 'All' && (l.leadSource || 'Direct') !== crmSourceFilter) return false;
          if (crmExpiryFilter === 'expiring48h' && !isExpiringWithin48h(l.trialExpiryDate)) return false;
          if (crmExpiryFilter === 'activeTrial') {
            const diff = l.trialExpiryDate ? new Date(l.trialExpiryDate + 'T23:59:59').getTime() - nowMs : -1;
            if (diff < 0 || l.subscriptionStatus === 'Paid Customer') return false;
          }
          if (crmExpiryFilter === 'expired') {
            const diff = l.trialExpiryDate ? new Date(l.trialExpiryDate + 'T23:59:59').getTime() - nowMs : 1;
            if (diff >= 0 && l.subscriptionStatus !== 'Trial Expired') return false;
          }
          if (crmDateFrom || crmDateTo) {
            const rawDate = String(
              l.registrationDate ||
                l.trialStartDate ||
                (l.demoBookingDateTime ? l.demoBookingDateTime.slice(0, 10) : '') ||
                ''
            ).slice(0, 10);
            if (crmDateFrom && (!rawDate || rawDate < crmDateFrom)) return false;
            if (crmDateTo && (!rawDate || rawDate > crmDateTo)) return false;
          }
          if (crmSearch.trim()) {
            const q = crmSearch.toLowerCase();
            return (
              (l.name || '').toLowerCase().includes(q) ||
              (l.hotelName || '').toLowerCase().includes(q) ||
              (l.phone || '').toLowerCase().includes(q) ||
              (l.email || '').toLowerCase().includes(q) ||
              (l.city || '').toLowerCase().includes(q)
            );
          }
          return true;
        });

        const allFilteredIds = filteredLeads.map((l) => l.id);
        const allFilteredSelected =
          allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedLeadIds.includes(id));

        const expiring48hCount = mergedSalesLeads.filter((l) => isExpiringWithin48h(l.trialExpiryDate) && l.subscriptionStatus !== 'Paid Customer').length;

        return (
          <div className="space-y-6 animate-fade-in">
            {/* Salesperson CRM & Conversion Analytics Header */}
            <div className="bg-gradient-to-r from-luxury-brown-950 via-luxury-brown-900 to-[#140D09] text-white p-6 rounded-2xl border border-luxury-gold-500/30 shadow-xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-widest text-luxury-gold-400 font-bold block">
                  Meta Ads, Trial Onboarding &amp; Annual Subscription Conversion Hub
                </span>
                <h2 className="text-xl sm:text-2xl font-serif font-bold text-white">
                  Salesperson Dashboard, Trial Follow-Up &amp; Lead Management
                </h2>
                <p className="text-xs text-luxury-brown-200 max-w-2xl">
                  Track 7-day free trial registrations, Calendly 15-minute demo bookings, 48-hour expiry alerts, and automated trial follow-up communications to convert trial hotels into annual subscribers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-mono">
                  ⚠️ Expiring &lt; 48h: <strong className="text-white">{expiring48hCount}</strong>
                </div>
                <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-mono">
                  Total Leads: <strong className="text-white">{mergedSalesLeads.length}</strong>
                </div>
              </div>
            </div>

            {/* Section 9: Analytics & Conversion Tracking Funnel Metrics */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Website &amp; Meta Ads Conversion Tracking Funnel (GA4 + Meta Pixel)
                  </h3>
                  <p className="text-xs text-luxury-brown-500">
                    Deduplicated conversion events across landing page visits, free-trial CTAs, Calendly demos, WhatsApp clicks, and verified subscriptions.
                  </p>
                </div>
                <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  Zero Sensitive PII Logged
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-center font-mono">
                {[
                  { key: 'landing_page_view', label: 'Landing Views', val: countEvt('landing_page_view') },
                  { key: 'trial_cta_click', label: 'Trial CTA Clicks', val: countEvt('trial_cta_click') },
                  { key: 'trial_registration', label: 'Trial Signups', val: countEvt('trial_registration') },
                  { key: 'demo_booking', label: 'Demo Bookings', val: countEvt('demo_booking') },
                  { key: 'whatsapp_click', label: 'WhatsApp Clicks', val: countEvt('whatsapp_click') },
                  { key: 'pricing_page_view', label: 'Pricing Views', val: countEvt('pricing_page_view') },
                  { key: 'checkout_start', label: 'Checkout Starts', val: countEvt('checkout_start') },
                  { key: 'subscription_purchase', label: 'Paid Purchases', val: countEvt('subscription_purchase') }
                ].map((m) => (
                  <div key={m.key} className="p-3 rounded-xl bg-luxury-beige-50/70 border border-luxury-brown-100">
                    <span className="text-lg font-bold text-luxury-brown-950 block">{m.val}</span>
                    <span className="text-[10px] text-luxury-brown-600 block mt-0.5">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 7: Automated Trial Communication Schedule Reference */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                Automated 7-Day Trial Follow-Up Schedule (Click any stage on a lead row below to dispatch via WhatsApp/Email)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                {[
                  { day: 'Immediate', title: 'Welcome & Login Details', desc: 'Instant account credentials & dashboard link.' },
                  { day: 'Day 1', title: 'Quick Setup Guide', desc: 'Add rooms, set rates & test first check-in.' },
                  { day: 'Day 3', title: 'Feature Highlight', desc: 'Reservations, GST billing & daily reports.' },
                  { day: 'Day 5', title: 'Trial Reminder + Demo', desc: '2 days left — offer free 15-min specialist call.' },
                  { day: 'Day 6', title: 'Expiry Reminder', desc: 'Final 24h notice + subscription plan options.' },
                  { day: 'Day 7', title: 'Upgrade to Annual Plan', desc: 'Trial expired — upgrade to ₹14,000/yr pack.' }
                ].map((st) => (
                  <div key={st.day} className="p-3 rounded-xl bg-luxury-beige-50/50 border border-luxury-brown-100 space-y-1">
                    <span className="text-[10px] font-mono uppercase font-bold text-luxury-gold-700 block">{st.day}</span>
                    <p className="font-bold text-luxury-brown-950">{st.title}</p>
                    <p className="text-[11px] text-luxury-brown-600 leading-snug">{st.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Search Hotel, Owner, Phone, City..."
                  value={crmSearch}
                  onChange={(e) => setCrmSearch(e.target.value)}
                  className="px-3.5 py-2 border border-luxury-brown-200 rounded-xl text-xs w-56"
                />
                <select
                  value={crmStatusFilter}
                  onChange={(e) => setCrmStatusFilter(e.target.value)}
                  aria-label="Filter by Lead Status"
                  className="px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs bg-white font-semibold"
                >
                  <option value="All">All Statuses ({mergedSalesLeads.length})</option>
                  {LEAD_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <select
                  value={crmExpiryFilter}
                  onChange={(e) => setCrmExpiryFilter(e.target.value as any)}
                  aria-label="Filter by Trial Expiry"
                  className="px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs bg-white font-semibold"
                >
                  <option value="all">All Trial Timelines</option>
                  <option value="expiring48h">⚠️ Expiring Within 48 Hours ({expiring48hCount})</option>
                  <option value="activeTrial">Active 7-Day Trials</option>
                  <option value="expired">Expired Trials</option>
                </select>
                <select
                  value={crmSourceFilter}
                  onChange={(e) => setCrmSourceFilter(e.target.value)}
                  aria-label="Filter by Lead Source"
                  className="px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs bg-white font-semibold"
                >
                  <option value="All">All Sources</option>
                  <option value="Meta Ads">Meta Ads</option>
                  <option value="Google">Google</option>
                  <option value="Organic">Organic</option>
                  <option value="Direct">Direct</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Calendly">Calendly</option>
                </select>

                {/* Date Range Filter (From Date / To Date) */}
                <div className="flex flex-wrap items-center gap-1.5 bg-luxury-beige-50/70 px-2.5 py-1 rounded-xl border border-luxury-brown-200">
                  <span className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Date:</span>
                  <input
                    type="date"
                    value={crmDateFrom}
                    onChange={(e) => setCrmDateFrom(e.target.value)}
                    title="From Date"
                    className="px-2 py-1 border border-luxury-brown-200 rounded-lg text-xs bg-white font-mono"
                  />
                  <span className="text-[10px] text-luxury-brown-400">to</span>
                  <input
                    type="date"
                    value={crmDateTo}
                    onChange={(e) => setCrmDateTo(e.target.value)}
                    title="To Date"
                    className="px-2 py-1 border border-luxury-brown-200 rounded-lg text-xs bg-white font-mono"
                  />
                  {(crmDateFrom || crmDateTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCrmDateFrom('');
                        setCrmDateTo('');
                      }}
                      className="px-1.5 py-0.5 text-[10px] font-mono font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Bulk Delete Option in Filter Bar */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBulkDeleteLeads(selectedLeadIds)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                    selectedLeadIds.length > 0
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700 shadow-sm'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    Delete Selected{selectedLeadIds.length > 0 ? ` (${selectedLeadIds.length})` : ''}
                  </span>
                </button>
              </div>
            </div>

            {/* Leads CRM Table */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-luxury-brown-950 text-white font-mono uppercase text-[10px]">
                    <tr>
                      <th className="p-3.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedLeadIds(
                                Array.from(new Set([...selectedLeadIds, ...allFilteredIds]))
                              );
                            } else {
                              setSelectedLeadIds(
                                selectedLeadIds.filter((id) => !allFilteredIds.includes(id))
                              );
                            }
                          }}
                          title="Select All Leads"
                          className="w-4 h-4 accent-luxury-gold-500 rounded cursor-pointer"
                        />
                      </th>
                      <th className="p-3.5">Hotel &amp; Contact Person</th>
                      <th className="p-3.5">Source &amp; City</th>
                      <th className="p-3.5">Trial Start / Expiry</th>
                      <th className="p-3.5">Calendly Demo Slot</th>
                      <th className="p-3.5">Lead Status</th>
                      <th className="p-3.5">Salesperson Notes &amp; Next Follow-Up</th>
                      <th className="p-3.5">Automated Follow-Up Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {filteredLeads.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-luxury-brown-400 font-mono italic">
                          No leads match the selected filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredLeads.map((lead) => {
                        const expSoon = isExpiringWithin48h(lead.trialExpiryDate) && lead.subscriptionStatus !== 'Paid Customer';
                        const isEditing = editingLeadId === lead.id;
                        const isSelected = selectedLeadIds.includes(lead.id);
                        return (
                          <tr key={lead.id} className={isSelected ? 'bg-rose-50/40' : expSoon ? 'bg-amber-50/70 hover:bg-amber-50' : 'hover:bg-luxury-beige-50/40'}>
                            <td className="p-3.5 align-top text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedLeadIds((prev) => [...prev, lead.id]);
                                  } else {
                                    setSelectedLeadIds((prev) => prev.filter((id) => id !== lead.id));
                                  }
                                }}
                                className="w-4 h-4 accent-rose-600 rounded cursor-pointer mt-1"
                              />
                            </td>
                            <td className="p-3.5 align-top">
                              <div className="font-serif font-bold text-sm text-luxury-brown-950 flex items-center gap-1.5">
                                <span>{lead.hotelName}</span>
                                {expSoon && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-mono uppercase font-bold">
                                    Expiring &lt; 48h
                                  </span>
                                )}
                              </div>
                              <div className="text-luxury-brown-700 font-semibold mt-0.5">{lead.name}</div>
                              <div className="font-mono text-[11px] text-luxury-brown-500">{lead.phone}</div>
                              {lead.email && <div className="font-mono text-[10px] text-luxury-gold-700">{lead.email}</div>}
                            </td>
                            <td className="p-3.5 align-top font-mono">
                              <span className="px-2 py-0.5 rounded bg-luxury-beige-100 text-luxury-brown-900 font-bold text-[10px]">
                                {lead.leadSource || 'Direct'}
                              </span>
                              <div className="text-[11px] text-luxury-brown-700 mt-1">{lead.city || 'India'}</div>
                              <div className="text-[10px] text-luxury-brown-400">Rooms: {lead.roomsCount || '10-20'}</div>
                            </td>
                            <td className="p-3.5 align-top font-mono text-[11px]">
                              {lead.trialStartDate ? (
                                <>
                                  <div>Start: <strong>{lead.trialStartDate}</strong></div>
                                  <div className={expSoon ? 'text-rose-700 font-bold' : 'text-luxury-brown-800'}>
                                    Expiry: <strong>{lead.trialExpiryDate}</strong>
                                  </div>
                                </>
                              ) : (
                                <span className="text-luxury-brown-400 italic">Demo Lead (No Trial Yet)</span>
                              )}
                              <div className="text-[10px] text-luxury-brown-400 mt-1">
                                Reg: {lead.registrationDate || '—'}
                              </div>
                            </td>
                            <td className="p-3.5 align-top font-mono text-[11px]">
                              {lead.demoBookingDateTime ? (
                                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold block">
                                  📅 {lead.demoBookingDateTime}
                                </span>
                              ) : (
                                <span className="text-luxury-brown-400 italic">Not Scheduled</span>
                              )}
                            </td>
                            <td className="p-3.5 align-top">
                              <select
                                value={lead.subscriptionStatus || 'New Trial'}
                                onChange={(e) => handleUpdateLeadField(lead, { subscriptionStatus: e.target.value })}
                                aria-label="Lead Status"
                                className="px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white text-luxury-brown-950"
                              >
                                {LEAD_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3.5 align-top max-w-xs">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <textarea
                                    rows={2}
                                    value={leadNoteDraft}
                                    onChange={(e) => setLeadNoteDraft(e.target.value)}
                                    className="w-full p-2 border rounded-lg text-xs"
                                    placeholder="Add salesperson call notes..."
                                  />
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-mono">Next Call:</span>
                                    <input
                                      type="date"
                                      value={leadNextFollowUpDraft}
                                      onChange={(e) => setLeadNextFollowUpDraft(e.target.value)}
                                      className="p-1 border rounded text-xs font-mono"
                                    />
                                  </div>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleUpdateLeadField(lead, {
                                          salespersonNotes: leadNoteDraft,
                                          nextFollowUpDate: leadNextFollowUpDraft,
                                          followUpHistory: [
                                            {
                                              date: new Date().toISOString(),
                                              stage: 'Salesperson Note',
                                              channel: 'CRM',
                                              summary: leadNoteDraft
                                            },
                                            ...(lead.followUpHistory || [])
                                          ]
                                        });
                                        setEditingLeadId(null);
                                      }}
                                      className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold cursor-pointer"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingLeadId(null)}
                                      className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded text-[11px] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <p className="text-xs text-luxury-brown-800">{lead.salespersonNotes || 'No notes yet.'}</p>
                                  <p className="text-[10px] font-mono text-luxury-brown-500">
                                    Next Follow-Up: <strong>{lead.nextFollowUpDate || 'Not set'}</strong>
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingLeadId(lead.id);
                                      setLeadNoteDraft(lead.salespersonNotes || '');
                                      setLeadNextFollowUpDraft(lead.nextFollowUpDate || getTodayIst());
                                    }}
                                    className="text-[11px] font-mono text-luxury-gold-700 hover:underline font-bold cursor-pointer"
                                  >
                                    ✎ Update Notes / Next Date
                                  </button>
                                  {lead.followUpHistory && lead.followUpHistory.length > 0 && (
                                    <div className="pt-1 border-t border-luxury-brown-100 text-[10px] font-mono text-emerald-700">
                                      Last Action: {lead.followUpHistory[0].stage} ({String(lead.followUpHistory[0].date).substring(0, 10)})
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="p-3.5 align-top">
                              <div className="flex flex-wrap gap-1 max-w-[230px]">
                                {[
                                  {
                                    stage: 'Day 1 Setup',
                                    msg: `Hi ${lead.name}, welcome to DirectStay PMS for ${lead.hotelName}! Here is your quick Day-1 guide to add rooms, set tariffs, and complete your first guest check-in.`
                                  },
                                  {
                                    stage: 'Day 3 Features',
                                    msg: `Hi ${lead.name}, hope ${lead.hotelName}'s trial is going great! Have you tried GST Billing, Room Matrix Reservations, and Daily Cash Reports yet?`
                                  },
                                  {
                                    stage: 'Day 5 Demo Offer',
                                    msg: `Hi ${lead.name}, your 7-day DirectStay PMS trial for ${lead.hotelName} has 2 days remaining. Would you like a free 15-minute live walkthrough with our specialist?`
                                  },
                                  {
                                    stage: 'Day 6 24h Alert',
                                    msg: `Hi ${lead.name}, reminder: ${lead.hotelName}'s 7-day free trial expires tomorrow. All your hotel data is safe — reply to activate your Monthly (₹1,899) or Annual (₹14,000) plan.`
                                  },
                                  {
                                    stage: 'Day 7 Upgrade',
                                    msg: `Hi ${lead.name}, ${lead.hotelName}'s 7-day trial has concluded. Upgrade to our 1-Year Enterprise Pack (₹14,000 + GST) today to keep uninterrupted access to your PMS.`
                                  }
                                ].map((act) => (
                                  <button
                                    key={act.stage}
                                    type="button"
                                    onClick={() => handleTriggerTrialFollowUp(lead, act.stage, act.msg)}
                                    className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-[10px] font-mono font-bold transition-colors cursor-pointer"
                                  >
                                    {act.stage}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLead(lead)}
                                  className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[10px] font-mono font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                  title="Delete Lead"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
