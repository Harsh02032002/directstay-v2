import React from 'react';
import { Printer } from 'lucide-react';
import { useFinanceView } from '../context';

export const FinanceVoucherAndLedgerModals: React.FC = () => {
  const {
    cashBankAccounts,
    showPettyModal,
    setShowPettyModal,
    pettyForm,
    setPettyForm,
    showTransferModal,
    setShowTransferModal,
    transferForm,
    setTransferForm,
    showVoucherModal,
    setShowVoucherModal,
    voucherForm,
    setVoucherForm,
    showVendorModal,
    setShowVendorModal,
    vendorForm,
    setVendorForm,
    showDirectorModal,
    setShowDirectorModal,
    directorForm,
    setDirectorForm,
    showReimbModal,
    setShowReimbModal,
    reimbForm,
    setReimbForm,
    showClosingModal,
    setShowClosingModal,
    closingForm,
    setClosingForm,
    selectedVoucherForPrint,
    setSelectedVoucherForPrint,
    handleAddPettyCash,
    handleAccountTransfer,
    handleAddVoucher,
    handleAddVendor,
    handleAddDirectorPayment,
    handleAddReimbursement,
    expectedTillCash,
    handleAddDailyClosing,
  } = useFinanceView();
  return (
    <>
      {/* 1. PETTY CASH MODAL */}
      {showPettyModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Log Petty Cash Transaction</h3>
            <form onSubmit={handleAddPettyCash} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Transaction Type</label>
                <select 
                  value={pettyForm.type} 
                  onChange={e => setPettyForm(p => ({ ...p, type: e.target.value as 'Inflow' | 'Outflow' }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                >
                  <option value="Outflow">Outflow (Disbursal / Expense)</option>
                  <option value="Inflow">Inflow (Top Up / Cash Deposit)</option>
                </select>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Amount (₹)</label>
                <input 
                  type="number" required 
                  value={pettyForm.amount || ''}
                  onChange={e => setPettyForm(p => ({ ...p, amount: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Category</label>
                <input 
                  type="text" required 
                  value={pettyForm.category}
                  onChange={e => setPettyForm(p => ({ ...p, category: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  placeholder="e.g. Tea & Snacks, Cabs, Hardware"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Handler / Person</label>
                <input 
                  type="text" required 
                  value={pettyForm.handler}
                  onChange={e => setPettyForm(p => ({ ...p, handler: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Notes / Description</label>
                <textarea 
                  value={pettyForm.notes}
                  onChange={e => setPettyForm(p => ({ ...p, notes: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  rows={2}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPettyModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Save Transaction</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. TRANSFER MODAL */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Account Balance Transfer</h3>
            <form onSubmit={handleAccountTransfer} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">From Account</label>
                <select 
                  value={transferForm.fromAccId} 
                  onChange={e => setTransferForm(t => ({ ...t, fromAccId: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  required
                >
                  <option value="">Select Origin Account...</option>
                  {cashBankAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.accountName} (Bal: ₹{Number(acc.currentBalance || 0).toLocaleString()})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">To Account</label>
                <select 
                  value={transferForm.toAccId} 
                  onChange={e => setTransferForm(t => ({ ...t, toAccId: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  required
                >
                  <option value="">Select Destination Account...</option>
                  {cashBankAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.accountName} (Bal: ₹{Number(acc.currentBalance || 0).toLocaleString()})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Transfer Amount (₹)</label>
                <input 
                  type="number" required 
                  value={transferForm.amount || ''}
                  onChange={e => setTransferForm(t => ({ ...t, amount: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Transfer Funds</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. VOUCHER MODAL */}
      {showVoucherModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-lg w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Issue {voucherForm.voucherType}</h3>
            <form onSubmit={handleAddVoucher} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Voucher Type</label>
                  <select 
                    value={voucherForm.voucherType} 
                    onChange={e => setVoucherForm(v => ({ ...v, voucherType: e.target.value as 'Payment Voucher' | 'Receipt Voucher' }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    <option value="Payment Voucher">Payment Voucher (Outflow)</option>
                    <option value="Receipt Voucher">Receipt Voucher (Inflow)</option>
                  </select>
                </div>
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Amount (₹)</label>
                  <input 
                    type="number" required 
                    value={voucherForm.amount || ''}
                    onChange={e => setVoucherForm(v => ({ ...v, amount: Number(e.target.value) }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Party / Recipient / Payer Name</label>
                <input 
                  type="text" required 
                  value={voucherForm.partyName}
                  onChange={e => setVoucherForm(v => ({ ...v, partyName: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  placeholder="e.g. Fresh Farm Dairy, Electricity Board, Corporate Client"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Payment Method</label>
                  <select 
                    value={voucherForm.paymentMethod} 
                    onChange={e => setVoucherForm(v => ({ ...v, paymentMethod: e.target.value as 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="UPI">UPI Digital Payment</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Settlement Account</label>
                  <select 
                    value={voucherForm.accountName} 
                    onChange={e => setVoucherForm(v => ({ ...v, accountName: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    {cashBankAccounts.map(acc => (
                      <option key={acc.id} value={acc.accountName}>{acc.accountName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Narration / Reason</label>
                <textarea 
                  value={voucherForm.narration}
                  onChange={e => setVoucherForm(v => ({ ...v, narration: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  rows={2}
                  placeholder="e.g. Payment for weekly milk delivery bill #8891"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowVoucherModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Issue Voucher</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. VENDOR MODAL */}
      {showVendorModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Add New Vendor Profile</h3>
            <form onSubmit={handleAddVendor} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Vendor / Person Name</label>
                <input 
                  type="text" required 
                  value={vendorForm.name}
                  onChange={e => setVendorForm(v => ({ ...v, name: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Mobile</label>
                  <input 
                    type="text" 
                    value={vendorForm.mobile}
                    onChange={e => setVendorForm(v => ({ ...v, mobile: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">GST Number</label>
                  <input 
                    type="text" 
                    value={vendorForm.gstNumber}
                    onChange={e => setVendorForm(v => ({ ...v, gstNumber: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono uppercase"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowVendorModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Save Vendor Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. DIRECTOR TRANSACTION MODAL */}
      {showDirectorModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Record Director Transaction</h3>
            <form onSubmit={handleAddDirectorPayment} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Director Name</label>
                <input 
                  type="text" required 
                  value={directorForm.directorName}
                  onChange={e => setDirectorForm(d => ({ ...d, directorName: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Type of Transaction</label>
                <select 
                  value={directorForm.type} 
                  onChange={e => setDirectorForm(d => ({ ...d, type: e.target.value as any }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                >
                  <option value="Capital Injection">Capital Injection (Capital Inflow)</option>
                  <option value="Director Salary">Director Salary (Monthly Remuneration)</option>
                  <option value="Profit Drawing">Profit Drawing / Dividend</option>
                  <option value="Loan Repayment">Loan Repayment</option>
                </select>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Amount (₹)</label>
                <input 
                  type="number" required 
                  value={directorForm.amount || ''}
                  onChange={e => setDirectorForm(d => ({ ...d, amount: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowDirectorModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Record Transaction</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. REIMBURSEMENT MODAL */}
      {showReimbModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Submit Staff Reimbursement Claim</h3>
            <form onSubmit={handleAddReimbursement} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Staff Member Name</label>
                <input 
                  type="text" required 
                  value={reimbForm.staffName}
                  onChange={e => setReimbForm(r => ({ ...r, staffName: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Expense Description / Title</label>
                <input 
                  type="text" required 
                  value={reimbForm.expenseTitle}
                  onChange={e => setReimbForm(r => ({ ...r, expenseTitle: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  placeholder="e.g. Taxi fare for guest airport drop"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Claim Amount (₹)</label>
                <input 
                  type="number" required 
                  value={reimbForm.amount || ''}
                  onChange={e => setReimbForm(r => ({ ...r, amount: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowReimbModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Submit Claim</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. DAILY CLOSING MODAL */}
      {showClosingModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-serif font-bold text-white">Daily Shift EOD Reconciliation</h3>
            <form onSubmit={handleAddDailyClosing} className="space-y-3 text-xs">
              <div className="p-3 bg-luxury-brown-900 rounded-lg border border-luxury-brown-800 text-luxury-gold-300 font-mono">
                System Expected Till Cash: <strong>₹{expectedTillCash.toLocaleString('en-IN')}</strong>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Actual Physical Cash Counted (₹)</label>
                <input 
                  type="number" required 
                  value={closingForm.actualCash || ''}
                  onChange={e => setClosingForm(c => ({ ...c, actualCash: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono text-base font-bold"
                  placeholder={String(expectedTillCash || 0)}
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Closing Audit Remarks</label>
                <textarea 
                  value={closingForm.notes}
                  onChange={e => setClosingForm(c => ({ ...c, notes: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  rows={2}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowClosingModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 rounded-lg font-bold">Submit EOD Signoff</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE VOUCHER MODAL */}
      {selectedVoucherForPrint && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white text-gray-900 rounded-2xl p-8 max-w-xl w-full space-y-6 shadow-2xl relative border-4 border-amber-600">
            <button 
              onClick={() => setSelectedVoucherForPrint(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-black font-bold text-lg"
            >
              ✕
            </button>

            <div className="border-b-2 border-gray-900 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold font-serif uppercase tracking-wider text-amber-900">GRAND PAVILION HOTEL & SUITES</h2>
                <p className="text-xs text-gray-600">123 Luxury Avenue, Sector 5, Mumbai • GSTIN: 27AAAAA0000A1Z5</p>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-amber-100 text-amber-900 font-bold text-xs uppercase tracking-widest rounded border border-amber-300">
                  {selectedVoucherForPrint.voucherType}
                </span>
                <p className="text-xs font-mono font-bold mt-1 text-gray-800">{selectedVoucherForPrint.voucherNumber}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Date</span>
                <p className="font-semibold text-gray-900">{selectedVoucherForPrint.date}</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Payment Account</span>
                <p className="font-semibold text-gray-900">{selectedVoucherForPrint.accountName}</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Party Name / Recipient</span>
                <p className="font-semibold text-gray-900">{selectedVoucherForPrint.partyName}</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Payment Method & Ref</span>
                <p className="font-semibold text-gray-900">{selectedVoucherForPrint.paymentMethod} ({selectedVoucherForPrint.referenceNo})</p>
              </div>
            </div>

            <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
              <span className="text-gray-500 font-bold uppercase text-[10px]">Narration / Reason</span>
              <p className="text-sm italic font-serif text-gray-800 mt-1">{selectedVoucherForPrint.narration || 'Official accounting transaction settlement.'}</p>
            </div>

            <div className="flex justify-between items-center bg-gray-100 p-4 rounded-xl border border-gray-300">
              <span className="font-bold text-gray-700 uppercase tracking-wider text-xs">Total Voucher Amount</span>
              <span className="text-2xl font-mono font-bold text-amber-900">₹{Number(selectedVoucherForPrint.amount || 0).toLocaleString()}</span>
            </div>

            <div className="pt-8 flex justify-between items-end border-t border-gray-300 text-[10px] text-gray-500 font-mono">
              <div>
                <p>Prepared By: <strong>{selectedVoucherForPrint.preparedBy || 'Accounts Dept'}</strong></p>
                <p>Status: Verified & Posted</p>
              </div>
              <div className="text-center border-t border-gray-400 pt-1 w-32">
                Authorized Signature
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button 
                onClick={() => window.print()} 
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg flex items-center gap-2 shadow"
              >
                <Printer className="w-4 h-4" /> Print Accounting Voucher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EXPENSE MODULE MODALS --- */}
    </>
  );
};
