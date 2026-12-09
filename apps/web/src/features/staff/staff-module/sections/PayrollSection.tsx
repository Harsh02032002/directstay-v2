import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, getValidHybridSplits, formatHybridLabel } from '../../../billing/HybridSplitPaymentBox';
import { IndianRupee, Printer } from 'lucide-react';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { useStaffModule } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const PayrollSection: React.FC = () => {
  const {
    staff,
    onUpdateStaffMember,
    onDisburseSalary,
    currentTab,
    setActionBanner,
    payrollMonth,
    setPayrollMonth,
    salaryPaymentMode,
    setSalaryPaymentMode,
    isSalaryHybrid,
    setIsSalaryHybrid,
    salaryHybridRows,
    setSalaryHybridRows,
    getAdjustment,
    updateAdjustment,
    totalBasePayroll,
    totalNetPayroll,
  } = useStaffModule();
  return (
    <>
{currentTab === 'payroll' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[11px] font-bold text-slate-500">Base Monthly Payroll</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(totalBasePayroll)}
              </div>
            </div>
            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-700">
                Total Net Payable ({payrollMonth})
              </div>
              <div className="text-xl font-extrabold text-emerald-900 mt-1">
                {formatCurrency(totalNetPayroll)}
              </div>
            </div>
            <div className="bg-blue-50 p-4 rounded-2xl border border-blue-200">
              <div className="text-[11px] font-bold text-blue-700">Front Desk Check-Ins KPI</div>
              <div className="text-xl font-extrabold text-blue-900 mt-1">
                {staff.reduce((s, m) => s + (Number(m.checkInsHandled) || 0), 0)} Check-Ins
              </div>
            </div>
            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200">
              <div className="text-[11px] font-bold text-amber-700">Housekeeping Turnovers KPI</div>
              <div className="text-xl font-extrabold text-amber-900 mt-1">
                {staff.reduce((s, m) => s + (Number(m.roomsCleaned) || 0), 0)} Rooms Cleaned
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-amber-500" />
                  Monthly Payroll Sheet, Incentives & Staff Productivity KPIs
                </h3>
                <p className="text-xs text-slate-500">
                  Add performance bonuses, deduct salary advances, and disburse monthly salaries directly into Finance Hub
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="month"
                  value={payrollMonth}
                  onChange={(e) => setPayrollMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold"
                />
                <select
                  value={isSalaryHybrid ? '__HYBRID__' : salaryPaymentMode}
                  onChange={(e) => {
                    if (e.target.value === '__HYBRID__') {
                      setIsSalaryHybrid(true);
                      setSalaryHybridRows(createInitialHybridRows(0, ['UPI', 'Cash', 'Bank Transfer']));
                    } else {
                      setIsSalaryHybrid(false);
                      setSalaryPaymentMode(e.target.value as PaymentMethod);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  <option value="UPI">Pay via UPI</option>
                  <option value="Bank Transfer">Pay via NEFT / Bank</option>
                  <option value="Cash">Pay via Cash</option>
                  <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                </select>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Payroll
                </button>
              </div>
            </div>
            {isSalaryHybrid && (
              <div className="mb-3 max-w-md">
                <HybridSplitPaymentBox
                  rows={salaryHybridRows}
                  onChange={setSalaryHybridRows}
                  modes={['UPI', 'Cash', 'Bank Transfer']}
                  compact
                />
              </div>
            )}

            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Role & Shift</th>
                    <th className="py-3 px-4">Productivity KPI</th>
                    <th className="py-3 px-4">Base Salary</th>
                    <th className="py-3 px-4">Incentive / Bonus (+)</th>
                    <th className="py-3 px-4">Advance / Deduction (-)</th>
                    <th className="py-3 px-4">Net Payable</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Disburse Salary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((m) => {
                    const adj = getAdjustment(m.id);
                    const netPay = Math.max(0, (Number(m.salary) || 0) + adj.incentive - adj.deduction);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{m.name}</div>
                          <div className="text-[10px] text-slate-400">+91 {m.mobile || 'N/A'}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{m.role}</div>
                          <div className="text-[10px] text-slate-500">{m.department}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            {m.department === 'Housekeeping' ? (
                              <>
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                  {m.roomsCleaned} Rooms
                                </span>
                                {onUpdateStaffMember && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateStaffMember(m.id, {
                                        roomsCleaned: (m.roomsCleaned || 0) + 1,
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[10px] cursor-pointer"
                                    title="Increment Rooms Cleaned KPI"
                                  >
                                    +1
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-bold text-[10px]">
                                  {m.checkInsHandled} Check-Ins
                                </span>
                                {onUpdateStaffMember && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateStaffMember(m.id, {
                                        checkInsHandled: (m.checkInsHandled || 0) + 1,
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[10px] cursor-pointer"
                                    title="Increment Check-Ins Handled KPI"
                                  >
                                    +1
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-bold">{formatCurrency(m.salary)}</td>
                        <td className="py-3.5 px-4">
                          <input
                            type="number"
                            min={0}
                            value={adj.incentive}
                            onChange={(e) =>
                              updateAdjustment(m.id, {
                                incentive: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-20 px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50/40 font-bold text-emerald-800"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <input
                            type="number"
                            min={0}
                            value={adj.deduction}
                            onChange={(e) =>
                              updateAdjustment(m.id, {
                                deduction: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-20 px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/40 font-bold text-rose-800"
                          />
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-slate-900">
                          {formatCurrency(netPay)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                              adj.paidStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {adj.paidStatus === 'Paid'
                              ? `Paid (${adj.paidMode || 'UPI'})`
                              : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {adj.paidStatus === 'Paid' ? (
                            <span className="text-[11px] font-bold text-emerald-700">
                              ✓ Disbursed
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const hybridSplits = isSalaryHybrid ? getValidHybridSplits(salaryHybridRows) : [];
                                const modeLabel =
                                  isSalaryHybrid && hybridSplits.length > 0
                                    ? (formatHybridLabel(salaryHybridRows) as PaymentMethod)
                                    : salaryPaymentMode;
                                updateAdjustment(m.id, {
                                  paidStatus: 'Paid',
                                  paidDate: getTodayIst(),
                                  paidMode: modeLabel,
                                });
                                if (onDisburseSalary) {
                                  if (isSalaryHybrid && hybridSplits.length > 0) {
                                    onDisburseSalary({
                                      staffId: m.id,
                                      staffName: m.name,
                                      role: m.role,
                                      month: payrollMonth,
                                      netAmount: netPay,
                                      paymentMethod: modeLabel,
                                      splits: hybridSplits.map((sp) => ({
                                        amount: sp.amount,
                                        paymentMethod: sp.method as PaymentMethod,
                                      })),
                                    });
                                  } else {
                                    onDisburseSalary({
                                      staffId: m.id,
                                      staffName: m.name,
                                      role: m.role,
                                      month: payrollMonth,
                                      netAmount: netPay,
                                      paymentMethod: salaryPaymentMode,
                                    });
                                  }
                                }
                                setActionBanner(
                                  `Disbursed ₹${netPay.toLocaleString('en-IN')} salary to ${m.name} via ${modeLabel} & recorded in Finance Hub.`
                                );
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                            >
                              Pay Salary
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
