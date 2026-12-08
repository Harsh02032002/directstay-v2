import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel, getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { useFinanceModule } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const FinanceVouchersAndVendorsTabs: React.FC = () => {
  const {
    effectiveSubTab,
    filteredVendorBills,
    paymentVouchers,
    receiptVouchers,
    totalOutstandingVendorPayables,
    finHybridRows,
    setFinHybridRows,
    finHybridActive,
    setFinHybridActive,
    vchForm,
    setVchForm,
    handleManualVoucherSubmit,
    vendorBillForm,
    setVendorBillForm,
    setSettleBillModal,
    setSettlePayAmount,
    handleVendorBillSubmit,
  } = useFinanceModule();
  return (
    <>
      {(effectiveSubTab === 'vouchers_payment' || effectiveSubTab === 'vouchers_receipt') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Manual Voucher Generation Form */}
          <form
            onSubmit={(e) =>
              handleManualVoucherSubmit(
                e,
                effectiveSubTab === 'vouchers_payment' ? 'Payment Voucher' : 'Receipt Voucher'
              )
            }
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                + Issue {effectiveSubTab === 'vouchers_payment' ? 'Manual Payment Voucher (PV)' : 'Manual Receipt Voucher (RV)'}
              </h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Vouchers are auto-generated from verified transactions. Use this to issue manual authorized voucher slips.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {effectiveSubTab === 'vouchers_payment' ? 'Paid To (Payee Name) *' : 'Received From (Payer Name) *'}
              </label>
              <input
                type="text"
                required
                value={vchForm.partyName}
                onChange={(e) => setVchForm({ ...vchForm, partyName: e.target.value })}
                placeholder="Enter party / guest name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Category / Purpose *</label>
              <input
                type="text"
                required
                value={vchForm.category}
                onChange={(e) => setVchForm({ ...vchForm, category: e.target.value })}
                placeholder="e.g. Vendor Settlement / Advance Deposit"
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
                  value={vchForm.amount || ''}
                  onChange={(e) => setVchForm({ ...vchForm, amount: Number(e.target.value) })}
                  placeholder="2500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={finHybridActive.vch ? '__HYBRID__' : vchForm.paymentMethod}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(vchForm.amount) || 0);
                      setFinHybridActive((p) => ({ ...p, vch: true }));
                      setFinHybridRows((p) => ({ ...p, vch: rows }));
                      setVchForm({ ...vchForm, paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                    } else {
                      setFinHybridActive((p) => ({ ...p, vch: false }));
                      setVchForm({ ...vchForm, paymentMethod: e.target.value as PaymentMethod });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
              </div>
            </div>
            {finHybridActive.vch && (
              <HybridSplitPaymentBox
                rows={finHybridRows.vch || createInitialHybridRows(Number(vchForm.amount) || 0)}
                onChange={(rows) => {
                  setFinHybridRows((p) => ({ ...p, vch: rows }));
                  setVchForm({ ...vchForm, amount: getHybridTotal(rows), paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                }}
                targetAmount={Number(vchForm.amount) || 0}
                compact
              />
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Reference / Bill / UTR No.</label>
              <input
                type="text"
                value={vchForm.referenceNo}
                onChange={(e) => setVchForm({ ...vchForm, referenceNo: e.target.value })}
                placeholder="Slip # or UTR"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Narration / Particulars</label>
              <input
                type="text"
                value={vchForm.narration}
                onChange={(e) => setVchForm({ ...vchForm, narration: e.target.value })}
                placeholder="Being payment/receipt towards..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Issue {effectiveSubTab === 'vouchers_payment' ? 'Payment' : 'Receipt'} Voucher
            </button>
          </form>

          {/* Vouchers Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {effectiveSubTab === 'vouchers_payment'
                  ? `Payment Vouchers Register (${paymentVouchers.length})`
                  : `Receipt Vouchers Register (${receiptVouchers.length})`}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Voucher No & Date</th>
                    <th className="py-3 px-4">Party Name</th>
                    <th className="py-3 px-4">Category & Narration</th>
                    <th className="py-3 px-4">Mode & Ref</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(effectiveSubTab === 'vouchers_payment' ? paymentVouchers : receiptVouchers).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No vouchers issued yet. Vouchers generate automatically upon payments and receipts.
                      </td>
                    </tr>
                  ) : (
                    (effectiveSubTab === 'vouchers_payment' ? paymentVouchers : receiptVouchers).map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{v.voucherNo}</div>
                          <div className="text-[10px] text-slate-400">{v.date}</div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{v.partyName}</td>
                        <td className="py-3 px-4 text-slate-600">
                          <div>{v.category}</div>
                          <div className="text-[10px] text-slate-400">{v.narration}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-700">{v.paymentMethod}</div>
                          <div className="text-[10px] text-slate-400">{v.referenceNo}</div>
                        </td>
                        <td className={`py-3 px-4 text-right font-bold ${v.type === 'Receipt Voucher' ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {v.type === 'Receipt Voucher' ? '+' : '-'}₹{Number(v.amount || 0).toLocaleString('en-IN')}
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
          8. VENDOR PAYMENTS & BILLS (CONNECTED WITH INVENTORY & PURCHASES)
         ===================================================================== */}
      {effectiveSubTab === 'vendors' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Record Vendor Bill Form */}
          <form
            onSubmit={handleVendorBillSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Record Vendor Bill</h3>
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">Payables</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Connected with Store Inventory & Expense Register. Supports Full, Partial or Pending Payments.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Vendor / Supplier Name *</label>
              <input
                type="text"
                required
                value={vendorBillForm.vendorName}
                onChange={(e) => setVendorBillForm({ ...vendorBillForm, vendorName: e.target.value })}
                placeholder="e.g. Metro Food Wholesale / Royal Linen"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor Category</label>
                <CustomizableSelect
                  value={vendorBillForm.vendorCategory}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, vendorCategory: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Laundry & Linen Supply">Laundry & Linen Supply</option>
                  <option value="Kitchen & F&B Raw Material">Kitchen & F&B Raw Material</option>
                  <option value="Housekeeping Supplies">Housekeeping Supplies</option>
                  <option value="Electrical, AC & Plumbing AMC">Electrical, AC & Plumbing AMC</option>
                  <option value="Generator Diesel & Gas">Generator Diesel & Gas</option>
                  <option value="General Supplier">General Supplier</option>
                </CustomizableSelect>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Invoice / Bill No. *</label>
                <input
                  type="text"
                  required
                  value={vendorBillForm.invoiceNumber}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, invoiceNumber: e.target.value })}
                  placeholder="INV-9921"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bill Date</label>
                <input
                  type="date"
                  value={vendorBillForm.invoiceDate}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={vendorBillForm.dueDate}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, dueDate: e.target.value })}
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
                  value={vendorBillForm.invoiceAmount || ''}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, invoiceAmount: Number(e.target.value) })}
                  placeholder="10000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">GST Rate</label>
                <select
                  value={vendorBillForm.gstRate}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, gstRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Initial Paid Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={vendorBillForm.initialPaidAmount || ''}
                  onChange={(e) => setVendorBillForm({ ...vendorBillForm, initialPaidAmount: Number(e.target.value) })}
                  placeholder="0 (Unpaid)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={finHybridActive.vendor ? '__HYBRID__' : vendorBillForm.paymentMethod}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      const rows = createInitialHybridRows(Number(vendorBillForm.invoiceAmount) || 0);
                      setFinHybridActive((p) => ({ ...p, vendor: true }));
                      setFinHybridRows((p) => ({ ...p, vendor: rows }));
                      setVendorBillForm({ ...vendorBillForm, paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                    } else {
                      setFinHybridActive((p) => ({ ...p, vendor: false }));
                      setVendorBillForm({ ...vendorBillForm, paymentMethod: e.target.value as PaymentMethod });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
              </div>
            </div>
            {finHybridActive.vendor && (
              <HybridSplitPaymentBox
                rows={finHybridRows.vendor || createInitialHybridRows(Number(vendorBillForm.invoiceAmount) || 0)}
                onChange={(rows) => {
                  setFinHybridRows((p) => ({ ...p, vendor: rows }));
                  setVendorBillForm({ ...vendorBillForm, paymentMethod: formatHybridLabel(rows) as PaymentMethod });
                }}
                targetAmount={Number(vendorBillForm.invoiceAmount) || 0}
                compact
              />
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Record Vendor Bill & Update Payables
            </button>
          </form>

          {/* Vendor Bills & Payables Ledger */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Vendor Bills & Payables Ledger ({filteredVendorBills.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Outstanding Payables: ₹{totalOutstandingVendorPayables.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Invoice & Date</th>
                    <th className="py-3 px-4">Vendor & Category</th>
                    <th className="py-3 px-4 text-right">Bill Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Remaining Payable</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendorBills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No vendor bills logged yet for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredVendorBills.map((bill) => (
                      <tr key={bill.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{bill.invoiceNumber}</div>
                          <div className="text-[10px] text-slate-400">{bill.invoiceDate}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{bill.vendorName}</div>
                          <div className="text-[10px] text-slate-400">{bill.vendorCategory}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold">
                          ₹{Number(bill.invoiceAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                          ₹{Number(bill.paidAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-700">
                          ₹{Number(bill.remainingPayable || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              bill.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : bill.status === 'Partially Paid'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {bill.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {bill.remainingPayable > 0 ? (
                            <button
                              onClick={() => {
                                setSettleBillModal(bill);
                                setSettlePayAmount(bill.remainingPayable);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Settle / Pay
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[11px] font-bold">Settled</span>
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
