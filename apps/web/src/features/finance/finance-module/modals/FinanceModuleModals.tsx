import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel, getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import { formatDdmmyyyy } from '@directstay/shared/dates/reportingDates';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { useFinanceModule } from '../context';

export const FinanceModuleModals: React.FC = () => {
  const {
    pendingDuesModalOpen,
    setPendingDuesModalOpen,
    pendingDuesFilter,
    setPendingDuesFilter,
    pendingDuesSearch,
    setPendingDuesSearch,
    allDatesPendingDueItems,
    allDatesPendingBalanceDue,
    allDatesPendingCount,
    activeInHousePendingDue,
    activeInHousePendingCount,
    checkedOutPendingDue,
    checkedOutPendingCount,
    effectiveAccounts,
    finHybridRows,
    setFinHybridRows,
    finHybridActive,
    setFinHybridActive,
    transferModalOpen,
    setTransferModalOpen,
    transferState,
    setTransferState,
    handleExecuteTransfer,
    settleBillModal,
    setSettleBillModal,
    settlePayAmount,
    setSettlePayAmount,
    settlePayMethod,
    setSettlePayMethod,
    settlePayNotes,
    setSettlePayNotes,
    handleExecuteSettleBill,
  } = useFinanceModule();
  return (
    <>
      {settleBillModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900">Settle Vendor Bill #{settleBillModal.invoiceNumber}</h3>
              <button onClick={() => setSettleBillModal(null)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            <div className="space-y-1 bg-slate-50 p-3 rounded-xl">
              <div>Vendor: <strong>{settleBillModal.vendorName}</strong></div>
              <div>Total Bill: ₹{Number(settleBillModal.invoiceAmount || 0).toLocaleString('en-IN')}</div>
              <div>Already Paid: ₹{Number(settleBillModal.paidAmount || 0).toLocaleString('en-IN')}</div>
              <div className="text-rose-700 font-bold">Remaining Payable: ₹{Number(settleBillModal.remainingPayable || 0).toLocaleString('en-IN')}</div>
            </div>
            <form onSubmit={handleExecuteSettleBill} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Disbursement Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  max={settleBillModal.remainingPayable}
                  required
                  value={settlePayAmount || ''}
                  onChange={(e) => setSettlePayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={finHybridActive.settle ? '__HYBRID__' : settlePayMethod}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(settlePayAmount) || 0);
                      setFinHybridActive((p) => ({ ...p, settle: true }));
                      setFinHybridRows((p) => ({ ...p, settle: rows }));
                      setSettlePayMethod(formatHybridLabel(rows) as PaymentMethod);
                    } else {
                      setFinHybridActive((p) => ({ ...p, settle: false }));
                      setSettlePayMethod(e.target.value as PaymentMethod);
                    }
                  }}
                  className="w-full px-3 py-2 border rounded-xl bg-white font-semibold"
                >
                  <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash Drawer</option>
                  <option value="Card">Card</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
                {finHybridActive.settle && (
                  <HybridSplitPaymentBox
                    rows={finHybridRows.settle || createInitialHybridRows(Number(settlePayAmount) || 0)}
                    onChange={(rows) => {
                      setFinHybridRows((p) => ({ ...p, settle: rows }));
                      setSettlePayAmount(getHybridTotal(rows));
                      setSettlePayMethod(formatHybridLabel(rows) as PaymentMethod);
                    }}
                    targetAmount={Number(settlePayAmount) || 0}
                    compact
                  />
                )}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Notes / UTR</label>
                <input
                  type="text"
                  value={settlePayNotes}
                  onChange={(e) => setSettlePayNotes(e.target.value)}
                  placeholder="e.g. UTR-991182"
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettleBillModal(null)}
                  className="px-4 py-2 border rounded-xl text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Disburse Payment & Issue PV
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Internal Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900">Transfer Funds Between Hotel Accounts</h3>
              <button onClick={() => setTransferModalOpen(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            <form onSubmit={handleExecuteTransfer} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">From Account (Source) *</label>
                <select
                  value={transferState.fromAccId}
                  onChange={(e) => setTransferState({ ...transferState, fromAccId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl bg-white font-semibold"
                >
                  {effectiveAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} (Bal: ₹{Number(a.currentBalance || 0).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">To Account (Destination) *</label>
                <select
                  value={transferState.toAccId}
                  onChange={(e) => setTransferState({ ...transferState, toAccId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl bg-white font-semibold"
                >
                  {effectiveAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} (Bal: ₹{Number(a.currentBalance || 0).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Transfer Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={transferState.amount || ''}
                  onChange={(e) => setTransferState({ ...transferState, amount: Number(e.target.value) })}
                  placeholder="10000"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Reference / Cheque No.</label>
                <input
                  type="text"
                  value={transferState.referenceNo}
                  onChange={(e) => setTransferState({ ...transferState, referenceNo: e.target.value })}
                  placeholder="e.g. CASH-DEP-101"
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-4 py-2 border rounded-xl text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-xl font-bold cursor-pointer"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pending Balance Due Breakdown Modal */}
      {pendingDuesModalOpen && (() => {
        const q = pendingDuesSearch.trim().toLowerCase();
        const modalItems = allDatesPendingDueItems.filter((item: any) => {
          const isIn = item.stayStatus === 'In-House';
          if (pendingDuesFilter === 'in_house' && !isIn) return false;
          if (pendingDuesFilter === 'checked_out' && isIn) return false;
          if (!q) return true;
          const roomStr = Array.isArray(item.roomNumbers) ? item.roomNumbers.join(', ') : '';
          return (
            String(item.customerName || '').toLowerCase().includes(q) ||
            String(item.bookingNo || '').toLowerCase().includes(q) ||
            roomStr.toLowerCase().includes(q)
          );
        });
        const filteredTotalDue = r2(modalItems.reduce((s: number, it: any) => s + (Number(it.dueAmount) || 0), 0));
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
            <div className="bg-white rounded-2xl border border-amber-200 shadow-2xl w-full max-w-4xl max-h-[86vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-amber-50/70">
                <div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-slate-900">
                    Open Pending Balance Due ({allDatesPendingCount} Bills · ₹{allDatesPendingBalanceDue.toLocaleString('en-IN')})
                  </h3>
                  <p className="text-xs text-slate-600">
                    In-House: ₹{activeInHousePendingDue.toLocaleString('en-IN')} ({activeInHousePendingCount}) • Checked-Out: ₹{checkedOutPendingDue.toLocaleString('en-IN')} ({checkedOutPendingCount})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDuesModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Close ✕
                </button>
              </div>
              <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-white">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingDuesFilter('all')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                      pendingDuesFilter === 'all'
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    All ({allDatesPendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDuesFilter('in_house')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                      pendingDuesFilter === 'in_house'
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    In-House ({activeInHousePendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDuesFilter('checked_out')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                      pendingDuesFilter === 'checked_out'
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Checked-Out ({checkedOutPendingCount})
                  </button>
                </div>
                <input
                  type="text"
                  value={pendingDuesSearch}
                  onChange={(e) => setPendingDuesSearch(e.target.value)}
                  placeholder="Search guest, booking no, room..."
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl w-full sm:w-64"
                />
              </div>
              <div className="overflow-y-auto flex-1">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Guest &amp; Booking</th>
                      <th className="px-3 py-2.5">Room</th>
                      <th className="px-3 py-2.5">Stay Dates</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Bill Total</th>
                      <th className="px-3 py-2.5 text-right">Paid</th>
                      <th className="px-4 py-2.5 text-right">Pending Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modalItems.map((it: any) => (
                      <tr key={it.id} className="hover:bg-amber-50/40">
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-slate-900">{it.customerName}</div>
                          <div className="text-[10px] font-mono text-slate-500">{it.bookingNo}</div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700">
                          {Array.isArray(it.roomNumbers) && it.roomNumbers.length > 0 ? it.roomNumbers.join(', ') : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {it.checkInDate ? formatDdmmyyyy(it.checkInDate) : '—'}
                          {it.checkOutDate ? ` → ${formatDdmmyyyy(it.checkOutDate)}` : ''}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              it.stayStatus === 'In-House'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {it.stayStatus || 'Checked Out'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          ₹{Number(it.billTotal ?? it.dueAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                          ₹{Number(it.paidAmount ?? 0).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-extrabold text-amber-800">
                          ₹{Number(it.dueAmount || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                    {modalItems.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No matching pending bills found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="bg-amber-50/80 border-t border-amber-200 font-bold text-slate-900 sticky bottom-0">
                    <tr>
                      <td colSpan={6} className="px-4 py-2.5 text-right">
                        Showing {modalItems.length} bill(s) Total Pending Due:
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-extrabold text-amber-900">
                        ₹{filteredTotalDue.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
