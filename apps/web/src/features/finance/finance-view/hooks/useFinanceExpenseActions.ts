import React from 'react';
import { Expense, PettyCashTransaction } from '@directstay/shared/types/pms';

export function useFinanceExpenseActions(ctx: any): any {
  const {
    expenses,
    pettyCash,
    currentRole,
    onUpdatePettyCash,
    onUpdateExpenses,
    setShowExpenseModal,
    editingExpense,
    setEditingExpense,
    expenseForm,
    setExpenseForm,
    expSearch,
    expDeptFilter,
    expSourceFilter,
    expApprovalFilter,
    expDateFrom,
    expDateTo,
    selectedExpIds,
    setSelectedExpIds,
    recurringSchedules,
    setRecurringSchedules,
  } = ctx;

  // Reset Expense Form
  const resetExpenseForm = () => {
    setExpenseForm({
      id: '',
      expenseNo: '',
      branchName: 'GRAND PAVILION',
      department: 'Utilities',
      category: 'Utilities',
      subcategory: 'Electricity Bill',
      vendorName: '',
      vendorId: '',
      date: new Date().toISOString().split('T')[0],
      description: '',
      baseAmount: 0,
      taxRate: 18,
      taxAmount: 0,
      amount: 0,
      paymentSource: 'Petty Cash',
      paymentMethod: 'Cash',
      paymentStatus: 'Paid',
      approvalStatus: 'Approved',
      billFileName: '',
      billFileData: '',
      isRecurring: false,
      recurringFrequency: 'Monthly',
      notes: ''
    });
    setEditingExpense(null);
  };

  // Open Edit Expense
  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpenseForm({
      id: exp.id,
      expenseNo: exp.expenseNo || exp.id,
      branchName: exp.branchName || 'GRAND PAVILION',
      department: exp.department || 'Utilities',
      category: exp.category || 'Utilities',
      subcategory: exp.subcategory || '',
      vendorName: exp.vendorName || '',
      vendorId: exp.vendorId || '',
      date: exp.date || new Date().toISOString().split('T')[0],
      description: exp.description || '',
      baseAmount: exp.baseAmount || exp.amount || 0,
      taxRate: exp.taxRate || 0,
      taxAmount: exp.taxAmount || 0,
      amount: exp.amount || 0,
      paymentSource: (exp.paymentSource as any) || 'Bank Account',
      paymentMethod: (exp.paymentMethod as any) || 'Online Transfer',
      paymentStatus: (exp.paymentStatus as any) || 'Paid',
      approvalStatus: (exp.approvalStatus as any) || 'Approved',
      billFileName: exp.billFileName || '',
      billFileData: exp.billFileData || '',
      isRecurring: exp.isRecurring || false,
      recurringFrequency: (exp.recurringFrequency as any) || 'Monthly',
      notes: exp.notes || ''
    });
    setShowExpenseModal(true);
  };

  // Save Expense Handler
  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseForm.description || expenseForm.amount <= 0) {
      alert('Please enter a valid description and expense amount.');
      return;
    }

    const expNo = expenseForm.expenseNo || `EXP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const finalApproval = expenseForm.approvalStatus || (['Admin', 'Owner', 'Manager', 'Accounts'].includes(currentRole) ? 'Approved' : 'Pending');

    const expItem: Expense = {
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      expenseNo: expNo,
      branchName: expenseForm.branchName || 'GRAND PAVILION',
      department: expenseForm.department,
      category: expenseForm.category,
      subcategory: expenseForm.subcategory,
      vendorName: expenseForm.vendorName,
      vendorId: expenseForm.vendorId,
      date: expenseForm.date,
      description: expenseForm.description,
      baseAmount: expenseForm.baseAmount,
      taxRate: expenseForm.taxRate,
      taxAmount: expenseForm.taxAmount,
      amount: expenseForm.amount,
      paymentSource: expenseForm.paymentSource,
      paymentMethod: expenseForm.paymentMethod,
      paymentStatus: expenseForm.paymentStatus,
      approvalStatus: finalApproval,
      approvedBy: finalApproval === 'Approved' ? currentRole : undefined,
      approvedDate: finalApproval === 'Approved' ? new Date().toISOString().split('T')[0] : undefined,
      billFileName: expenseForm.billFileName,
      billFileData: expenseForm.billFileData,
      isRecurring: expenseForm.isRecurring,
      recurringFrequency: expenseForm.recurringFrequency,
      notes: expenseForm.notes,
      createdBy: currentRole
    };

    let updatedList = [...expenses];
    if (editingExpense) {
      updatedList = updatedList.map(item => item.id === editingExpense.id ? expItem : item);
    } else {
      updatedList = [expItem, ...updatedList];
    }

    onUpdateExpenses(updatedList);

    // Always log a Petty Cash Outflow for expenses (as requested: expense hamesha petty cash se aaye)
    if (finalApproval === 'Approved') {
      const pcEntry: PettyCashTransaction = {
        id: `PC-EXP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: expenseForm.date,
        type: 'Outflow',
        category: expenseForm.category || 'Hotel Expense',
        amount: Number(expenseForm.amount) || 0,
        handler: currentRole || 'Reception Desk',
        notes: `Expense [${expNo}]: ${expenseForm.description} (${expenseForm.category || 'General'})`,
        approvedBy: currentRole || 'Admin'
      };
      onUpdatePettyCash([pcEntry, ...pettyCash]);
    }

    setShowExpenseModal(false);
    resetExpenseForm();
  };

  // Delete Expense Handler
  const handleDeleteExpense = (expId: string) => {
    if (confirm('Are you sure you want to delete this expense entry?')) {
      onUpdateExpenses(expenses.filter(e => e.id !== expId));
    }
  };

  // Bulk Approve / Reject
  const handleBulkApprove = () => {
    if (selectedExpIds.length === 0) return;
    const today = new Date().toISOString().split('T')[0];
    const newPettyEntries: PettyCashTransaction[] = [];

    const updated = expenses.map(item => {
      if (selectedExpIds.includes(item.id)) {
        if (item.paymentSource === 'Petty Cash' && item.approvalStatus !== 'Approved') {
          newPettyEntries.push({
            id: `PC-EXP-${Date.now()}-${Math.random()}`,
            date: today,
            type: 'Outflow',
            category: item.category,
            amount: item.amount,
            handler: currentRole,
            notes: `Bulk Approved Expense [${item.expenseNo || item.id}]: ${item.description}`,
            approvedBy: currentRole
          });
        }
        return {
          ...item,
          approvalStatus: 'Approved' as const,
          approvedBy: currentRole,
          approvedDate: today
        };
      }
      return item;
    });

    onUpdateExpenses(updated);
    if (newPettyEntries.length > 0) {
      onUpdatePettyCash([...newPettyEntries, ...pettyCash]);
    }
    setSelectedExpIds([]);
    alert(`Successfully approved ${selectedExpIds.length} expense(s)!`);
  };

  const handleBulkReject = () => {
    if (selectedExpIds.length === 0) return;
    const today = new Date().toISOString().split('T')[0];

    const updated = expenses.map(item => {
      if (selectedExpIds.includes(item.id)) {
        return {
          ...item,
          approvalStatus: 'Rejected' as const,
          approvedBy: currentRole,
          approvedDate: today
        };
      }
      return item;
    });

    onUpdateExpenses(updated);
    setSelectedExpIds([]);
    alert(`Rejected ${selectedExpIds.length} expense(s).`);
  };

  // Export Expenses CSV (Strictly filters by selected Date-to-Date range and active filters)
  const getDateFilteredExpenses = () => {
    return expenses.filter(e => {
      const matchesSearch = !expSearch || 
        (e.expenseNo || e.id).toLowerCase().includes(expSearch.toLowerCase()) ||
        (e.vendorName || '').toLowerCase().includes(expSearch.toLowerCase()) ||
        (e.description || '').toLowerCase().includes(expSearch.toLowerCase());
      const matchesDept = expDeptFilter === 'All' || e.department === expDeptFilter;
      const matchesSource = expSourceFilter === 'All' || e.paymentSource === expSourceFilter;
      const matchesApproval = expApprovalFilter === 'All' || (e.approvalStatus || 'Approved') === expApprovalFilter;
      const matchesFrom = !expDateFrom || e.date >= expDateFrom;
      const matchesTo = !expDateTo || e.date <= expDateTo;
      return matchesSearch && matchesDept && matchesSource && matchesApproval && matchesFrom && matchesTo;
    });
  };

  const handleExportExpensesCSV = (dataToExport?: Expense[]) => {
    const targetData = dataToExport || getDateFilteredExpenses();
    const headers = [
      'Expense No', 'Date', 'Branch', 'Department', 'Category', 'Subcategory', 
      'Vendor', 'Description', 'Base Amount (INR)', 'GST Tax %', 'Tax Amount (INR)', 
      'Total Amount (INR)', 'Payment Source', 'Payment Method', 'Payment Status', 'Approval Status'
    ];

    const rows = targetData.map(e => [
      `"${e.expenseNo || e.id}"`,
      `"${e.date}"`,
      `"${e.branchName || 'GRAND PAVILION'}"`,
      `"${e.department || 'General'}"`,
      `"${e.category}"`,
      `"${e.subcategory || '-'}"`,
      `"${e.vendorName || 'Direct Expense'}"`,
      `"${(e.description || '').replace(/"/g, '""')}"`,
      e.baseAmount || e.amount,
      e.taxRate || 0,
      e.taxAmount || 0,
      e.amount,
      `"${e.paymentSource || 'Cash'}"`,
      `"${e.paymentMethod || 'Cash'}"`,
      `"${e.paymentStatus || 'Paid'}"`,
      `"${e.approvalStatus || 'Approved'}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const rangeSuffix = expDateFrom || expDateTo ? `${expDateFrom || 'start'}_to_${expDateTo || 'end'}` : new Date().toISOString().split('T')[0];
    link.setAttribute('download', `Hotel_Expense_Ledger_${rangeSuffix}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Generate Due Recurring Expenses
  const handleGenerateDueRecurring = () => {
    const today = new Date().toISOString().split('T')[0];
    const _dueDay = new Date().getDate();
    void _dueDay;
    let count = 0;
    const newExpList = [...expenses];

    const updatedSchedules = recurringSchedules.map(sch => {
      if (sch.isActive) {
        const currentMonthYear = today.substring(0, 7);
        if (!sch.lastGeneratedDate || !sch.lastGeneratedDate.startsWith(currentMonthYear)) {
          count++;
          const expNo = `EXP-REC-${Date.now().toString().slice(-4)}`;
          newExpList.unshift({
            id: `exp-${Date.now()}-${Math.random()}`,
            expenseNo: expNo,
            branchName: 'GRAND PAVILION',
            department: sch.department,
            category: sch.category,
            vendorName: sch.vendorName || 'Recurring Vendor',
            date: today,
            description: `[Auto Recurring Schedule] ${sch.title}`,
            baseAmount: sch.estimatedAmount,
            taxRate: 0,
            taxAmount: 0,
            amount: sch.estimatedAmount,
            paymentSource: sch.paymentSource || 'Bank Account',
            paymentMethod: 'Online Transfer',
            paymentStatus: 'Unpaid',
            approvalStatus: 'Pending',
            isRecurring: true,
            notes: sch.notes || 'Auto-generated bill entry from recurring expense manager.'
          });
          return { ...sch, lastGeneratedDate: today };
        }
      }
      return sch;
    });

    if (count > 0) {
      onUpdateExpenses(newExpList);
      setRecurringSchedules(updatedSchedules);
      alert(`Generated ${count} due recurring expense bill(s)! Please review them under the Pending Approvals Desk.`);
    } else {
      alert('All active recurring expense schedules are up-to-date for this month.');
    }
  };


  return {
    resetExpenseForm,
    openEditExpense,
    handleSaveExpense,
    handleDeleteExpense,
    handleBulkApprove,
    handleBulkReject,
    getDateFilteredExpenses,
    handleExportExpensesCSV,
    handleGenerateDueRecurring,
  };
}
