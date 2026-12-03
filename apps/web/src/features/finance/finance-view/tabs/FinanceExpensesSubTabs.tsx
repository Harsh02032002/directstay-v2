import React from 'react';
import { Plus, CheckCircle, BarChart3, Check, X } from 'lucide-react';
import { useFinanceView } from '../context';

export const FinanceExpensesSubTabs: React.FC = () => {
  const {
    expenses,
    expenseInnerTab,
    setSelectedExpIds,
    recurringSchedules,
    setShowRecurringModal,
    setRecurringForm,
    categoryDefs,
    setShowCategoryModal,
    setCategoryForm,
    HOTEL_DEPARTMENTS,
    handleBulkApprove,
    handleBulkReject,
    totalExpenseLedger,
    pendingExpensesList,
  } = useFinanceView();
  return (
    <>
          {/* TAB 2: APPROVAL DESK */}
          {expenseInnerTab === 'approval' && (
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
              <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-3">
                <div>
                  <h3 className="text-base font-serif font-bold text-white">Pending Manager Approval Queue</h3>
                  <p className="text-xs text-luxury-brown-300">Authorize operational expense claims and disburse payments</p>
                </div>

                {pendingExpensesList.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        setSelectedExpIds(pendingExpensesList.map(p => p.id));
                        handleBulkApprove();
                      }}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve All Pending ({pendingExpensesList.length})
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingExpensesList.map(exp => (
                  <div key={exp.id} className="bg-luxury-brown-900 p-4 rounded-xl border border-amber-500/30 space-y-3 relative">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-widest">{exp.expenseNo || exp.id}</span>
                        <h4 className="text-sm font-bold text-white mt-0.5">{exp.description}</h4>
                        <p className="text-xs text-luxury-brown-300 mt-1">Department: <strong className="text-luxury-gold-300">{exp.department}</strong> • Vendor: <strong>{exp.vendorName || 'Direct'}</strong></p>
                      </div>
                      <span className="text-lg font-mono font-bold text-rose-400 bg-luxury-brown-950 px-3 py-1 rounded-lg border border-luxury-brown-800">
                        ₹{Number(exp.amount || 0).toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-luxury-brown-300 bg-luxury-brown-950/60 p-2.5 rounded-lg border border-luxury-brown-800/80 font-mono">
                      <div>Source: <span className="text-white font-semibold">{exp.paymentSource || 'Cash'}</span></div>
                      <div>Method: <span className="text-white font-semibold">{exp.paymentMethod || 'Cash'}</span></div>
                      <div>Base: ₹{(exp.baseAmount || exp.amount).toLocaleString()}</div>
                      <div>GST Tax: ₹{exp.taxAmount || 0} ({exp.taxRate || 0}%)</div>
                    </div>

                    <div className="flex justify-between items-center pt-1">
                      <span className="text-[10px] text-luxury-brown-400">Created by: {exp.createdBy || 'Staff'} on {exp.date}</span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => {
                            setSelectedExpIds([exp.id]);
                            handleBulkReject();
                          }}
                          className="px-3 py-1.5 bg-rose-950 hover:bg-rose-900 text-rose-300 font-bold text-xs rounded-lg border border-rose-800/50 flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                        <button 
                          onClick={() => {
                            setSelectedExpIds([exp.id]);
                            handleBulkApprove();
                          }}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve & Post
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {pendingExpensesList.length === 0 && (
                  <div className="col-span-full p-8 text-center bg-luxury-brown-900/40 rounded-xl border border-luxury-brown-800">
                    <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                    <p className="text-white font-bold text-sm">All Expenses Approved!</p>
                    <p className="text-xs text-luxury-brown-300 mt-1">There are no pending expense authorization claims waiting for sign-off.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: CATEGORIES & BUDGET LIMITS */}
          {expenseInnerTab === 'categories' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-luxury-brown-950 p-4 rounded-xl border border-luxury-gold-500/20">
                <div>
                  <h3 className="text-base font-serif font-bold text-white">Hotel Department Categories & Monthly Budgets</h3>
                  <p className="text-xs text-luxury-brown-300">Set monthly spend thresholds and subcategories across operational modules</p>
                </div>
                <button 
                  onClick={() => { setCategoryForm({ department: 'Room Operations', categoryName: '', subcategories: ['General'], monthlyBudgetLimit: 30000 }); setShowCategoryModal(true); }}
                  className="px-3.5 py-2 bg-luxury-gold-500 text-luxury-brown-950 font-bold text-xs rounded-xl shadow flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Category / Budget Rule
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryDefs.map(cat => {
                  const spent = expenses
                    .filter(e => e.department === cat.department || e.category === cat.categoryName)
                    .reduce((sum, e) => sum + e.amount, 0);
                  const limit = cat.monthlyBudgetLimit || 30000;
                  const pct = Math.min(100, Math.round((spent / limit) * 100));
                  const isOverBudget = spent > limit;

                  return (
                    <div key={cat.id} className="bg-luxury-brown-950 p-4 rounded-xl border border-luxury-brown-800 shadow space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] uppercase font-mono font-bold text-luxury-gold-300">{cat.department}</span>
                          <h4 className="text-sm font-serif font-bold text-white">{cat.categoryName}</h4>
                        </div>
                        <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${isOverBudget ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/20 text-emerald-300'}`}>
                          {pct}% Used
                        </span>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="text-luxury-brown-300">Spent: ₹{spent.toLocaleString()}</span>
                          <span className="text-luxury-gold-300 font-bold">Limit: ₹{limit.toLocaleString()}</span>
                        </div>
                        <div className="w-full bg-luxury-brown-900 h-2 rounded-full overflow-hidden border border-luxury-brown-800">
                          <div 
                            className={`h-full transition-all duration-500 ${isOverBudget ? 'bg-rose-500' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-luxury-brown-900">
                        <span className="text-[10px] text-luxury-brown-400 font-bold uppercase block mb-1">Subcategories:</span>
                        <div className="flex flex-wrap gap-1">
                          {cat.subcategories.map(s => (
                            <span key={s} className="px-2 py-0.5 bg-luxury-brown-900 text-luxury-brown-200 text-[10px] rounded border border-luxury-brown-800">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: RECURRING EXPENSE SCHEDULES */}
          {expenseInnerTab === 'recurring' && (
            <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
              <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-3">
                <div>
                  <h3 className="text-base font-serif font-bold text-white">Automated Recurring Expense Schedules</h3>
                  <p className="text-xs text-luxury-brown-300">Schedule monthly electricity, water, internet, SaaS & rent bills</p>
                </div>
                <button 
                  onClick={() => { setRecurringForm({ title: '', department: 'Utilities', category: 'Utilities', vendorName: '', estimatedAmount: 0, frequency: 'Monthly', dueDayOfMonth: 5, paymentSource: 'Bank Account' }); setShowRecurringModal(true); }}
                  className="px-3.5 py-2 bg-luxury-gold-500 text-luxury-brown-950 font-bold text-xs rounded-xl shadow flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> + New Recurring Schedule
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-luxury-brown-200">
                  <thead className="bg-luxury-brown-900 text-luxury-gold-300 font-serif uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Schedule Title</th>
                      <th className="p-3">Department & Category</th>
                      <th className="p-3">Vendor</th>
                      <th className="p-3">Frequency & Due Day</th>
                      <th className="p-3">Source</th>
                      <th className="p-3 text-right">Est. Amount</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-center">Last Generated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-800">
                    {recurringSchedules.map(sch => (
                      <tr key={sch.id} className="hover:bg-luxury-brown-900/50">
                        <td className="p-3 font-semibold text-white">{sch.title}</td>
                        <td className="p-3">
                          <span className="text-white block">{sch.department}</span>
                          <span className="text-[10px] text-luxury-gold-300/80">{sch.category}</span>
                        </td>
                        <td className="p-3 font-medium text-white">{sch.vendorName || 'General'}</td>
                        <td className="p-3 font-mono text-luxury-brown-300">
                          {sch.frequency} (Every {sch.dueDayOfMonth}th)
                        </td>
                        <td className="p-3"><span className="px-2 py-0.5 rounded bg-luxury-brown-900 text-luxury-gold-300 text-[10px]">{sch.paymentSource}</span></td>
                        <td className="p-3 text-right font-mono font-bold text-rose-400">₹{Number(sch.estimatedAmount || 0).toLocaleString()}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sch.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-gray-500/20 text-gray-400'}`}>
                            {sch.isActive ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        <td className="p-3 text-center font-mono text-luxury-brown-400">
                          {sch.lastGeneratedDate || 'Not yet'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: EXPENSE REPORTS & GST ITC */}
          {expenseInnerTab === 'reports' && (
            <div className="space-y-6">
              <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
                <h3 className="text-base font-serif font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-luxury-gold-400" /> GST Input Tax Credit (ITC) Filing Breakdown
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-luxury-brown-900 p-3.5 rounded-xl border border-luxury-brown-800">
                    <span className="text-[10px] text-luxury-brown-400 uppercase font-bold block">5% GST Input</span>
                    <p className="text-lg font-mono font-bold text-amber-300 mt-1">
                      ₹{expenses.filter(e => e.taxRate === 5).reduce((s, e) => s + (e.taxAmount || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-luxury-brown-900 p-3.5 rounded-xl border border-luxury-brown-800">
                    <span className="text-[10px] text-luxury-brown-400 uppercase font-bold block">12% GST Input</span>
                    <p className="text-lg font-mono font-bold text-amber-300 mt-1">
                      ₹{expenses.filter(e => e.taxRate === 12).reduce((s, e) => s + (e.taxAmount || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-luxury-brown-900 p-3.5 rounded-xl border border-luxury-brown-800">
                    <span className="text-[10px] text-luxury-brown-400 uppercase font-bold block">18% GST Input</span>
                    <p className="text-lg font-mono font-bold text-amber-300 mt-1">
                      ₹{expenses.filter(e => e.taxRate === 18).reduce((s, e) => s + (e.taxAmount || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-luxury-brown-900 p-3.5 rounded-xl border border-luxury-brown-800">
                    <span className="text-[10px] text-luxury-brown-400 uppercase font-bold block">28% GST Input</span>
                    <p className="text-lg font-mono font-bold text-amber-300 mt-1">
                      ₹{expenses.filter(e => e.taxRate === 28).reduce((s, e) => s + (e.taxAmount || 0), 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-luxury-brown-900 p-3.5 rounded-xl border border-luxury-gold-500/40">
                    <span className="text-[10px] text-luxury-gold-300 uppercase font-bold block">Total GST Credit</span>
                    <p className="text-xl font-mono font-bold text-emerald-400 mt-1">
                      ₹{expenses.reduce((s, e) => s + (e.taxAmount || 0), 0).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Department Spending Chart Visualizer */}
              <div className="bg-luxury-brown-950 p-5 rounded-2xl border border-luxury-gold-500/20 shadow-lg space-y-4">
                <h3 className="text-base font-serif font-bold text-white">Department-wise Expense Distribution</h3>
                <div className="space-y-3">
                  {HOTEL_DEPARTMENTS.map(dept => {
                    const deptSpent = expenses.filter(e => e.department === dept).reduce((s, e) => s + e.amount, 0);
                    const pct = totalExpenseLedger > 0 ? Math.round((deptSpent / totalExpenseLedger) * 100) : 0;
                    if (deptSpent === 0) return null;

                    return (
                      <div key={dept} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-white font-bold">{dept}</span>
                          <span className="font-mono text-rose-400 font-bold">₹{deptSpent.toLocaleString()} ({pct}%)</span>
                        </div>
                        <div className="w-full bg-luxury-brown-900 h-2.5 rounded-full overflow-hidden border border-luxury-brown-800">
                          <div className="bg-gradient-to-r from-rose-500 to-amber-500 h-full rounded-full" style={{ width: `${pct}%` }} />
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
