import React, { useState } from 'react';
import { buildSubscriptionLedger, type SubscriptionLedgerRow } from '@directstay/shared/billing/subscriptionLedger';
import { computeDaysRemaining } from '../../../subscription/MembershipRenewalCheckout';
import { DEFAULT_WHATSAPP_NUMBER, buildDirectStayWhatsappUrl } from '../../../../shared/ui/WhatsAppSupportWidget';
import { Activity } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminDashboardActivity: React.FC<any> = () => {
  const {
    hotels,
    setActiveSubTab,
    setCmsSubPanel,
    paymentStatusFilter,
    setPaymentStatusFilter,
    verifyingPaymentId,
    activityFilter,
    setActivityFilter,
    handleVerifySubscriptionPayment,
    filteredActivities,
    openRenewalModalForHotel,
    handleRejectRenewalRequest,
    setViewingSubscriptionInvoice,
  } = useSuperAdminHub();
  const [paymentPage, setPaymentPage] = useState(1);
  const PAYMENTS_PER_PAGE = 10;
  return (
    <>
            {/* Live SaaS Activity Stream */}
            <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-luxury-gold-500" /> SaaS Operations Recent Activities
                  </h3>
                  <p className="text-xs text-luxury-brown-500">
                    Real-time logs for DirectStay SaaS business registrations, license approvals, and membership status upgrades.
                  </p>
                </div>

                {/* Filters Row */}
                <div className="flex flex-wrap gap-1.5 bg-luxury-beige-100/50 p-1 rounded-xl border border-luxury-brown-100/30">
                  {(['All', 'Registration', 'Approval', 'Renewal', 'Upgrade', 'Suspension'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setActivityFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all font-mono uppercase ${activityFilter === f ? 'bg-luxury-brown-950 text-white shadow-xs' : 'text-luxury-brown-600 hover:bg-luxury-beige-100'}`}
                    >
                      {f}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Activity Timeline List */}
              <div className="relative border-l-2 border-luxury-brown-50 pl-6 ml-3 space-y-6">
                {filteredActivities.length === 0 ? (
                  <div className="text-center py-6 text-xs text-luxury-brown-400 font-mono">
                    No recent events matched this SaaS activity filter.
                  </div>
                ) : (
                  filteredActivities.map((act) => {
                    let pillColor = "text-sky-700 bg-sky-50 border-sky-100";
                    if (act.type === 'Approval') pillColor = "text-emerald-700 bg-emerald-50 border-emerald-100";
                    if (act.type === 'Renewal') pillColor = "text-teal-700 bg-teal-50 border-teal-100";
                    if (act.type === 'Upgrade') pillColor = "text-purple-700 bg-purple-50 border-purple-100";
                    if (act.type === 'Suspension') pillColor = "text-rose-700 bg-rose-50 border-rose-100";

                    return (
                      <div key={act.id} className="relative group animate-fade-in">
                        <div className="absolute -left-[31px] top-1.5 w-4.5 h-4.5 rounded-full bg-white border-2 border-luxury-gold-500 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-luxury-gold-500" />
                        </div>

                        <div className="bg-luxury-beige-50/40 border border-luxury-brown-100/40 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white hover:shadow-xs hover:border-luxury-gold-500/10 transition-all">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-luxury-brown-950 text-xs">{act.hotelName}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase font-bold border ${pillColor}`}>
                                {act.type}
                              </span>
                              {act.amount && (
                                <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                                  {act.amount}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-luxury-brown-600">{act.description}</p>
                          </div>

                          <div className="text-right shrink-0 font-mono">
                            <span className="text-[10px] text-luxury-brown-400 block">{act.date}</span>
                            <span className="text-[9px] text-luxury-brown-400 block">{act.time}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* SaaS Payments Ledger, Renewal Verification & Upgrade History */}
            {(() => {
              // Payments the hotels submitted, payments recorded by the Renew form, older Renew-form invoices that
              // have no payment entry, and pending requests (see buildSubscriptionLedger).
              const allPayments: SubscriptionLedgerRow[] = buildSubscriptionLedger(hotels);

              const pendingCount = allPayments.filter((p) => p.status === 'Pending').length;
              const approvedCount = allPayments.filter((p) => p.status === 'Approved').length;
              const failedCount = allPayments.filter((p) => p.status === 'Failed' || p.status === 'Rejected').length;
              const verifiedRevenue = allPayments
                .filter((p) => p.status === 'Approved')
                .reduce((s, p) => s + Number(p.totalAmount || 0), 0);

              const filteredPayments = allPayments.filter((p) =>
                paymentStatusFilter === 'All' ? true : p.status === paymentStatusFilter
              );
              const paymentPages = Math.max(1, Math.ceil(filteredPayments.length / PAYMENTS_PER_PAGE));
              const currentPaymentPage = Math.min(paymentPage, paymentPages);
              const pagePayments = filteredPayments.slice(
                (currentPaymentPage - 1) * PAYMENTS_PER_PAGE,
                currentPaymentPage * PAYMENTS_PER_PAGE
              );

              const expiringOrExpiredHotels = hotels
                .map((h) => ({ hotel: h, days: computeDaysRemaining(h.subscriptionEndDate) }))
                .filter(({ hotel: h, days }) => h.subscriptionStatus === 'Expired' || (days !== null && days <= 15))
                .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));

              return (
                <div className="space-y-6">
                  {/* Payments & Renewal Verification Ledger */}
                  <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-luxury-brown-100 pb-4">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-luxury-gold-700 block">
                          Verified Billing &amp; Reconciliation Queue
                        </span>
                        <h3 className="text-lg font-serif font-bold text-luxury-brown-950">
                          Subscription Payments, Renewals &amp; Upgrade History ({allPayments.length})
                        </h3>
                        <p className="text-xs text-luxury-brown-500">
                          Verify UTR receipts before activating memberships. Approved payments automatically extend validity and issue 18% GST Invoices &amp; Payment Receipts.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Verified: {approvedCount} (₹{verifiedRevenue.toLocaleString('en-IN')})
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                          Pending: {pendingCount}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                          Rejected/Failed: {failedCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono font-bold">
                      {(['All', 'Pending', 'Approved', 'Rejected', 'Failed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setPaymentStatusFilter(st);
                            setPaymentPage(1);
                          }}
                          className={`px-3 py-1 rounded-lg border cursor-pointer ${
                            paymentStatusFilter === st
                              ? 'bg-luxury-brown-950 text-luxury-gold-400 border-luxury-brown-950'
                              : 'bg-white text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    {filteredPayments.length > 0 ? (
                      <div className="overflow-x-auto border border-luxury-brown-100 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-luxury-beige-50 border-b border-luxury-brown-100 text-[10px] font-mono uppercase text-luxury-brown-600">
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Hotel</th>
                              <th className="py-2.5 px-3">Package / Type</th>
                              <th className="py-2.5 px-3">Mode &amp; UTR</th>
                              <th className="py-2.5 px-3 text-right">Amount (Incl. GST)</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Verification Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-luxury-brown-100">
                            {pagePayments.map((pay) => (
                              <tr key={pay.id} className="hover:bg-luxury-beige-50/40">
                                <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">{pay.createdAt}</td>
                                <td className="py-2.5 px-3 font-bold text-luxury-brown-950">{pay.hotelName}</td>
                                <td className="py-2.5 px-3">
                                  <span className="font-semibold block">{pay.packageName}</span>
                                  <span className="text-[10px] font-mono text-luxury-gold-700">
                                    {pay.isUpgrade ? `Upgrade from ${pay.previousPackageName || 'Previous'}` : 'Renewal'}
                                    {pay.source === 'request' ? ' • Hotel request' : pay.source === 'invoice' ? ' • Renew form' : ''}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px]">
                                  {pay.paymentMethod}
                                  {pay.utrNumber ? <span className="block text-luxury-brown-600">UTR: {pay.utrNumber}</span> : null}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-right">
                                  ₹{Number(pay.totalAmount || 0).toLocaleString('en-IN')}
                                  <span className="block text-[9px] text-luxury-brown-500">
                                    Base ₹{Number(pay.baseAmount || 0).toLocaleString('en-IN')} + {pay.gstRate ?? 18}% GST
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                      pay.status === 'Approved'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : pay.status === 'Pending'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {pay.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  {pay.status === 'Pending' && pay.source === 'request' ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const h = hotels.find((x: { id: string }) => x.id === pay.hotelId);
                                          if (h) openRenewalModalForHotel(h);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                                      >
                                        Review &amp; Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (window.confirm(`Reject the renewal request of ${pay.hotelName}?`)) handleRejectRenewalRequest(pay.hotelId);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  ) : pay.status === 'Pending' ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={verifyingPaymentId === pay.id}
                                        onClick={() => handleVerifySubscriptionPayment(pay.id, 'Approved')}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                      >
                                        ✓ Verify &amp; Activate
                                      </button>
                                      <button
                                        type="button"
                                        disabled={verifyingPaymentId === pay.id}
                                        onClick={() => {
                                          const reason = window.prompt('Reason for rejecting payment (optional):', 'UTR not found in bank statement') || '';
                                          handleVerifySubscriptionPayment(pay.id, 'Rejected', reason);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  ) : pay.invoice ? (
                                    <button
                                      type="button"
                                      onClick={() => setViewingSubscriptionInvoice(pay.invoice)}
                                      className="text-[11px] font-mono font-bold text-luxury-gold-700 hover:underline cursor-pointer"
                                      title="View invoice"
                                    >
                                      {pay.invoiceNumber || 'View invoice'}
                                    </button>
                                  ) : (
                                    <span className="text-[10px] font-mono text-luxury-brown-500">
                                      {pay.invoiceNumber || (pay.verifiedBy ? `By ${pay.verifiedBy}` : 'Recorded')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {paymentPages > 1 && (
                          <div className="flex items-center justify-between gap-3 px-3 py-2 border-t border-luxury-brown-100 bg-luxury-beige-50/40 text-[11px] font-mono">
                            <span className="text-luxury-brown-600">
                              {(currentPaymentPage - 1) * PAYMENTS_PER_PAGE + 1}–
                              {Math.min(currentPaymentPage * PAYMENTS_PER_PAGE, filteredPayments.length)} of {filteredPayments.length}
                            </span>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={currentPaymentPage <= 1}
                                onClick={() => setPaymentPage(currentPaymentPage - 1)}
                                className="px-2.5 py-1 rounded-lg border border-luxury-brown-200 bg-white font-bold disabled:opacity-40 cursor-pointer"
                              >
                                Prev
                              </button>
                              <span className="text-luxury-brown-700">
                                Page {currentPaymentPage} / {paymentPages}
                              </span>
                              <button
                                type="button"
                                disabled={currentPaymentPage >= paymentPages}
                                onClick={() => setPaymentPage(currentPaymentPage + 1)}
                                className="px-2.5 py-1 rounded-lg border border-luxury-brown-200 bg-white font-bold disabled:opacity-40 cursor-pointer"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-5 rounded-xl bg-luxury-beige-50/50 border border-luxury-brown-100 text-center text-xs text-luxury-brown-500">
                        No subscription payment records match the selected filter yet.
                      </div>
                    )}
                  </div>

                  {/* Expiring & Expired Memberships Quick Reminder Desk */}
                  <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-luxury-brown-100 pb-3">
                      <div>
                        <h3 className="text-base font-serif font-bold text-luxury-brown-950">
                          Expiring Soon &amp; Expired Memberships ({expiringOrExpiredHotels.length})
                        </h3>
                        <p className="text-xs text-luxury-brown-500">
                          Send renewal reminders via WhatsApp or jump directly to CMS, SEO &amp; WhatsApp settings.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <button type="button" onClick={() => setActiveSubTab('packages')} className="px-3 py-1.5 rounded-lg bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-800 hover:bg-luxury-beige-100 cursor-pointer">Packages</button>
                        <button type="button" onClick={() => setActiveSubTab('pages')} className="px-3 py-1.5 rounded-lg bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-800 hover:bg-luxury-beige-100 cursor-pointer">CMS Pages</button>
                        <button type="button" onClick={() => setActiveSubTab('blogs')} className="px-3 py-1.5 rounded-lg bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-800 hover:bg-luxury-beige-100 cursor-pointer">Blogs</button>
                        <button type="button" onClick={() => { setCmsSubPanel('seo'); setActiveSubTab('website'); }} className="px-3 py-1.5 rounded-lg bg-luxury-brown-950 text-luxury-gold-400 cursor-pointer">SEO Settings</button>
                        <button type="button" onClick={() => { setCmsSubPanel('payments'); setActiveSubTab('website'); }} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer">UPI &amp; WhatsApp Config</button>
                      </div>
                    </div>

                    {expiringOrExpiredHotels.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {expiringOrExpiredHotels.map(({ hotel: h, days }) => {
                          const waHref = buildDirectStayWhatsappUrl({
                            phone: h.whatsappNumber || h.phoneNumber || DEFAULT_WHATSAPP_NUMBER,
                            customMessage: `Namaste ${h.ownerName || h.name}, your DirectStay PMS membership for ${h.name} ${
                              days !== null && days < 0
                                ? `expired on ${h.subscriptionEndDate}`
                                : `is expiring on ${h.subscriptionEndDate} (${days} days left)`
                            }. Your property data is 100% safe. Renew anytime from your dashboard or reply here for UPI renewal assistance.`,
                          });
                          return (
                            <div key={h.id} className="p-3.5 rounded-xl border border-luxury-brown-200 bg-luxury-beige-50/40 flex items-center justify-between gap-3">
                              <div>
                                <p className="font-bold text-luxury-brown-950">{h.name}</p>
                                <p className="text-[11px] font-mono text-luxury-brown-600">
                                  Expires: {h.subscriptionEndDate || 'N/A'} •{' '}
                                  <strong className={days !== null && days < 0 ? 'text-rose-700' : 'text-amber-700'}>
                                    {days === null ? 'Expired' : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`}
                                  </strong>
                                </p>
                              </div>
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0"
                              >
                                💬 Remind on WhatsApp
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        All active hotel memberships have more than 15 days remaining.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
    </>
  );
};
