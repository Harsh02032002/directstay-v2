import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel, getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { EXPENSE_CATEGORIES, MISC_INCOME_CATEGORIES } from '../constants';
import { useFinanceModule } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const FinanceIncomeAndExpensesTabs: React.FC = () => {
  const {
    onDeleteExpense,
    effectiveSubTab,
    setLocalExpenses,
    triggerToast,
    allIncomeTransactions,
    allOperationalExpenses,
    totalPaidExpensesOutflow,
    totalUnpaidExpensesPayable,
    totalExpenseGstItc,
    totalHotelCollections,
    finHybridRows,
    setFinHybridRows,
    finHybridActive,
    setFinHybridActive,
    miscForm,
    setMiscForm,
    handleMiscIncomeSubmit,
    expForm,
    setExpForm,
    handleExpenseSubmit,
    handleSettleUnpaidExpense,
  } = useFinanceModule();
  return (
    <>
      {effectiveSubTab === 'income' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Manual Entry Form */}
          <form
            onSubmit={handleMiscIncomeSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Record Other / Miscellaneous Hotel Income</h3>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Auto RV Voucher</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Front Desk, POS & Laundry auto-populate on the right. Use this form to record Banquet Hall, Conference, Extra Mattress, Walk-in Laundry or Scrap Sale.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Income Category *</label>
              <CustomizableSelect
                value={miscForm.incomeCategory}
                onChange={(e) => setMiscForm({ ...miscForm, incomeCategory: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
              >
                {MISC_INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </CustomizableSelect>
            </div>

            {miscForm.incomeCategory === 'Other Income (Custom)' && (
              <div>
                <label className="block font-bold text-amber-900 mb-1">Custom Category Name *</label>
                <input
                  type="text"
                  required
                  value={miscForm.customCategory}
                  onChange={(e) => setMiscForm({ ...miscForm, customCategory: e.target.value })}
                  placeholder="e.g. Lawn Event Rental / Parking Charges"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50"
                />
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Particulars / Description *</label>
              <input
                type="text"
                required
                value={miscForm.description}
                onChange={(e) => setMiscForm({ ...miscForm, description: e.target.value })}
                placeholder="e.g., Rotary Club Half-Day Seminar"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={miscForm.amount || ''}
                  onChange={(e) => setMiscForm({ ...miscForm, amount: Number(e.target.value) })}
                  placeholder="5000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">GST Rate</label>
                <select
                  value={miscForm.gstRate}
                  onChange={(e) => setMiscForm({ ...miscForm, gstRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value={0}>0% (Exempt)</option>
                  <option value={5}>5% (Standard PMS)</option>
                  <option value={12}>12% (Banquet / Hall)</option>
                  <option value={18}>18% (Commercial)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={finHybridActive.misc ? '__HYBRID__' : miscForm.paymentMode}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(miscForm.amount) || 0);
                      setFinHybridActive((p) => ({ ...p, misc: true }));
                      setFinHybridRows((p) => ({ ...p, misc: rows }));
                      setMiscForm({ ...miscForm, paymentMode: formatHybridLabel(rows) as PaymentMethod });
                    } else {
                      setFinHybridActive((p) => ({ ...p, misc: false }));
                      setMiscForm({ ...miscForm, paymentMode: e.target.value as PaymentMethod });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Transaction Date</label>
                <input
                  type="date"
                  value={miscForm.transactionDate}
                  onChange={(e) => setMiscForm({ ...miscForm, transactionDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            {finHybridActive.misc && (
              <HybridSplitPaymentBox
                rows={finHybridRows.misc || createInitialHybridRows(Number(miscForm.amount) || 0)}
                onChange={(rows) => {
                  setFinHybridRows((p) => ({ ...p, misc: rows }));
                  setMiscForm({ ...miscForm, amount: getHybridTotal(rows), paymentMode: formatHybridLabel(rows) as PaymentMethod });
                }}
                targetAmount={Number(miscForm.amount) || 0}
                compact
              />
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Reference / UTR / Slip No.</label>
              <input
                type="text"
                value={miscForm.referenceNumber}
                onChange={(e) => setMiscForm({ ...miscForm, referenceNumber: e.target.value })}
                placeholder="e.g., UTR-998822"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={miscForm.remarks}
                onChange={(e) => setMiscForm({ ...miscForm, remarks: e.target.value })}
                placeholder="Optional notes"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Save Miscellaneous Income & Generate RV
            </button>
          </form>

          {/* Income Transactions Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Hotel Income Ledger (Total: ₹{totalHotelCollections.toLocaleString('en-IN')})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Every booking advance, room collection, POS bill, laundry payment & misc receipt
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Date & Ref</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Guest / Party</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allIncomeTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No income entries found. Checkouts, advances, POS orders and misc income appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    allIncomeTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{tx.refNo}</div>
                          <div className="text-[10px] text-slate-400">{tx.date}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              tx.sourceModule === 'Front Desk'
                                ? 'bg-blue-100 text-blue-800'
                                : tx.sourceModule === 'POS Restaurant'
                                ? 'bg-amber-100 text-amber-800'
                                : tx.sourceModule === 'Laundry & Guest Services'
                                ? 'bg-indigo-100 text-indigo-800'
                                : tx.sourceModule === 'OTA Settlement'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {tx.sourceModule}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{tx.partyName}</td>
                        <td className="py-3 px-4 text-slate-600">
                          <div>{tx.category}</div>
                          <div className="text-[10px] text-slate-400">{tx.narration}</div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{tx.paymentMode}</td>
                        <td className={`py-3 px-4 text-right font-bold ${tx.isRefund ? 'text-rose-700' : 'text-emerald-700'}`}>
                          {tx.amount >= 0 ? '+' : ''}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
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
          3. EXPENSE REGISTER (OPERATIONAL & EXTRA EXPENSES)
         ===================================================================== */}
      {effectiveSubTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Record Hotel / Extra Expense Form */}
          <form
            onSubmit={handleExpenseSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Record Hotel / Extra Expense</h3>
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">Petty Cash Outflow</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Expense Category *</label>
              <CustomizableSelect
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </CustomizableSelect>
            </div>

            {expForm.category === 'Other / Extra Expense (Custom)' && (
              <div>
                <label className="block font-bold text-amber-900 mb-1">Specify Custom Expense Head *</label>
                <input
                  type="text"
                  required
                  value={expForm.customCategory}
                  onChange={(e) => setExpForm({ ...expForm, customCategory: e.target.value })}
                  placeholder="e.g. Lift Servicing / Sound System / Pest AMC"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department</label>
                <CustomizableSelect
                  value={expForm.department}
                  onChange={(e) => setExpForm({ ...expForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Front Office & Operations">Front Office & Operations</option>
                  <option value="Housekeeping & Laundry">Housekeeping & Laundry</option>
                  <option value="F&B Kitchen & Restaurant">F&B Kitchen & Restaurant</option>
                  <option value="Maintenance & Engineering">Maintenance & Engineering</option>
                  <option value="Staff & HR Welfare">Staff & HR Welfare</option>
                  <option value="Accounts & Admin">Accounts & Admin</option>
                </CustomizableSelect>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Invoice / Bill Date</label>
                <input
                  type="date"
                  value={expForm.invoiceDate}
                  onChange={(e) => setExpForm({ ...expForm, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor / Payee Name</label>
                <input
                  type="text"
                  value={expForm.vendorName}
                  onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })}
                  placeholder="e.g. Torrent Power / Metro Cash"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Invoice / Bill Number</label>
                <input
                  type="text"
                  value={expForm.invoiceNumber}
                  onChange={(e) => setExpForm({ ...expForm, invoiceNumber: e.target.value })}
                  placeholder="INV-5541"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Total Bill Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={expForm.amount || ''}
                  onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
                  placeholder="2500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">GST Rate</label>
                <select
                  value={expForm.gstRate}
                  onChange={(e) => setExpForm({ ...expForm, gstRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value={0}>0% (Exempt)</option>
                  <option value={5}>5% (Standard)</option>
                  <option value={12}>12%</option>
                  <option value={18}>18% (Services/AMC)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Status</label>
                <select
                  value={expForm.paymentStatus}
                  onChange={(e) => setExpForm({ ...expForm, paymentStatus: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="Paid">Paid Immediately</option>
                  <option value="Pending / Payable">Pending / Payable (Unpaid)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Source (Petty Cash)</label>
                <select
                  value={finHybridActive.exp ? '__HYBRID__' : expForm.paymentMethod}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(expForm.amount) || 0);
                      setFinHybridActive((p) => ({ ...p, exp: true }));
                      setFinHybridRows((p) => ({ ...p, exp: rows }));
                      setExpForm({ ...expForm, paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                    } else {
                      setFinHybridActive((p) => ({ ...p, exp: false }));
                      setExpForm({ ...expForm, paymentMethod: e.target.value as PaymentMethod });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="Cash">Petty Cash Drawer (Default)</option>
                  <option value="Bank Transfer">Bank Transfer (Reimbursed to Petty Cash)</option>
                  <option value="UPI">UPI (Petty Cash)</option>
                  <option value="Card">Card</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
              </div>
            </div>
            {finHybridActive.exp && (
              <HybridSplitPaymentBox
                rows={finHybridRows.exp || createInitialHybridRows(Number(expForm.amount) || 0)}
                onChange={(rows) => {
                  setFinHybridRows((p) => ({ ...p, exp: rows }));
                  setExpForm({ ...expForm, amount: getHybridTotal(rows), paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                }}
                targetAmount={Number(expForm.amount) || 0}
                compact
              />
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Remarks / Particulars</label>
              <input
                type="text"
                value={expForm.remarks}
                onChange={(e) => setExpForm({ ...expForm, remarks: e.target.value })}
                placeholder="e.g. AC capacitor replacement in Room 201"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Save Expense & Issue Payment Voucher
            </button>
          </form>

          {/* Expense Register Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Operational & Extra Expense Register (Total: ₹{totalPaidExpensesOutflow.toLocaleString('en-IN')})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Eligible Input Tax Credit (ITC): ₹{totalExpenseGstItc.toLocaleString('en-IN')} • Payables: ₹{totalUnpaidExpensesPayable.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Ref & Date</th>
                    <th className="py-3 px-4">Category & Dept</th>
                    <th className="py-3 px-4">Vendor & Details</th>
                    <th className="py-3 px-4">Status & Mode</th>
                    <th className="py-3 px-4 text-right">GST ITC</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allOperationalExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No expenses logged yet. Use the form on the left to record operational expenses.
                      </td>
                    </tr>
                  ) : (
                    allOperationalExpenses.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{ex.expenseNo}</div>
                          <div className="text-[10px] text-slate-400">{ex.date}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{ex.category}</div>
                          <div className="text-[10px] text-slate-400">{ex.department}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{ex.vendorName}</div>
                          <div className="text-[11px] text-slate-500">{ex.description}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ex.paymentStatus === 'Pending / Payable'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ex.paymentStatus || 'Paid'}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">{ex.paymentMethod}</div>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500">
                          ₹{(ex.gstAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-700">
                          ₹{Number(ex.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1">
                          {ex.paymentStatus === 'Pending / Payable' && (
                            <button
                              onClick={() => handleSettleUnpaidExpense(ex)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Settle / Pay
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setLocalExpenses((prev) => prev.filter((i) => i.id !== ex.id));
                              if (onDeleteExpense) onDeleteExpense(ex.id);
                              triggerToast(`Deleted expense ${ex.expenseNo}`);
                            }}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-rose-50 text-rose-700 text-[10px] font-bold cursor-pointer"
                          >
                            Delete
                          </button>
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
