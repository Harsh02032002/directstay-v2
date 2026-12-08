import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { PETTY_CASH_CATEGORIES } from '../constants';
import { useFinanceModule } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const FinancePettyAndCashBankTabs: React.FC = () => {
  const {
    onDeletePettyCash,
    todayStr,
    effectiveSubTab,
    setLocalPettyCash,
    triggerToast,
    pettyCashReplenishments,
    pettyCashSpends,
    availablePettyCashBalance,
    pettyCashPassbook,
    effectiveAccounts,
    pcTab,
    setPcTab,
    pcForm,
    setPcForm,
    handlePettyCashSubmit,
    accForm,
    setAccForm,
    handleAccountSubmit,
    setTransferModalOpen,
  } = useFinanceModule();
  return (
    <>
      {effectiveSubTab === 'petty_cash' && (
        <div className="space-y-5">
          {/* Petty Cash Balances */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-sm space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Opening Float & Replenishments
              </div>
              <div className="text-2xl font-serif font-bold text-emerald-700">
                +₹{pettyCashReplenishments.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500">
                Internal transfers from main cash & bank accounts
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-sm space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Total Petty Cash Spent
              </div>
              <div className="text-2xl font-serif font-bold text-rose-700">
                -₹{pettyCashSpends.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500">
                Tea, auto fare, drinking water, stationery & emergencies
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-amber-300 shadow-sm space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Available Cash in Petty Drawer
              </div>
              <div className="text-2xl font-serif font-bold text-slate-900">
                ₹{availablePettyCashBalance.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-amber-800 font-semibold">
                Live physical drawer float balance
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Petty Cash Form */}
            <form
              onSubmit={handlePettyCashSubmit}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Petty Cash Drawer System</h3>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                  Bal: ₹{availablePettyCashBalance.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Mode Toggle: Spend vs Replenish */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPcTab('Spend')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    pcTab === 'Spend'
                      ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  - Petty Cash Spend
                </button>
                <button
                  type="button"
                  onClick={() => setPcTab('Replenish')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    pcTab === 'Replenish'
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  + Float Replenishment
                </button>
              </div>

              {pcTab === 'Replenish' ? (
                <>
                  <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-emerald-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-700" />
                      Internal Fund Transfer Rule
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      Replenishment transfers money from Main Cash / Bank to the Petty Cash drawer. It is NOT new hotel revenue.
                    </p>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Source Account *</label>
                    <select
                      value={pcForm.sourceAccount}
                      onChange={(e) => setPcForm({ ...pcForm, sourceAccount: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      {effectiveAccounts.map((a) => (
                        <option key={a.id} value={a.accountName}>
                          {a.accountName} (Bal: ₹{Number(a.currentBalance || 0).toLocaleString('en-IN')})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Replenish Amount (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={pcForm.amount || ''}
                        onChange={(e) => setPcForm({ ...pcForm, amount: Number(e.target.value) })}
                        placeholder="5000"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={pcForm.date}
                        onChange={(e) => setPcForm({ ...pcForm, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Reference / Slip No.</label>
                    <input
                      type="text"
                      value={pcForm.receiptReference}
                      onChange={(e) => setPcForm({ ...pcForm, receiptReference: e.target.value })}
                      placeholder="e.g. SLIP-102"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer transition shadow-sm"
                  >
                    + Add Float to Petty Cash Drawer
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Expense Category *</label>
                    <CustomizableSelect
                      value={pcForm.category}
                      onChange={(e) => setPcForm({ ...pcForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      {PETTY_CASH_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </CustomizableSelect>
                  </div>

                  {pcForm.category === 'Other Petty Expense (Custom)' && (
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Custom Category *</label>
                      <input
                        type="text"
                        required
                        value={pcForm.customCategory}
                        onChange={(e) => setPcForm({ ...pcForm, customCategory: e.target.value })}
                        placeholder="e.g. Bellboy Tip / Broom / Emergency Courier"
                        className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={pcForm.amount || ''}
                        onChange={(e) => setPcForm({ ...pcForm, amount: Number(e.target.value) })}
                        placeholder="150"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={pcForm.date}
                        onChange={(e) => setPcForm({ ...pcForm, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Paid To / Shop</label>
                      <input
                        type="text"
                        value={pcForm.paidTo}
                        onChange={(e) => setPcForm({ ...pcForm, paidTo: e.target.value })}
                        placeholder="e.g. Local Tea Stall"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Receipt Ref</label>
                      <input
                        type="text"
                        value={pcForm.receiptReference}
                        onChange={(e) => setPcForm({ ...pcForm, receiptReference: e.target.value })}
                        placeholder="Voucher #11"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Description / Particulars</label>
                    <input
                      type="text"
                      value={pcForm.description}
                      onChange={(e) => setPcForm({ ...pcForm, description: e.target.value })}
                      placeholder="e.g. Tea & biscuits for afternoon lobby arrivals"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
                  >
                    - Record Petty Cash Spend
                  </button>
                </>
              )}
            </form>

            {/* Petty Cash Passbook Table */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">
                  Petty Cash Passbook & Running Balance ({pettyCashPassbook.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Category & Details</th>
                      <th className="py-3 px-4">Handler</th>
                      <th className="py-3 px-4 text-right">Inflow / Outflow</th>
                      <th className="py-3 px-4 text-right">Running Balance</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pettyCashPassbook.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          Petty cash drawer is empty. Add a replenishment float on the left to start.
                        </td>
                      </tr>
                    ) : (
                      pettyCashPassbook.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 text-slate-500 font-semibold">{p.date}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.isIn ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {p.isIn ? 'Float Top-up' : 'Petty Spend'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{p.category}</div>
                            <div className="text-[11px] text-slate-500">{p.notes}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{p.handler}</td>
                          <td className={`py-3 px-4 text-right font-bold ${p.isIn ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {p.isIn ? '+' : '-'}₹{Number(p.amount || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">
                            ₹{Number(p.runningBalance || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setLocalPettyCash((prev) => prev.filter((i) => i.id !== p.id));
                                if (onDeletePettyCash) onDeletePettyCash(p.id);
                                triggerToast('Removed petty cash slip');
                              }}
                              className="text-rose-600 hover:text-rose-800 text-[11px] font-bold"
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
        </div>
      )}

      {/* =====================================================================
          5. CASH & BANK ACCOUNTS (SETUP & BALANCES)
         ===================================================================== */}
      {effectiveSubTab === 'cash_bank' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Add Account Form */}
          <form
            onSubmit={handleAccountSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">+ Add Hotel Bank / Cash Account</h3>
              <button
                type="button"
                onClick={() => setTransferModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400 font-bold text-[10px] cursor-pointer"
              >
                Transfer Funds ⇄
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Register reception cash drawer, current bank accounts, UPI merchant accounts or card POS swipe machines.
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Account / Drawer Name *</label>
              <input
                type="text"
                required
                value={accForm.accountName}
                onChange={(e) => setAccForm({ ...accForm, accountName: e.target.value })}
                placeholder="e.g. ICICI Hotel Current Account"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Type</label>
                <select
                  value={accForm.accountType}
                  onChange={(e) => setAccForm({ ...accForm, accountType: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Cash Drawer">Cash Drawer</option>
                  <option value="Bank Account">Bank Account</option>
                  <option value="UPI Merchant">UPI Merchant</option>
                  <option value="POS Card Terminal">POS Card Terminal</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={accForm.bankName}
                  onChange={(e) => setAccForm({ ...accForm, bankName: e.target.value })}
                  placeholder="e.g. ICICI Bank"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Number / UPI ID</label>
                <input
                  type="text"
                  value={accForm.accountNumber}
                  onChange={(e) => setAccForm({ ...accForm, accountNumber: e.target.value })}
                  placeholder="XXXX-1234"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={accForm.openingBalance || ''}
                  onChange={(e) => setAccForm({ ...accForm, openingBalance: Number(e.target.value) })}
                  placeholder="0"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              + Register Account
            </button>
          </form>

          {/* Accounts Grid */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Hotel Accounts & Drawers ({effectiveAccounts.length})</h3>
                <p className="text-[11px] text-slate-500">Live aggregated balances from collections, payments & transfers</p>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transfer Funds
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {effectiveAccounts.map((acc) => {
                const isDeficit = acc.currentBalance < 0;
                return (
                  <div key={acc.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {acc.accountType}
                        </span>
                        <h4 className="text-base font-bold text-slate-900 mt-1">{acc.accountName}</h4>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {acc.bankName} • {acc.accountReference || acc.accountNumber}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Current Balance</div>
                        <div className={`text-xl font-bold ${isDeficit ? 'text-rose-600' : 'text-emerald-700'}`}>
                          ₹{Number(acc.currentBalance || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-400 text-[10px]">Opening Bal:</span>
                        <div className="font-semibold text-slate-800">₹{Number(acc.openingBalance || 0).toLocaleString('en-IN')}</div>
                      </div>
                      <div className="text-center">
                        <span className="text-slate-400 text-[10px]">Live Flow:</span>
                        <div className="flex items-center justify-center gap-2 font-bold text-[11px]">
                          <span className="text-emerald-700">+₹{(acc.inflowTotal || 0).toLocaleString('en-IN')}</span>
                          <span className="text-rose-600">-₹{(acc.outflowTotal || 0).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400 text-[10px]">Reconciled:</span>
                        <div className="font-semibold text-slate-800">{acc.lastReconciled || todayStr}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
