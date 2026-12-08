import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel, getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { useFinanceModule } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const FinanceOwnerAndStaffTabs: React.FC = () => {
  const {
    effectiveSubTab,
    filteredOwnerLedger,
    filteredReimbursements,
    totalCapitalInjections,
    totalOwnerDrawingsOutflow,
    totalPaidReimbursements,
    totalPendingReimbursements,
    finHybridRows,
    setFinHybridRows,
    finHybridActive,
    setFinHybridActive,
    ownForm,
    setOwnForm,
    handleOwnerSubmit,
    rmForm,
    setRmForm,
    handleStaffClaimSubmit,
    handleApproveStaffClaim,
    handlePayStaffClaim,
  } = useFinanceModule();
  return (
    <>
      {effectiveSubTab === 'owner_payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Owner Transaction Form */}
          <form
            onSubmit={handleOwnerSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Owner Drawing / Capital Entry</h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Owner Capital increases hotel equity without creating taxable revenue. Drawings decrease equity without inflating operational expenses.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Owner / Director Name *</label>
              <input
                type="text"
                required
                value={ownForm.directorName}
                onChange={(e) => setOwnForm({ ...ownForm, directorName: e.target.value })}
                placeholder="e.g. Harsh Singhania / Managing Partner"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Transaction Type</label>
              <select
                value={ownForm.type}
                onChange={(e) => setOwnForm({ ...ownForm, type: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="Owner Withdrawal / Drawing">Owner Withdrawal / Drawing (Outflow from Bank)</option>
                <option value="Capital Injection">Capital Injection into Hotel (Inflow into Bank)</option>
                <option value="Director Remuneration">Director Remuneration (Administrative Payout)</option>
                <option value="Profit Distribution">Profit Distribution (Outflow)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={ownForm.amount || ''}
                  onChange={(e) => setOwnForm({ ...ownForm, amount: Number(e.target.value) })}
                  placeholder="25000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={finHybridActive.own ? '__HYBRID__' : ownForm.paymentMethod}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(ownForm.amount) || 0, ['Bank Transfer', 'Cash', 'UPI']);
                      setFinHybridActive((p) => ({ ...p, own: true }));
                      setFinHybridRows((p) => ({ ...p, own: rows }));
                      setOwnForm({ ...ownForm, paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                    } else {
                      setFinHybridActive((p) => ({ ...p, own: false }));
                      setOwnForm({ ...ownForm, paymentMethod: e.target.value as PaymentMethod });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
              </div>
            </div>
            {finHybridActive.own && (
              <HybridSplitPaymentBox
                rows={finHybridRows.own || createInitialHybridRows(Number(ownForm.amount) || 0, ['Bank Transfer', 'Cash', 'UPI'])}
                onChange={(rows) => {
                  setFinHybridRows((p) => ({ ...p, own: rows }));
                  setOwnForm({ ...ownForm, amount: getHybridTotal(rows), paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                }}
                modes={['Bank Transfer', 'Cash', 'UPI']}
                targetAmount={Number(ownForm.amount) || 0}
                compact
              />
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Reference / UTR No.</label>
              <input
                type="text"
                value={ownForm.referenceNo}
                onChange={(e) => setOwnForm({ ...ownForm, referenceNo: e.target.value })}
                placeholder="e.g. UTR-88119"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Notes / Purpose</label>
              <input
                type="text"
                value={ownForm.notes}
                onChange={(e) => setOwnForm({ ...ownForm, notes: e.target.value })}
                placeholder="e.g. Monthly owner drawing transferred to personal account"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Save Owner Equity / Drawing Entry
            </button>
          </form>

          {/* Owner Ledger Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Owner Drawings & Capital Ledger ({filteredOwnerLedger.length})
              </h3>
              <div className="text-xs font-bold">
                <span className="text-emerald-700 mr-3">Capital In: +₹{totalCapitalInjections.toLocaleString('en-IN')}</span>
                <span className="text-rose-700">Drawings Out: -₹{totalOwnerDrawingsOutflow.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Owner / Director</th>
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4">Mode & Notes</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOwnerLedger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No owner capital or drawing entries logged yet for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredOwnerLedger.map((ol) => (
                      <tr key={ol.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-slate-500">{ol.date}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{ol.directorName}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ol.type === 'Capital Injection' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ol.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {ol.paymentMethod} — {ol.notes}
                        </td>
                        <td className={`py-3 px-4 text-right font-bold ${ol.type === 'Capital Injection' ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {ol.type === 'Capital Injection' ? '+' : '-'}₹{Number(ol.amount || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          10. STAFF REIMBURSEMENTS (CONNECTS WITH STAFF WORKSPACE)
         ===================================================================== */}
      {effectiveSubTab === 'reimbursements' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Submit Claim Form */}
          <form
            onSubmit={handleStaffClaimSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Submit Staff Expense Claim</h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Staff members submit claims here. Only after approval and actual payment are funds deducted from cash/bank and added to P&L expenses.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Staff Member Name *</label>
              <input
                type="text"
                required
                value={rmForm.staffName}
                onChange={(e) => setRmForm({ ...rmForm, staffName: e.target.value })}
                placeholder="e.g. Ramesh Kumar"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Department</label>
              <CustomizableSelect
                value={rmForm.department}
                onChange={(e) => setRmForm({ ...rmForm, department: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Housekeeping">Housekeeping</option>
                <option value="Front Office">Front Office</option>
                <option value="F&B Kitchen">F&B Kitchen</option>
                <option value="Maintenance">Maintenance</option>
              </CustomizableSelect>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Expense Description / Particulars *</label>
              <input
                type="text"
                required
                value={rmForm.title}
                onChange={(e) => setRmForm({ ...rmForm, title: e.target.value })}
                placeholder="e.g. Purchased urgent plumbing valve for Room 204"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Claim Amount (₹) *</label>
              <input
                type="number"
                min={1}
                required
                value={rmForm.amount || ''}
                onChange={(e) => setRmForm({ ...rmForm, amount: Number(e.target.value) })}
                placeholder="350"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Submit Staff Claim (Pending Review)
            </button>
          </form>

          {/* Staff Reimbursements Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Staff Reimbursement Registry ({filteredReimbursements.length})
              </h3>
              <div className="text-xs font-bold text-slate-600">
                Paid: ₹{totalPaidReimbursements.toLocaleString('en-IN')} • Pending: ₹{totalPendingReimbursements.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Particulars</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReimbursements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No staff reimbursement claims submitted yet for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredReimbursements.map((rm) => (
                      <tr key={rm.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-slate-500">{rm.date}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {rm.staffName}
                          <div className="text-[10px] text-slate-400 font-normal">{rm.department}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{rm.title}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          ₹{Number(rm.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              rm.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : rm.status === 'Approved'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {rm.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {rm.status === 'Pending' && (
                            <button
                              onClick={() => handleApproveStaffClaim(rm)}
                              className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {rm.status !== 'Paid' && (
                            <button
                              onClick={() => handlePayStaffClaim(rm)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Pay Cash
                            </button>
                          )}
                          {rm.status === 'Paid' && (
                            <span className="text-emerald-700 text-[11px] font-bold">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
