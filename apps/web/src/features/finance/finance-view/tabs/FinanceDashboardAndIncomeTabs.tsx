import React from 'react';
import { TrendingUp, TrendingDown, Coins, Landmark, Receipt, Building2, DollarSign, ChevronRight } from 'lucide-react';
import { useFinanceView } from '../context';

export const FinanceDashboardAndIncomeTabs: React.FC = () => {
  const {
    activeSubTab,
    changeSubTab,
    computedRangeStart,
    computedRangeEnd,
    filteredInvoices,
    filteredPosOrders,
    filteredVouchers,
    filteredExpensesList,
    filteredReimbursements,
    totalInvoiceIncome,
    totalPosIncome,
    totalReceiptVouchers,
    totalGrossIncome,
    totalExpenseLedger,
    totalPaymentVouchers,
    totalReimbursementsPaid,
    totalGrossExpenses,
    netProfitLoss,
    currentPettyCashBalance,
    totalCashBankBalance,
    totalVendorPayables,
  } = useFinanceView();
  return (
    <>
      {activeSubTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Executive KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Gross Income</span>
                <span className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400"><TrendingUp className="w-4 h-4" /></span>
              </div>
              <p className="text-xl font-bold text-white mt-2 font-mono">₹{totalGrossIncome.toLocaleString()}</p>
              <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">Invoices + POS + Receipts</p>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Total Expenses</span>
                <span className="p-1.5 bg-rose-500/20 rounded-lg text-rose-400"><TrendingDown className="w-4 h-4" /></span>
              </div>
              <p className="text-xl font-bold text-white mt-2 font-mono">₹{totalGrossExpenses.toLocaleString()}</p>
              <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1">Bills + Pay Vouchers</p>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Net Margin</span>
                <span className={`p-1.5 rounded-lg ${netProfitLoss >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                  <DollarSign className="w-4 h-4" />
                </span>
              </div>
              <p className={`text-xl font-bold mt-2 font-mono ${netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ₹{netProfitLoss.toLocaleString()}
              </p>
              <p className="text-[10px] text-luxury-brown-300 mt-1">Income - Expenses</p>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Petty Cash Float</span>
                <span className="p-1.5 bg-amber-500/20 rounded-lg text-amber-400"><Coins className="w-4 h-4" /></span>
              </div>
              <p className="text-xl font-bold text-white mt-2 font-mono">₹{currentPettyCashBalance.toLocaleString()}</p>
              <p className="text-[10px] text-luxury-gold-300 mt-1">Available Till Cash</p>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Cash & Bank Liquidity</span>
                <span className="p-1.5 bg-blue-500/20 rounded-lg text-blue-400"><Landmark className="w-4 h-4" /></span>
              </div>
              <p className="text-xl font-bold text-white mt-2 font-mono">₹{totalCashBankBalance.toLocaleString()}</p>
              <p className="text-[10px] text-blue-400 mt-1">4 Linked Accounts</p>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-medium text-luxury-gold-300 uppercase tracking-wider">Vendor Payables</span>
                <span className="p-1.5 bg-orange-500/20 rounded-lg text-orange-400"><Building2 className="w-4 h-4" /></span>
              </div>
              <p className="text-xl font-bold text-white mt-2 font-mono">₹{totalVendorPayables.toLocaleString()}</p>
              <p className="text-[10px] text-orange-400 mt-1">Outstanding Balances</p>
            </div>
          </div>

          {/* Revenue & Expenses Breakdown Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Income Streams */}
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
              <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" /> Revenue Stream Channels
              </h3>

              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">Guest Room Tariff Invoices</p>
                    <p className="text-[10px] text-luxury-brown-300">{filteredInvoices.length} Invoices in Selected Range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-emerald-400">₹{totalInvoiceIncome.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">POS Restaurant & Bar Food Sales</p>
                    <p className="text-[10px] text-luxury-brown-300">{filteredPosOrders.length} Settled POS Orders in Range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-emerald-400">₹{totalPosIncome.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">Direct Receipt Vouchers & Advances</p>
                    <p className="text-[10px] text-luxury-brown-300">Corporate deposits & scrap sales in range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-emerald-400">₹{totalReceiptVouchers.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Expense Channels */}
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
              <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-rose-400" /> Outflow & Expense Channels
              </h3>

              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">Property Operational Expense Ledger</p>
                    <p className="text-[10px] text-luxury-brown-300">{filteredExpensesList.length} Expenses logged in Selected Range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-rose-400">₹{totalExpenseLedger.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">Payment Vouchers Issued</p>
                    <p className="text-[10px] text-luxury-brown-300">Vendor disbursements & utility bills in range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-rose-400">₹{totalPaymentVouchers.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-luxury-brown-900 rounded-xl border border-luxury-brown-800">
                  <div>
                    <p className="text-xs font-bold text-white">Staff Expense Reimbursements Paid</p>
                    <p className="text-[10px] text-luxury-brown-300">{filteredReimbursements.length} Claims in Selected Range</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-rose-400">₹{totalReimbursementsPaid.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Financial Vouchers Table */}
          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Receipt className="w-4 h-4 text-luxury-gold-400" /> Recent Vouchers & Financial Activity (in range)
              </h3>
              <button onClick={() => changeSubTab('vouchers_payment')} className="text-xs text-luxury-gold-400 hover:underline flex items-center gap-1">
                View All Vouchers <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3">Voucher #</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Party Name</th>
                    <th className="p-3">Payment Account</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredVouchers.slice(0, 5).map(v => (
                    <tr key={v.id} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3 font-mono font-bold text-white">{v.voucherNumber}</td>
                      <td className="p-3">{v.date}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${v.voucherType === 'Payment Voucher' ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                          {v.voucherType}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-white">{v.partyName}</td>
                      <td className="p-3 text-luxury-brown-300">{v.accountName}</td>
                      <td className={`p-3 text-right font-mono font-bold ${v.voucherType === 'Receipt Voucher' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ₹{Number(v.amount || 0).toLocaleString()}
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-400 font-bold">
                          {v.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredVouchers.length === 0 && (
                    <tr><td colSpan={7} className="p-6 text-center text-luxury-brown-400">No financial vouchers found for this date range.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: INCOME REGISTER */}
      {activeSubTab === 'income' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Consolidated Income Register</h2>
              <p className="text-xs text-luxury-brown-300">Tracks All Invoices, POS Food Orders, & Direct Receipt Vouchers</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-luxury-brown-300 font-mono">Gross Total: <strong className="text-emerald-400 text-sm">₹{totalGrossIncome.toLocaleString()}</strong></span>
            </div>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Source Channel</th>
                    <th className="p-3">Ref / Invoice #</th>
                    <th className="p-3">Customer / Guest</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Payment Mode</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {/* GST Invoices */}
                  {filteredInvoices.map(inv => (
                    <tr key={`inv-${inv.id}`} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3"><span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-300 font-bold">GST Invoice</span></td>
                      <td className="p-3 font-mono font-bold text-white">{inv.invoiceNumber}</td>
                      <td className="p-3 font-medium text-white">{inv.guestName}</td>
                      <td className="p-3">{inv.dateCreated}</td>
                      <td className="p-3 text-luxury-brown-300">{inv.isPaid ? 'Paid' : 'Unpaid'}</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-400">₹{Number(inv.finalAmount || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {/* POS Orders */}
                  {filteredPosOrders.map(po => (
                    <tr key={`po-${po.id}`} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3"><span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-bold">POS Food Order</span></td>
                      <td className="p-3 font-mono font-bold text-white">{po.orderNumber}</td>
                      <td className="p-3 font-medium text-white">{po.guestName || po.orderType}</td>
                      <td className="p-3">{po.date}</td>
                      <td className="p-3 text-luxury-brown-300">{po.paymentMethod}</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-400">₹{Number(po.grandTotal || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {/* Receipt Vouchers */}
                  {filteredVouchers.filter(v => v.voucherType === 'Receipt Voucher').map(rv => (
                    <tr key={`rv-${rv.id}`} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3"><span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-bold">Receipt Voucher</span></td>
                      <td className="p-3 font-mono font-bold text-white">{rv.voucherNumber}</td>
                      <td className="p-3 font-medium text-white">{rv.partyName}</td>
                      <td className="p-3">{rv.date}</td>
                      <td className="p-3 text-luxury-brown-300">{rv.paymentMethod}</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-400">₹{Number(rv.amount || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {filteredInvoices.length === 0 && filteredPosOrders.length === 0 && filteredVouchers.filter(v => v.voucherType === 'Receipt Voucher').length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-luxury-brown-400">
                        No income records found for the selected date range ({computedRangeStart} to {computedRangeEnd}).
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
