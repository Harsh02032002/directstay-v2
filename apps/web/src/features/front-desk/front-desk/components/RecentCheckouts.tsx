import React, { useEffect, useState } from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { Search, Trash2, Edit, Undo2 } from 'lucide-react';
import type { ScreenModel } from '../types';
import { ListPager } from '../../../../shared/ui/ListPager';

export default function RecentCheckouts({ model }: { model: ScreenModel }) {
  const {
    rawCheckinsProp, checkedOutHistoryFilter, checkedOutSearch, setCheckedOutSearch,
    setCheckedOutHistoryFilter, getUndoTimeLeftMs, isSameGuestPerson, invoices, setEditingCheckedOutGuest,
    handleUndoCheckOut, formatUndoTimeLeft, onCascadeDeleteGuest, setDeleteGuestTarget,
  } = model;
  const CHECKOUTS_PER_PAGE = 10;
  const [checkoutPage, setCheckoutPage] = useState(1);
  useEffect(() => setCheckoutPage(1), [checkedOutHistoryFilter, checkedOutSearch]);

  return (
    <>
          {(() => {
            const nowD = new Date();
            const todayLocalYmd = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
            const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
            const toOutLocalYmd = (iso?: string) => {
              const s = String(iso || '').trim();
              if (!s) return '';
              if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
              const dt = new Date(s);
              if (!Number.isNaN(dt.getTime())) {
                return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
              }
              return s.slice(0, 10);
            };

            const allCheckedOut = rawCheckinsProp
              .filter((c) => Boolean(c.checkedOutDateTime))
              .sort((a, b) => String(b.checkedOutDateTime).localeCompare(String(a.checkedOutDateTime)));

            const filteredCheckouts = allCheckedOut.filter((c) => {
              if (checkedOutHistoryFilter === 'today') {
                if (toOutLocalYmd(c.checkedOutDateTime) !== todayLocalYmd && c.checkOutDate !== todayLocalYmd) {
                  return false;
                }
              } else if (checkedOutHistoryFilter === '7days') {
                const ts = new Date(c.checkedOutDateTime as string).getTime();
                if (!Number.isNaN(ts) && ts < sevenDaysAgoMs) return false;
              }
              if (checkedOutSearch.trim()) {
                const q = checkedOutSearch.trim().toLowerCase();
                const match =
                  String(c.guestName || '').toLowerCase().includes(q) ||
                  String(c.mobile || '').toLowerCase().includes(q) ||
                  String(c.roomNumber || '').toLowerCase().includes(q) ||
                  String(c.id || '').toLowerCase().includes(q);
                if (!match) return false;
              }
              return true;
            });
            const checkoutPages = Math.max(1, Math.ceil(filteredCheckouts.length / CHECKOUTS_PER_PAGE));
            const checkoutPageNow = Math.min(checkoutPage, checkoutPages);

            return (
              <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-amber-100 pb-3">
                  <div>
                    <h3 className="text-base font-serif font-bold text-[#263449] flex items-center gap-2">
                      <Edit className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" /> Checked-Out Guests &amp; Settlement History ({filteredCheckouts.length})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Edit any Checked-Out guest&apos;s payment modes / hybrid split, extra charges, or discount (auto-synced to Reports &amp; Invoices), or Undo within 24 hours.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={checkedOutSearch}
                        onChange={(e) => setCheckedOutSearch(e.target.value)}
                        placeholder="Search guest, room, mobile..."
                        className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                      />
                    </div>
                    <div className="inline-flex rounded-lg border border-amber-200 bg-amber-50/50 p-0.5 text-[11px] font-mono font-bold">
                      {(
                        [
                          { id: 'today', label: 'Today' },
                          { id: '7days', label: 'Last 7 Days' },
                          { id: 'all', label: `All (${allCheckedOut.length})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCheckedOutHistoryFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-md cursor-pointer transition-all ${
                            checkedOutHistoryFilter === tab.id
                              ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F6DE98]'
                              : 'text-amber-900 hover:bg-amber-100/70'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {filteredCheckouts.length === 0 ? (
                  <p className="text-xs italic text-slate-400 py-2">
                    No checked-out guest records match the selected filter.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[900px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FBF4E0] text-[#263449] font-mono font-bold uppercase">
                          <th className="p-3 whitespace-nowrap">Room</th>
                          <th className="p-3 whitespace-nowrap">Guest</th>
                          <th className="p-3 whitespace-nowrap">Contact</th>
                          <th className="p-3 whitespace-nowrap">Checked-Out At</th>
                          <th className="p-3 whitespace-nowrap">Final Bill</th>
                          <th className="p-3 whitespace-nowrap">Balance</th>
                          <th className="p-3 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredCheckouts.slice((checkoutPageNow - 1) * CHECKOUTS_PER_PAGE, checkoutPageNow * CHECKOUTS_PER_PAGE).map((g) => {
                          const canUndo =
                            getUndoTimeLeftMs(g) > 0 &&
                            !rawCheckinsProp.some(
                              (ac) =>
                                ac.id !== g.id &&
                                !ac.checkedOutDateTime &&
                                ac.roomNumber === g.roomNumber &&
                                isSameGuestPerson(ac, g)
                            );
                          const activeStayInvForHistory = invoices.find(
                            (inv) =>
                              inv &&
                              !inv.isSeparateInvoice &&
                              !inv.isSuperseded &&
                              !(inv as any).isCreditNote &&
                              inv.invoiceType !== 'Credit Note' &&
                              inv.invoiceStatus !== 'Superseded' &&
                              inv.invoiceStatus !== 'Cancelled' &&
                              (inv.bookingId === g.id || inv.checkInId === g.id)
                          );
                          const displayFinalBill = activeStayInvForHistory
                            ? r2(Number(activeStayInvForHistory.finalAmount ?? activeStayInvForHistory.totalAmount ?? g.totalAmount ?? 0))
                            : r2(Number(g.totalAmount || 0));
                          const pendingDue = activeStayInvForHistory
                            ? Math.max(0, r2(Number(activeStayInvForHistory.pendingAmount ?? activeStayInvForHistory.outstandingAmount ?? g.pendingAmount ?? 0)))
                            : Math.max(0, r2(Number(g.pendingAmount || 0)));
                          return (
                            <tr key={g.id} className="hover:bg-[#FDF8ED] transition-colors">
                              <td className="p-3 whitespace-nowrap font-mono font-bold text-[#263449]">
                                Room {g.roomNumber}
                              </td>
                              <td className="p-3 whitespace-nowrap">
                                <div className="font-serif font-bold text-sm text-[#263449] leading-tight">{g.guestName}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">
                                    Checked-Out
                                  </span>
                                  {activeStayInvForHistory?.invoiceNumber && (
                                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/40 text-[color:var(--ds-accent-dark,#8B691E)] font-mono font-bold text-[9.5px]">
                                      {activeStayInvForHistory.invoiceNumber}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 whitespace-nowrap font-mono font-semibold text-[#263449]">{g.mobile}</td>
                              <td className="p-3 whitespace-nowrap font-mono text-slate-700">
                                {new Date(g.checkedOutDateTime as string).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                                {g.checkedOutBy ? (
                                  <span className="block text-[10px] text-slate-400">by {g.checkedOutBy}</span>
                                ) : null}
                              </td>
                              <td className="p-3 whitespace-nowrap font-mono font-bold text-[#15805D]">
                                ₹{displayFinalBill.toLocaleString('en-IN')}
                              </td>
                              <td className="p-3 whitespace-nowrap font-mono font-bold">
                                {pendingDue > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px]">
                                    ₹{pendingDue.toLocaleString('en-IN')} Due
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px]">
                                    PAID
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingCheckedOutGuest(g)}
                                    title="Edit Check-Out Settlement, Hybrid Split Payments, Extra Charges, or Discount"
                                    className="px-3 py-1.5 bg-[#F6DE98] hover:bg-[#E8CE84] text-[color:var(--ds-primary,#17120F)] border border-[color:var(--ds-accent,#C49A3A)] font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-[color:var(--ds-accent-dark,#8B691E)]" /> Edit Check-Out
                                  </button>
                                  {canUndo && (
                                    <button
                                      type="button"
                                      onClick={() => handleUndoCheckOut(g)}
                                      title={`Undo Check-Out (${formatUndoTimeLeft(getUndoTimeLeftMs(g))} left)`}
                                      className="px-3 py-1.5 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/50 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                                    >
                                      <Undo2 className="w-3.5 h-3.5" /> Undo
                                    </button>
                                  )}
                                  {onCascadeDeleteGuest && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteGuestTarget({
                                          bookingId: g.bookingId || undefined,
                                          checkinId: g.id,
                                          bookingRef: g.bookingId || g.id,
                                          guestName: g.guestName,
                                          mobile: g.mobile,
                                          roomNumbers: [g.roomNumber].filter(Boolean),
                                          contextLabel: 'Checked-Out Guest',
                                        })
                                      }
                                      title="Permanently Delete Guest & All Linked Data"
                                      className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold rounded-lg transition-colors inline-flex items-center gap-1 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Delete
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <ListPager
                      page={checkoutPageNow}
                      pages={checkoutPages}
                      total={filteredCheckouts.length}
                      pageSize={CHECKOUTS_PER_PAGE}
                      setPage={setCheckoutPage}
                      label="check-outs"
                    />
                  </div>
                )}
              </div>
            );
          })()}
    </>
  );
}
