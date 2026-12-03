import React from 'react';
import { TrendingUp, TrendingDown, Clock, Plus, FileSpreadsheet } from 'lucide-react';
import { useFinanceView } from '../context';

export const FinanceOwnerClosingPlTabs: React.FC = () => {
  const {
    activeSubTab,
    computedRangeStart,
    computedRangeEnd,
    setShowDirectorModal,
    setShowReimbModal,
    setShowClosingModal,
    filteredInvoices,
    filteredPosOrders,
    filteredExpensesList,
    filteredOwnerPayments,
    filteredReimbursements,
    filteredDailyClosings,
    totalInvoiceIncome,
    totalPosIncome,
    totalReceiptVouchers,
    totalGrossIncome,
    totalExpenseLedger,
    totalPaymentVouchers,
    totalReimbursementsPaid,
    totalGrossExpenses,
    netProfitLoss,
    handleApproveReimbursement,
  } = useFinanceView();
  return (
    <>
      {activeSubTab === 'owner_payments' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Owner & Director Transactions</h2>
              <p className="text-xs text-luxury-brown-300">Capital Injections, Director Salaries, Drawings & Equity Transfers</p>
            </div>
            <button 
              onClick={() => setShowDirectorModal(true)}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Record Director Transaction
            </button>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Director Name</th>
                    <th className="p-3">Transaction Type</th>
                    <th className="p-3">Payment Method</th>
                    <th className="p-3">Bank Account</th>
                    <th className="p-3">Ref UTR</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredOwnerPayments.map(op => (
                    <tr key={op.id} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3">{op.date}</td>
                      <td className="p-3 font-bold text-white">{op.directorName}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${op.type === 'Capital Injection' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                          {op.type}
                        </span>
                      </td>
                      <td className="p-3 text-luxury-brown-300">{op.paymentMethod}</td>
                      <td className="p-3 text-luxury-brown-300">{op.bankAccountName}</td>
                      <td className="p-3 font-mono text-luxury-brown-400">{op.referenceNo || '-'}</td>
                      <td className={`p-3 text-right font-mono font-bold ${op.type === 'Capital Injection' ? 'text-emerald-400' : 'text-amber-400'}`}>
                        ₹{Number(op.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {filteredOwnerPayments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400">
                        No owner/director transactions logged for the selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 10: REIMBURSEMENTS */}
      {activeSubTab === 'reimbursements' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Staff Expense Reimbursements</h2>
              <p className="text-xs text-luxury-brown-300">Review & Approve Out-of-pocket Staff Expense Claims</p>
            </div>
            <button 
              onClick={() => setShowReimbModal(true)}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Submit Claim
            </button>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Claim Date</th>
                    <th className="p-3">Staff Name</th>
                    <th className="p-3">Expense Title</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredReimbursements.map(rb => (
                    <tr key={rb.id} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3">{rb.date}</td>
                      <td className="p-3 font-bold text-white">{rb.staffName} <span className="text-[10px] text-luxury-brown-400 font-normal">({rb.staffRole})</span></td>
                      <td className="p-3 text-white">{rb.expenseTitle}</td>
                      <td className="p-3 text-luxury-brown-300">{rb.category}</td>
                      <td className="p-3 text-right font-mono font-bold text-white">₹{Number(rb.amount || 0).toLocaleString()}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${rb.status === 'Paid' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                          {rb.status}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {rb.status === 'Pending' && (
                          <button 
                            onClick={() => handleApproveReimbursement(rb.id)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded transition-colors"
                          >
                            Approve & Pay
                          </button>
                        )}
                        {rb.status === 'Paid' && <span className="text-[10px] text-emerald-400">Paid on {rb.paidDate}</span>}
                      </td>
                    </tr>
                  ))}
                  {filteredReimbursements.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400">
                        No staff reimbursements filed for the selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 11: DAILY CLOSING */}
      {activeSubTab === 'daily_closing' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Daily EOD Closing & Audit Signoff</h2>
              <p className="text-xs text-luxury-brown-300">Reconcile Cash Drawers, Digital UPI Payments & Shift Handovers</p>
            </div>
            <button 
              onClick={() => setShowClosingModal(true)}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <Clock className="w-4 h-4" /> Submit EOD Closing
            </button>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider mb-4">Daily Closing History Records</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Closed By</th>
                    <th className="p-3 text-right">System Expected Cash</th>
                    <th className="p-3 text-right">Physical Counted Cash</th>
                    <th className="p-3 text-right">Discrepancy</th>
                    <th className="p-3 text-right">UPI Total</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredDailyClosings.map(dc => (
                    <tr key={dc.id} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3 font-mono font-bold text-white">{dc.date}</td>
                      <td className="p-3">{dc.closedBy}</td>
                      <td className="p-3 text-right font-mono">₹{Number(dc.closingCashSystem || 0).toLocaleString()}</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-400">₹{Number(dc.closingCashActual || 0).toLocaleString()}</td>
                      <td className={`p-3 text-right font-mono font-bold ${dc.discrepancy === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ₹{Number(dc.discrepancy || 0).toLocaleString()}
                      </td>
                      <td className="p-3 text-right font-mono">₹{Number(dc.upiCollected || 0).toLocaleString()}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${dc.status === 'Balanced' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                          {dc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredDailyClosings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400">
                        No shift closings logged for the selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 11: P&L & 5% GST SUMMARY */}
      {activeSubTab === 'pl_reports' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Profit & Loss Statement & 5% GST Reconciliation</h2>
              <p className="text-xs text-luxury-brown-300">Audited P&L financials and GST compliance for {computedRangeStart} to {computedRangeEnd}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                netProfitLoss >= 0
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
              }`}>
                Net: {netProfitLoss >= 0 ? '+' : ''}₹{netProfitLoss.toLocaleString()}
              </span>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
              <span className="text-[11px] font-mono text-luxury-brown-400 uppercase block font-bold">Total Gross Revenue</span>
              <span className="text-xl font-mono font-bold text-emerald-400 block mt-1">₹{totalGrossIncome.toLocaleString()}</span>
              <span className="text-[10px] text-luxury-brown-400 mt-1 block">Invoices + POS + Receipts</span>
            </div>
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
              <span className="text-[11px] font-mono text-luxury-brown-400 uppercase block font-bold">Total Outflows & Expenses</span>
              <span className="text-xl font-mono font-bold text-rose-400 block mt-1">₹{totalGrossExpenses.toLocaleString()}</span>
              <span className="text-[10px] text-luxury-brown-400 mt-1 block">Ledger + Vouchers + Reimbursements</span>
            </div>
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
              <span className="text-[11px] font-mono text-luxury-brown-400 uppercase block font-bold">Net Operating Profit</span>
              <span className={`text-xl font-mono font-bold block mt-1 ${netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {netProfitLoss >= 0 ? '+' : ''}₹{netProfitLoss.toLocaleString()}
              </span>
              <span className="text-[10px] text-luxury-brown-400 mt-1 block">Margin: {totalGrossIncome > 0 ? ((netProfitLoss / totalGrossIncome) * 100).toFixed(1) : '0'}%</span>
            </div>
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
              <span className="text-[11px] font-mono text-luxury-gold-300 uppercase block font-bold">5% GST Output Tax</span>
              <span className="text-xl font-mono font-bold text-luxury-gold-300 block mt-1">
                ₹{filteredInvoices.reduce((s, inv) => s + (inv.taxAmount || 0), 0).toLocaleString()}
              </span>
              <span className="text-[10px] text-luxury-brown-400 mt-1 block">CGST 2.5% + SGST 2.5%</span>
            </div>
          </div>

          {/* P&L Statement Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue Inflows */}
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-emerald-500/20 shadow-lg space-y-3">
              <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-2">
                <h4 className="text-sm font-serif font-bold text-emerald-400 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" /> Operational Income
                </h4>
                <span className="text-xs font-mono font-bold text-emerald-300">₹{totalGrossIncome.toLocaleString()}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Room Accommodation Invoices ({filteredInvoices.length})</span>
                  <span className="font-mono font-bold text-white">₹{totalInvoiceIncome.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Food & Beverage (POS Orders) ({filteredPosOrders.length})</span>
                  <span className="font-mono font-bold text-white">₹{totalPosIncome.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Direct Receipt Vouchers & Advances</span>
                  <span className="font-mono font-bold text-white">₹{totalReceiptVouchers.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Expense Outflows */}
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-rose-500/20 shadow-lg space-y-3">
              <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-2">
                <h4 className="text-sm font-serif font-bold text-rose-400 flex items-center gap-2">
                  <TrendingDown className="w-4 h-4" /> Operational Expenses
                </h4>
                <span className="text-xs font-mono font-bold text-rose-300">₹{totalGrossExpenses.toLocaleString()}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Expense Ledger Postings ({filteredExpensesList.length})</span>
                  <span className="font-mono font-bold text-white">₹{totalExpenseLedger.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Payment Vouchers Issued</span>
                  <span className="font-mono font-bold text-white">₹{totalPaymentVouchers.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-luxury-brown-900">
                  <span className="text-luxury-brown-300">Staff Expense Reimbursements Paid</span>
                  <span className="font-mono font-bold text-white">₹{totalReimbursementsPaid.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 5% GST Breakdown Table */}
          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
            <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-3">
              <div>
                <h4 className="text-sm font-serif font-bold text-luxury-gold-300 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-luxury-gold-400" /> 5% GST Compliance Journal
                </h4>
                <p className="text-[11px] text-luxury-brown-400">Detailed tax liability on hotel room invoices for selected dates</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Invoice #</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Guest Name</th>
                    <th className="p-3 text-right">Taxable Base</th>
                    <th className="p-3 text-right">CGST (2.5%)</th>
                    <th className="p-3 text-right">SGST (2.5%)</th>
                    <th className="p-3 text-right">Total GST</th>
                    <th className="p-3 text-right">Gross Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredInvoices.map(inv => {
                    const gst = inv.taxAmount || 0;
                    const cgst = parseFloat((gst / 2).toFixed(2));
                    const sgst = parseFloat((gst - cgst).toFixed(2));
                    const base = (inv.finalAmount || 0) - gst;
                    return (
                      <tr key={`gst-${inv.id}`} className="hover:bg-luxury-brown-900/50">
                        <td className="p-3 font-mono font-bold text-white">{inv.invoiceNumber}</td>
                        <td className="p-3 font-mono text-luxury-brown-300">{inv.dateCreated}</td>
                        <td className="p-3 font-medium text-white">{inv.guestName}</td>
                        <td className="p-3 text-right font-mono text-luxury-brown-200">₹{base.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-luxury-gold-400">₹{cgst.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-luxury-gold-400">₹{sgst.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono font-bold text-luxury-gold-300">₹{gst.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono font-bold text-emerald-400">₹{(inv.finalAmount || 0).toLocaleString()}</td>
                      </tr>
                    );
                  })}
                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-luxury-brown-400">
                        No taxable invoices recorded in selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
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
