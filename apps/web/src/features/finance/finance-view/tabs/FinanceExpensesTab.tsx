import React from 'react';
import { TrendingDown, Plus, Search, Download, CheckCircle, RefreshCw, Trash2, Printer, Paperclip, ShieldCheck, XCircle, Layers, BarChart3, Calendar, Edit3, FileSpreadsheet } from 'lucide-react';
import { useFinanceView } from '../context';
import { FinanceExpensesSubTabs } from './FinanceExpensesSubTabs';

export const FinanceExpensesTab: React.FC = () => {
  const {
    expenses,
    activeSubTab,
    isRecordInDateRange,
    expenseInnerTab,
    setExpenseInnerTab,
    setShowExpenseModal,
    expSearch,
    setExpSearch,
    expDeptFilter,
    setExpDeptFilter,
    expSourceFilter,
    setExpSourceFilter,
    expApprovalFilter,
    setExpApprovalFilter,
    expDateFrom,
    setExpDateFrom,
    expDateTo,
    setExpDateTo,
    selectedExpIds,
    setSelectedExpIds,
    setSelectedExpForPrint,
    setViewingAttachment,
    HOTEL_DEPARTMENTS,
    resetExpenseForm,
    openEditExpense,
    handleDeleteExpense,
    handleBulkApprove,
    handleBulkReject,
    handleExportExpensesCSV,
    handleGenerateDueRecurring,
    totalExpenseLedger,
    pendingExpensesList,
  } = useFinanceView();
  return (
    <>
      {(activeSubTab === 'expenses' || activeSubTab === 'add_expense' || activeSubTab === 'categories' || activeSubTab === 'recurring' || activeSubTab === 'approvals') && (
        <div className="space-y-6">
          {/* Top Expense Header Card */}
          <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 bg-rose-500/10 text-rose-400 rounded-lg border border-rose-500/20">
                  <TrendingDown className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-xl font-serif font-bold text-white tracking-wide">Enterprise Hotel Expense Management</h2>
                  <p className="text-xs text-luxury-brown-300">Departmental Overheads, Vendor Invoices, Approvals, GST Tax Credit & Auto-Schedules</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <button 
                onClick={handleGenerateDueRecurring}
                className="px-3.5 py-2 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-luxury-gold-300 border border-luxury-gold-500/30 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs"
                title="Run automatic schedule scanner for utility bills & SaaS"
              >
                <RefreshCw className="w-3.5 h-3.5 text-luxury-gold-400" /> Auto-Generate Due Bills
              </button>

              <button 
                onClick={() => handleExportExpensesCSV()}
                className="px-3.5 py-2 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white border border-luxury-brown-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-luxury-gold-400" /> Export CSV
              </button>

              <button 
                onClick={() => { resetExpenseForm(); setShowExpenseModal(true); }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> + Log New Expense
              </button>
            </div>
          </div>

          {/* Sub-Navigation Pills Bar */}
          <div className="flex flex-wrap items-center gap-2 bg-luxury-brown-950 p-2 rounded-xl border border-luxury-brown-800 text-xs font-serif">
            <button
              onClick={() => setExpenseInnerTab('all')}
              className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all ${
                expenseInnerTab === 'all'
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md'
                  : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> All Expenses Ledger ({expenses.length})
            </button>

            <button
              onClick={() => setExpenseInnerTab('approval')}
              className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all relative ${
                expenseInnerTab === 'approval'
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md'
                  : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Approval Desk
              {pendingExpensesList.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] bg-rose-500 text-white font-mono font-bold rounded-full animate-pulse">
                  {pendingExpensesList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setExpenseInnerTab('categories')}
              className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all ${
                expenseInnerTab === 'categories'
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md'
                  : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Categories & Budgets
            </button>

            <button
              onClick={() => setExpenseInnerTab('recurring')}
              className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all ${
                expenseInnerTab === 'recurring'
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md'
                  : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Recurring Schedules
            </button>

            <button
              onClick={() => setExpenseInnerTab('reports')}
              className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all ${
                expenseInnerTab === 'reports'
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md'
                  : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Reports & GST Tax ITC
            </button>
          </div>

          {/* KPI SUMMARY METRICS CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <span className="text-[10px] font-serif uppercase tracking-wider text-luxury-brown-300 block">Total Gross Expenses</span>
              <p className="text-2xl font-mono font-bold text-rose-400 mt-1">₹{totalExpenseLedger.toLocaleString()}</p>
              <span className="text-[10px] text-luxury-brown-400 mt-1 block">Across all {HOTEL_DEPARTMENTS.length} hotel departments</span>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <span className="text-[10px] font-serif uppercase tracking-wider text-luxury-brown-300 block">GST Input Tax Credit (ITC)</span>
              <p className="text-2xl font-mono font-bold text-amber-400 mt-1">
                ₹{expenses.reduce((sum, e) => sum + (e.taxAmount || 0), 0).toLocaleString()}
              </p>
              <span className="text-[10px] text-amber-300/80 mt-1 block">Claimable input tax credit on vendor bills</span>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <span className="text-[10px] font-serif uppercase tracking-wider text-luxury-brown-300 block">Pending Sign-off Queue</span>
              <p className="text-2xl font-mono font-bold text-rose-300 mt-1">
                ₹{expenses.filter(e => (e.approvalStatus || 'Approved') === 'Pending').reduce((s, e) => s + e.amount, 0).toLocaleString()}
              </p>
              <span className="text-[10px] text-rose-300/70 mt-1 block">{pendingExpensesList.length} expense(s) awaiting manager approval</span>
            </div>

            <div className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20 shadow-md">
              <span className="text-[10px] font-serif uppercase tracking-wider text-luxury-brown-300 block">Credit / Vendor Payables</span>
              <p className="text-2xl font-mono font-bold text-sky-400 mt-1">
                ₹{expenses.filter(e => e.paymentSource === 'Credit/Vendor Payable' && e.paymentStatus !== 'Paid').reduce((s, e) => s + e.amount, 0).toLocaleString()}
              </p>
              <span className="text-[10px] text-sky-300/80 mt-1 block">Unsettled vendor invoices</span>
            </div>
          </div>

          {/* TAB 1: ALL EXPENSES LEDGER TABLE */}
          {expenseInnerTab === 'all' && (
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
              {/* Filter Controls Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <div className="relative lg:col-span-2">
                  <Search className="w-3.5 h-3.5 text-luxury-brown-400 absolute left-3 top-3" />
                  <input 
                    type="text"
                    value={expSearch}
                    onChange={e => setExpSearch(e.target.value)}
                    placeholder="Search Expense No, Vendor or Description..."
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl pl-9 pr-3 py-2 text-white placeholder-luxury-brown-400 focus:outline-hidden focus:border-luxury-gold-500"
                  />
                </div>

                <div>
                  <select 
                    value={expDeptFilter}
                    onChange={e => setExpDeptFilter(e.target.value)}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl p-2 text-white focus:outline-hidden"
                  >
                    <option value="All">All Departments</option>
                    {HOTEL_DEPARTMENTS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <select 
                    value={expSourceFilter}
                    onChange={e => setExpSourceFilter(e.target.value)}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl p-2 text-white focus:outline-hidden"
                  >
                    <option value="All">All Payment Sources</option>
                    <option value="Petty Cash">Petty Cash</option>
                    <option value="Bank Account">Bank Account</option>
                    <option value="UPI">UPI Merchant</option>
                    <option value="Card">Card Terminal</option>
                    <option value="Owner/Director">Owner / Director</option>
                    <option value="Credit/Vendor Payable">Credit / Vendor</option>
                  </select>
                </div>

                <div>
                  <select 
                    value={expApprovalFilter}
                    onChange={e => setExpApprovalFilter(e.target.value)}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl p-2 text-white focus:outline-hidden"
                  >
                    <option value="All">All Approval Status</option>
                    <option value="Approved">Approved</option>
                    <option value="Pending">Pending</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <input 
                    type="date"
                    value={expDateFrom}
                    onChange={e => setExpDateFrom(e.target.value)}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl p-2 text-white text-[11px]"
                  />
                  <span className="text-luxury-brown-400">-</span>
                  <input 
                    type="date"
                    value={expDateTo}
                    onChange={e => setExpDateTo(e.target.value)}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-xl p-2 text-white text-[11px]"
                  />
                </div>
              </div>

              {/* Bulk Action Bar if items selected */}
              {selectedExpIds.length > 0 && (
                <div className="bg-luxury-brown-900 border border-luxury-gold-500/40 p-3 rounded-xl flex items-center justify-between text-xs animate-fade-in">
                  <span className="text-white font-bold">
                    {selectedExpIds.length} expense item(s) selected
                  </span>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={handleBulkApprove}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg flex items-center gap-1 shadow-xs"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve Selected
                    </button>
                    <button 
                      onClick={handleBulkReject}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg flex items-center gap-1 shadow-xs"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject Selected
                    </button>
                    <button 
                      onClick={() => handleExportExpensesCSV(expenses.filter(e => selectedExpIds.includes(e.id)))}
                      className="px-3 py-1.5 bg-luxury-brown-800 text-luxury-gold-300 hover:text-white font-bold rounded-lg flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Selected CSV
                    </button>
                  </div>
                </div>
              )}

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-luxury-brown-200">
                  <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3 w-8">
                        <input 
                          type="checkbox"
                          checked={selectedExpIds.length > 0 && selectedExpIds.length === expenses.length}
                          onChange={e => {
                            if (e.target.checked) setSelectedExpIds(expenses.map(x => x.id));
                            else setSelectedExpIds([]);
                          }}
                          className="rounded border-luxury-brown-700 bg-luxury-brown-950"
                        />
                      </th>
                      <th className="p-3">Expense No</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Department & Category</th>
                      <th className="p-3">Vendor / Payee</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Source & Method</th>
                      <th className="p-3 text-right">Base / Tax</th>
                      <th className="p-3 text-right">Total Amount</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-800">
                    {expenses
                      .filter(e => {
                        const matchesSearch = !expSearch || 
                          (e.expenseNo || e.id).toLowerCase().includes(expSearch.toLowerCase()) ||
                          (e.vendorName || '').toLowerCase().includes(expSearch.toLowerCase()) ||
                          (e.description || '').toLowerCase().includes(expSearch.toLowerCase());
                        const matchesDept = expDeptFilter === 'All' || e.department === expDeptFilter;
                        const matchesSource = expSourceFilter === 'All' || e.paymentSource === expSourceFilter;
                        const matchesApproval = expApprovalFilter === 'All' || (e.approvalStatus || 'Approved') === expApprovalFilter;
                        const matchesFrom = !expDateFrom || e.date >= expDateFrom;
                        const matchesTo = !expDateTo || e.date <= expDateTo;
                        const matchesGlobalDate = isRecordInDateRange(e.date);
                        return matchesSearch && matchesDept && matchesSource && matchesApproval && matchesFrom && matchesTo && matchesGlobalDate;
                      })
                      .map(exp => {
                        const isApproved = (exp.approvalStatus || 'Approved') === 'Approved';
                        const isPending = exp.approvalStatus === 'Pending';
                        const isRejected = exp.approvalStatus === 'Rejected';

                        return (
                          <tr key={exp.id} className="hover:bg-luxury-brown-900/50 transition-colors">
                            <td className="p-3">
                              <input 
                                type="checkbox"
                                checked={selectedExpIds.includes(exp.id)}
                                onChange={e => {
                                  if (e.target.checked) setSelectedExpIds(prev => [...prev, exp.id]);
                                  else setSelectedExpIds(prev => prev.filter(x => x !== exp.id));
                                }}
                                className="rounded border-luxury-brown-700 bg-luxury-brown-950"
                              />
                            </td>
                            <td className="p-3 font-mono font-bold text-white">
                              {exp.expenseNo || exp.id}
                              {exp.isRecurring && (
                                <span className="ml-1 px-1 py-0.2 rounded text-[8px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">REC</span>
                              )}
                            </td>
                            <td className="p-3 font-mono text-luxury-brown-300">{exp.date}</td>
                            <td className="p-3">
                              <span className="font-semibold text-white block">{exp.department || 'General'}</span>
                              <span className="text-[10px] text-luxury-gold-300/80">{exp.category} {exp.subcategory ? `• ${exp.subcategory}` : ''}</span>
                            </td>
                            <td className="p-3 font-medium text-white">
                              {exp.vendorName || 'Direct Cash Disburse'}
                            </td>
                            <td className="p-3 text-luxury-brown-200 max-w-xs truncate" title={exp.description}>
                              {exp.description}
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-luxury-brown-800 text-luxury-gold-300 font-bold block w-fit">
                                {exp.paymentSource || 'Cash'}
                              </span>
                              <span className="text-[10px] text-luxury-brown-400 block mt-0.5">{exp.paymentMethod || 'Cash'}</span>
                            </td>
                            <td className="p-3 text-right font-mono text-luxury-brown-300">
                              ₹{(exp.baseAmount || exp.amount).toLocaleString()}
                              {exp.taxAmount ? <span className="block text-[9px] text-amber-400">+₹{exp.taxAmount} GST ({exp.taxRate}%)</span> : null}
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-rose-400 text-sm">
                              ₹{Number(exp.amount || 0).toLocaleString()}
                            </td>
                            <td className="p-3 text-center">
                              {isApproved && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                  Approved
                                </span>
                              )}
                              {isPending && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                                  Pending
                                </span>
                              )}
                              {isRejected && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30">
                                  Rejected
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              <div className="flex items-center justify-center gap-1.5">
                                {exp.billFileName && (
                                  <button 
                                    onClick={() => setViewingAttachment(exp)}
                                    className="p-1 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-luxury-gold-300 rounded"
                                    title="View Bill Attachment"
                                  >
                                    <Paperclip className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button 
                                  onClick={() => setSelectedExpForPrint(exp)}
                                  className="p-1 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-sky-300 rounded"
                                  title="Print Official Expense Voucher"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => openEditExpense(exp)}
                                  className="p-1 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-amber-300 rounded"
                                  title="Edit Expense"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteExpense(exp.id)}
                                  className="p-1 bg-luxury-brown-800 hover:bg-rose-950 text-rose-400 rounded"
                                  title="Delete Expense"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {expenses.length === 0 && (
                      <tr>
                        <td colSpan={11} className="p-8 text-center text-luxury-brown-400">
                          No expense records found. Click "+ Log New Expense" to create one.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <FinanceExpensesSubTabs />
        </div>
      )}
    </>
  );
};
