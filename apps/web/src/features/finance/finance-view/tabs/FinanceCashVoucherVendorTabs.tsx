import React from 'react';
import { Coins, Landmark, Building2, Plus, RefreshCw, Printer } from 'lucide-react';
import { useFinanceView } from '../context';

export const FinanceCashVoucherVendorTabs: React.FC = () => {
  const {
    cashBankAccounts,
    vendors,
    activeSubTab,
    computedRangeStart,
    computedRangeEnd,
    setShowPettyModal,
    setPettyForm,
    setShowTransferModal,
    setShowVoucherModal,
    setVoucherForm,
    setShowVendorModal,
    setSelectedVoucherForPrint,
    filteredVouchers,
    filteredPettyCash,
    pettyInflow,
    pettyOutflow,
    currentPettyCashBalance,
  } = useFinanceView();
  return (
    <>
      {activeSubTab === 'petty_cash' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
              <span className="text-xs font-serif uppercase tracking-wider text-luxury-gold-300">Active Petty Cash Float</span>
              <p className="text-3xl font-mono font-bold text-white mt-2">₹{currentPettyCashBalance.toLocaleString()}</p>
              <div className="mt-4 flex gap-2">
                <button 
                  onClick={() => { setPettyForm({ type: 'Outflow', category: 'Miscellaneous', amount: 0, handler: 'Reception Desk', notes: '' }); setShowPettyModal(true); }}
                  className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-500 flex-1 text-center"
                >
                  Log Disbursement
                </button>
                <button 
                  onClick={() => { setPettyForm({ type: 'Inflow', category: 'Bank Top Up', amount: 0, handler: 'Hotel Manager', notes: '' }); setShowPettyModal(true); }}
                  className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 flex-1 text-center"
                >
                  Top Up Float
                </button>
              </div>
            </div>

            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
              <span className="text-xs font-serif uppercase tracking-wider text-emerald-400">Total Inflow (Top-Ups)</span>
              <p className="text-2xl font-mono font-bold text-white mt-2">₹{pettyInflow.toLocaleString()}</p>
              <p className="text-[10px] text-luxury-brown-300 mt-2">Funds transferred into cash drawer</p>
            </div>

            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
              <span className="text-xs font-serif uppercase tracking-wider text-rose-400">Total Outflow (Disbursements)</span>
              <p className="text-2xl font-mono font-bold text-white mt-2">₹{pettyOutflow.toLocaleString()}</p>
              <p className="text-[10px] text-luxury-brown-300 mt-2">Snacks, cabs, emergency repairs</p>
            </div>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <h3 className="text-sm font-serif font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" /> Petty Cash Ledger History
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">TX ID</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Handler</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredPettyCash.map(pc => (
                    <tr key={pc.id} className="hover:bg-luxury-brown-900/50">
                      <td className="p-3 font-mono font-bold text-white">{pc.id}</td>
                      <td className="p-3">{pc.date}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${pc.type === 'Inflow' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                          {pc.type}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-white">{pc.category}</td>
                      <td className="p-3 text-luxury-brown-300">{pc.handler}</td>
                      <td className="p-3 text-luxury-brown-300 max-w-xs truncate">{pc.notes}</td>
                      <td className={`p-3 text-right font-mono font-bold ${pc.type === 'Inflow' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {pc.type === 'Inflow' ? '+' : '-'}₹{Number(pc.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {filteredPettyCash.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400">
                        No petty cash transactions found for the selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 5: CASH & BANK */}
      {activeSubTab === 'cash_bank' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Cash & Bank Accounts Matrix</h2>
              <p className="text-xs text-luxury-brown-300">Manage Liquid Assets, Card Machine Settlements & UPI Merchant Gateways</p>
            </div>
            <button 
              onClick={() => setShowTransferModal(true)}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> Account Balance Transfer
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {cashBankAccounts.map(acc => (
              <div key={acc.id} className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-3">
                <div className="flex justify-between items-start">
                  <span className="px-2 py-0.5 bg-luxury-gold-500/20 text-luxury-gold-300 text-[10px] font-bold rounded uppercase">
                    {acc.accountType}
                  </span>
                  <Landmark className="w-4 h-4 text-luxury-gold-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white font-serif">{acc.accountName}</h4>
                  {acc.accountNumber && <p className="text-[10px] font-mono text-luxury-brown-300 mt-0.5">Acc: {acc.accountNumber} ({acc.ifsc})</p>}
                </div>
                <div className="pt-2 border-t border-luxury-brown-800">
                  <span className="text-[10px] text-luxury-brown-300">Current Balance</span>
                  <p className="text-2xl font-mono font-bold text-emerald-400 mt-0.5">₹{Number(acc.currentBalance || 0).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-VIEW 6 & 7: VOUCHERS (PAYMENT & RECEIPT) */}
      {(activeSubTab === 'vouchers_payment' || activeSubTab === 'vouchers_receipt') && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">
                {activeSubTab === 'vouchers_payment' ? 'Payment Vouchers (Outflow)' : 'Receipt Vouchers (Inflow)'}
              </h2>
              <p className="text-xs text-luxury-brown-300">Formal Accounting Vouchers with Audit Trail & Digital Signatures</p>
            </div>
            <button 
              onClick={() => {
                setVoucherForm(v => ({ ...v, voucherType: activeSubTab === 'vouchers_payment' ? 'Payment Voucher' : 'Receipt Voucher' }));
                setShowVoucherModal(true);
              }}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Issue New Voucher
            </button>
          </div>

          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-luxury-brown-200">
                <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Voucher #</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Party / Person</th>
                    <th className="p-3">Payment Method</th>
                    <th className="p-3">Account</th>
                    <th className="p-3">Ref / Bill #</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-800">
                  {filteredVouchers
                    .filter(v => activeSubTab === 'vouchers_payment' ? v.voucherType === 'Payment Voucher' : (activeSubTab === 'vouchers_receipt' ? v.voucherType === 'Receipt Voucher' : true))
                    .map(v => (
                      <tr key={v.id} className="hover:bg-luxury-brown-900/50">
                        <td className="p-3 font-mono font-bold text-white">{v.voucherNumber}</td>
                        <td className="p-3">{v.date}</td>
                        <td className="p-3 font-medium text-white">{v.partyName}</td>
                        <td className="p-3 text-luxury-brown-300">{v.paymentMethod}</td>
                        <td className="p-3 text-luxury-brown-300">{v.accountName}</td>
                        <td className="p-3 font-mono text-luxury-brown-400">{v.referenceNo || '-'}</td>
                        <td className={`p-3 text-right font-mono font-bold ${v.voucherType === 'Receipt Voucher' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ₹{Number(v.amount || 0).toLocaleString()}
                        </td>
                        <td className="p-3 text-center">
                          <button 
                            onClick={() => setSelectedVoucherForPrint(v)}
                            className="p-1.5 bg-luxury-brown-800 hover:bg-luxury-gold-500/20 text-luxury-gold-300 rounded-lg transition-colors"
                            title="View / Print Voucher"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  {filteredVouchers.filter(v => activeSubTab === 'vouchers_payment' ? v.voucherType === 'Payment Voucher' : v.voucherType === 'Receipt Voucher').length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-luxury-brown-400">
                        No {activeSubTab === 'vouchers_payment' ? 'payment' : 'receipt'} vouchers found for the selected date range ({computedRangeStart} to {computedRangeEnd}).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 8: VENDOR MANAGEMENT */}
      {activeSubTab === 'vendors' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">Vendor Management Directory</h2>
              <p className="text-xs text-luxury-brown-300">Supplier Profiles, GST Identifiers & Outstanding Payables</p>
            </div>
            <button 
              onClick={() => setShowVendorModal(true)}
              className="px-4 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add New Vendor
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vendors.map(ven => (
              <div key={ven.id} className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-3">
                <div className="flex justify-between items-start">
                  <span className="px-2 py-0.5 bg-luxury-brown-800 text-luxury-gold-300 text-[10px] font-bold rounded">
                    {ven.category}
                  </span>
                  <Building2 className="w-4 h-4 text-luxury-gold-400" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white font-serif">{ven.name}</h4>
                  <p className="text-xs text-luxury-brown-300">{ven.companyName}</p>
                </div>
                <div className="text-xs text-luxury-brown-300 space-y-1 font-sans">
                  {ven.gstNumber && <p><strong className="text-luxury-gold-300">GST:</strong> {ven.gstNumber}</p>}
                  <p><strong className="text-luxury-gold-300">Mobile:</strong> {ven.mobile}</p>
                </div>
                <div className="pt-3 border-t border-luxury-brown-800 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-luxury-brown-400">Balance Payable</span>
                    <p className="text-sm font-mono font-bold text-rose-400">₹{Number(ven.openingBalance || 0).toLocaleString()}</p>
                  </div>
                  <button 
                    onClick={() => {
                      setVoucherForm(v => ({
                        ...v,
                        voucherType: 'Payment Voucher',
                        partyName: ven.name,
                        amount: ven.openingBalance,
                        category: 'Vendor Payment'
                      }));
                      setShowVoucherModal(true);
                    }}
                    className="px-3 py-1 bg-luxury-brown-800 hover:bg-luxury-gold-500 hover:text-luxury-brown-950 text-luxury-gold-300 text-xs font-bold rounded transition-colors"
                  >
                    Pay Vendor
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
