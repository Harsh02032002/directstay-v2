import React from 'react';
import { RecurringExpenseSchedule, ExpenseCategoryDefinition } from '@directstay/shared/types/pms';
import { CheckCircle, FileText, Printer, Paperclip, X } from 'lucide-react';
import { useFinanceView } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const FinanceExpenseModals: React.FC = () => {
  const {
    showExpenseModal,
    setShowExpenseModal,
    editingExpense,
    expenseForm,
    setExpenseForm,
    selectedExpForPrint,
    setSelectedExpForPrint,
    viewingAttachment,
    setViewingAttachment,
    recurringSchedules,
    setRecurringSchedules,
    showRecurringModal,
    setShowRecurringModal,
    recurringForm,
    setRecurringForm,
    categoryDefs,
    setCategoryDefs,
    showCategoryModal,
    setShowCategoryModal,
    categoryForm,
    setCategoryForm,
    HOTEL_DEPARTMENTS,
    handleSaveExpense,
  } = useFinanceView();
  return (
    <>
      {showExpenseModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-2xl w-full my-8 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-luxury-brown-800 pb-3">
              <div>
                <h3 className="text-lg font-serif font-bold text-white">
                  {editingExpense ? 'Edit Hotel Expense Record' : 'Log New Hotel Expense'}
                </h3>
                <p className="text-xs text-luxury-brown-300">Departmental expenditure, vendor bill & tax claim entry</p>
              </div>
              <button onClick={() => setShowExpenseModal(false)} className="text-luxury-brown-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Expense Voucher No</label>
                  <input 
                    type="text" 
                    value={expenseForm.expenseNo}
                    onChange={e => setExpenseForm(f => ({ ...f, expenseNo: e.target.value }))}
                    placeholder="Auto-generated (e.g. EXP-2026-8812)"
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Expense Date *</label>
                  <input 
                    type="date" required
                    value={expenseForm.date}
                    onChange={e => setExpenseForm(f => ({ ...f, date: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Department *</label>
                  <CustomizableSelect 
                    value={expenseForm.department}
                    onChange={e => setExpenseForm(f => ({ ...f, department: e.target.value, category: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    {HOTEL_DEPARTMENTS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </CustomizableSelect>
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Category / Subcategory</label>
                  <input 
                    type="text"
                    value={expenseForm.subcategory}
                    onChange={e => setExpenseForm(f => ({ ...f, subcategory: e.target.value }))}
                    placeholder="e.g. Electricity Bill, Linen Wash, Kitchen Spices"
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Vendor / Payee Name</label>
                  <input 
                    type="text"
                    value={expenseForm.vendorName}
                    onChange={e => setExpenseForm(f => ({ ...f, vendorName: e.target.value }))}
                    placeholder="e.g. Adani Electricity Ltd / Metro Cash & Carry"
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Payment Source *</label>
                  <select 
                    value={expenseForm.paymentSource}
                    onChange={e => setExpenseForm(f => ({ ...f, paymentSource: e.target.value as any }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    <option value="Petty Cash">Petty Cash Float</option>
                    <option value="Bank Account">HDFC Corporate Bank Account</option>
                    <option value="UPI">UPI Merchant Business QR</option>
                    <option value="Card">HDFC Corporate Credit Card</option>
                    <option value="Owner/Director">Owner / Director Capital Account</option>
                    <option value="Credit/Vendor Payable">Credit / Vendor Accounts Payable</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Expense Description / Purpose *</label>
                <input 
                  type="text" required
                  value={expenseForm.description}
                  onChange={e => setExpenseForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="e.g. Monthly Commercial Power Bill for Main Hotel Wing"
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              {/* Financial Amount & GST Calculation Box */}
              <div className="bg-luxury-brown-900/80 p-3.5 rounded-xl border border-luxury-brown-800 space-y-3">
                <span className="text-[10px] text-luxury-gold-300 font-bold uppercase tracking-wider block">Financial & GST Tax Computation</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-luxury-brown-300 block mb-1 font-bold">Base Amount (₹)</label>
                    <input 
                      type="number" required min="0" step="0.01"
                      value={expenseForm.baseAmount || ''}
                      onChange={e => {
                        const base = Number(e.target.value);
                        const taxAmt = Math.round((base * (expenseForm.taxRate / 100)) * 100) / 100;
                        setExpenseForm(f => ({
                          ...f,
                          baseAmount: base,
                          taxAmount: taxAmt,
                          amount: base + taxAmt
                        }));
                      }}
                      className="w-full bg-luxury-brown-950 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-luxury-brown-300 block mb-1 font-bold">GST Rate (%)</label>
                    <select 
                      value={expenseForm.taxRate}
                      onChange={e => {
                        const rate = Number(e.target.value);
                        const base = expenseForm.baseAmount || 0;
                        const taxAmt = Math.round((base * (rate / 100)) * 100) / 100;
                        setExpenseForm(f => ({
                          ...f,
                          taxRate: rate,
                          taxAmount: taxAmt,
                          amount: base + taxAmt
                        }));
                      }}
                      className="w-full bg-luxury-brown-950 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono"
                    >
                      <option value="0">0% (Exempt)</option>
                      <option value="5">5% GST Input</option>
                      <option value="12">12% GST Input</option>
                      <option value="18">18% GST Input</option>
                      <option value="28">28% GST Input</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-rose-400 block mb-1 font-bold">Total Gross Payable (₹)</label>
                    <input 
                      type="number" required min="0" step="0.01"
                      value={expenseForm.amount || ''}
                      onChange={e => setExpenseForm(f => ({ ...f, amount: Number(e.target.value) }))}
                      className="w-full bg-luxury-brown-950 border border-rose-500/40 rounded-lg p-2.5 text-rose-300 font-mono font-bold text-base"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Approval Status</label>
                  <select 
                    value={expenseForm.approvalStatus}
                    onChange={e => setExpenseForm(f => ({ ...f, approvalStatus: e.target.value as any }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  >
                    <option value="Approved">Approved (Post to General Ledger)</option>
                    <option value="Pending">Pending Manager Approval</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Bill / Invoice Reference Attachment</label>
                  <div className="flex gap-2">
                    <input 
                      type="text"
                      value={expenseForm.billFileName}
                      onChange={e => setExpenseForm(f => ({ ...f, billFileName: e.target.value }))}
                      placeholder="e.g. Electric_Bill_July2026.pdf"
                      className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                    />
                    <label className="px-3 py-2.5 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-luxury-gold-300 rounded-lg cursor-pointer font-bold flex items-center gap-1 shrink-0">
                      <Paperclip className="w-4 h-4" /> Attach
                      <input 
                        type="file" accept="image/*,.pdf" 
                        className="hidden" 
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setExpenseForm(f => ({ ...f, billFileName: file.name, billFileData: URL.createObjectURL(file) }));
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Audit Remarks / Notes</label>
                <textarea 
                  value={expenseForm.notes}
                  onChange={e => setExpenseForm(f => ({ ...f, notes: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                  rows={2}
                  placeholder="Additional accounting notes or approval remarks..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-luxury-brown-800">
                <button 
                  type="button" 
                  onClick={() => setShowExpenseModal(false)} 
                  className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold hover:bg-luxury-brown-700"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg shadow-lg flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" /> Save Expense Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. ATTACHMENT LIGHTBOX PREVIEW MODAL */}
      {viewingAttachment && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-xl w-full space-y-4 relative shadow-2xl">
            <button 
              onClick={() => setViewingAttachment(null)}
              className="absolute top-4 right-4 text-luxury-brown-400 hover:text-white font-bold text-lg"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="border-b border-luxury-brown-800 pb-2">
              <h3 className="text-base font-serif font-bold text-white flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-luxury-gold-400" /> Expense Bill Attachment Preview
              </h3>
              <p className="text-xs text-luxury-brown-300">{viewingAttachment.expenseNo || viewingAttachment.id} • {viewingAttachment.billFileName}</p>
            </div>

            <div className="bg-luxury-brown-900 p-4 rounded-xl text-center min-h-[220px] flex flex-col items-center justify-center border border-luxury-brown-800">
              {viewingAttachment.billFileData ? (
                <img 
                  src={viewingAttachment.billFileData} 
                  alt="Bill Document Preview" 
                  className="max-h-80 object-contain rounded border border-luxury-brown-700" 
                />
              ) : (
                <div className="space-y-2">
                  <FileText className="w-12 h-12 text-luxury-gold-400 mx-auto opacity-80" />
                  <p className="text-white font-bold text-sm">{viewingAttachment.billFileName || 'Vendor_Invoice.pdf'}</p>
                  <p className="text-xs text-luxury-brown-300">Verified Uploaded Vendor Bill Document</p>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center text-xs font-mono text-luxury-brown-300">
              <span>Vendor: <strong className="text-white">{viewingAttachment.vendorName || 'N/A'}</strong></span>
              <span>Amount: <strong className="text-rose-400 font-bold text-sm">₹{Number(viewingAttachment.amount || 0).toLocaleString()}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* 3. PRINTABLE OFFICIAL EXPENSE VOUCHER */}
      {selectedExpForPrint && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white text-gray-900 rounded-2xl p-8 max-w-xl w-full space-y-6 shadow-2xl relative border-4 border-rose-600">
            <button 
              onClick={() => setSelectedExpForPrint(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-black font-bold text-lg"
            >
              ✕
            </button>

            <div className="border-b-2 border-gray-900 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold font-serif uppercase tracking-wider text-rose-900">GRAND PAVILION HOTEL & SUITES</h2>
                <p className="text-xs text-gray-600">123 Luxury Avenue, Sector 5, Mumbai • GSTIN: 27AAAAA0000A1Z5</p>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-rose-100 text-rose-900 font-bold text-xs uppercase tracking-widest rounded border border-rose-300">
                  OFFICIAL EXPENSE VOUCHER
                </span>
                <p className="text-xs font-mono font-bold mt-1 text-gray-800">{selectedExpForPrint.expenseNo || selectedExpForPrint.id}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Expense Date</span>
                <p className="font-semibold text-gray-900">{selectedExpForPrint.date}</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Department & Category</span>
                <p className="font-semibold text-gray-900">{selectedExpForPrint.department} ({selectedExpForPrint.category})</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Vendor / Payee</span>
                <p className="font-semibold text-gray-900">{selectedExpForPrint.vendorName || 'Direct Cash Disburse'}</p>
              </div>
              <div>
                <span className="text-gray-500 font-bold uppercase text-[10px]">Payment Source & Method</span>
                <p className="font-semibold text-gray-900">{selectedExpForPrint.paymentSource} ({selectedExpForPrint.paymentMethod})</p>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-1">
              <span className="text-gray-500 font-bold uppercase text-[10px]">Description & Purpose</span>
              <p className="text-sm italic font-serif text-gray-800">{selectedExpForPrint.description}</p>
            </div>

            <div className="bg-rose-50 p-4 rounded-xl border border-rose-200 space-y-2 font-mono">
              <div className="flex justify-between text-xs text-gray-700">
                <span>Base Amount:</span>
                <span>₹{(selectedExpForPrint.baseAmount || selectedExpForPrint.amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-amber-800">
                <span>GST Input Tax ({selectedExpForPrint.taxRate || 0}%):</span>
                <span>+₹{selectedExpForPrint.taxAmount || 0}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-rose-900 pt-2 border-t border-rose-300">
                <span>Total Disbursed Amount:</span>
                <span>₹{Number(selectedExpForPrint.amount || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-8 flex justify-between items-end border-t border-gray-300 text-[10px] text-gray-500 font-mono">
              <div>
                <p>Logged By: <strong>{selectedExpForPrint.createdBy || 'Accounts Dept'}</strong></p>
                <p>Status: <strong className="text-emerald-700">{selectedExpForPrint.approvalStatus || 'Approved'}</strong></p>
              </div>
              <div className="text-center border-t border-gray-400 pt-1 w-36">
                Accounts Sign & Stamp
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button 
                onClick={() => window.print()} 
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg flex items-center gap-2 shadow"
              >
                <Printer className="w-4 h-4" /> Print Expense Voucher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. RECURRING EXPENSE MODAL */}
      {showRecurringModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-serif font-bold text-white">New Recurring Expense Schedule</h3>
            <form onSubmit={e => {
              e.preventDefault();
              if (!recurringForm.title || !recurringForm.estimatedAmount) return;
              const newSch: RecurringExpenseSchedule = {
                id: `rec-${Date.now()}`,
                title: recurringForm.title || 'Recurring Utility',
                department: recurringForm.department || 'Utilities',
                category: recurringForm.category || 'Utilities',
                vendorName: recurringForm.vendorName || '',
                estimatedAmount: Number(recurringForm.estimatedAmount),
                frequency: recurringForm.frequency || 'Monthly',
                dueDayOfMonth: Number(recurringForm.dueDayOfMonth) || 5,
                paymentSource: recurringForm.paymentSource || 'Bank Account',
                isActive: true,
                notes: recurringForm.notes || ''
              };
              setRecurringSchedules([newSch, ...recurringSchedules]);
              setShowRecurringModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Schedule Title *</label>
                <input 
                  type="text" required
                  value={recurringForm.title}
                  onChange={e => setRecurringForm(r => ({ ...r, title: e.target.value }))}
                  placeholder="e.g. Monthly Electricity Bill"
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Department</label>
                  <CustomizableSelect 
                    value={recurringForm.department}
                    onChange={e => setRecurringForm(r => ({ ...r, department: e.target.value, category: e.target.value }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2 text-white"
                  >
                    {HOTEL_DEPARTMENTS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </CustomizableSelect>
                </div>

                <div>
                  <label className="text-luxury-gold-300 font-bold block mb-1">Due Day of Month</label>
                  <input 
                    type="number" min="1" max="31" required
                    value={recurringForm.dueDayOfMonth}
                    onChange={e => setRecurringForm(r => ({ ...r, dueDayOfMonth: Number(e.target.value) }))}
                    className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Estimated Monthly Amount (₹) *</label>
                <input 
                  type="number" required min="1"
                  value={recurringForm.estimatedAmount || ''}
                  onChange={e => setRecurringForm(r => ({ ...r, estimatedAmount: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Vendor / Provider Name</label>
                <input 
                  type="text"
                  value={recurringForm.vendorName}
                  onChange={e => setRecurringForm(r => ({ ...r, vendorName: e.target.value }))}
                  placeholder="e.g. Tata Power / Airtel Commercial"
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-luxury-brown-800">
                <button type="button" onClick={() => setShowRecurringModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 font-bold rounded-lg shadow">Save Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. ADD CATEGORY & BUDGET MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-luxury-brown-950 border border-luxury-gold-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-serif font-bold text-white">Add Expense Category & Budget Rule</h3>
            <form onSubmit={e => {
              e.preventDefault();
              if (!categoryForm.categoryName) return;
              const newCat: ExpenseCategoryDefinition = {
                id: `cat-${Date.now()}`,
                department: categoryForm.department || 'Room Operations',
                categoryName: categoryForm.categoryName,
                subcategories: categoryForm.subcategories || ['General'],
                monthlyBudgetLimit: Number(categoryForm.monthlyBudgetLimit) || 30000,
                notes: categoryForm.notes || ''
              };
              setCategoryDefs([newCat, ...categoryDefs]);
              setShowCategoryModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Hotel Department *</label>
                <CustomizableSelect 
                  value={categoryForm.department}
                  onChange={e => setCategoryForm(c => ({ ...c, department: e.target.value }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                >
                  {HOTEL_DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </CustomizableSelect>
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Category Name *</label>
                <input 
                  type="text" required
                  value={categoryForm.categoryName}
                  onChange={e => setCategoryForm(c => ({ ...c, categoryName: e.target.value }))}
                  placeholder="e.g. Guest Amenities & Toiletry Supplies"
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white"
                />
              </div>

              <div>
                <label className="text-luxury-gold-300 font-bold block mb-1">Monthly Budget Threshold Limit (₹)</label>
                <input 
                  type="number" required min="1000" step="5000"
                  value={categoryForm.monthlyBudgetLimit || ''}
                  onChange={e => setCategoryForm(c => ({ ...c, monthlyBudgetLimit: Number(e.target.value) }))}
                  className="w-full bg-luxury-brown-900 border border-luxury-brown-700 rounded-lg p-2.5 text-white font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-luxury-brown-800">
                <button type="button" onClick={() => setShowCategoryModal(false)} className="px-4 py-2 bg-luxury-brown-800 text-luxury-brown-300 rounded-lg font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 font-bold rounded-lg shadow">Create Category</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
