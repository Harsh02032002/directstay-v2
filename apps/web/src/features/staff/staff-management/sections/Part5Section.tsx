import React from 'react';
import { Staff } from '@directstay/shared/types/pms';
import { useStaffManagement } from '../context';
import {
  computeMonthlySalary,
  advancesForMonth,
  advanceTotalForMonth,
  salaryAfterAdvances,
  SALARY_RULE_LABEL,
  type SalaryAdvance,
} from '@directstay/shared/lib/staffSalary';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { exportToCsv } from '../../../../shared/lib/formatters';

const ADVANCE_MODES = ['Cash', 'UPI', 'Bank Transfer'] as const;

export const Part5Section: React.FC = () => {
  const {
    staff,
    onUpdateStaff,
    onUpdateAuditLogs,
    internalSubTab,
    salaryFilter,
    setSalaryFilter,
    salaryMonth,
    setSalaryMonth,
    triggerSuccess,
    salaryRule,
    loggedInUser,
  } = useStaffManagement();
  const [advanceFor, setAdvanceFor] = React.useState<string | null>(null);
  const [advAmount, setAdvAmount] = React.useState('');
  const [advDate, setAdvDate] = React.useState(getTodayIst());
  const [advMode, setAdvMode] = React.useState<string>('Cash');
  const [advNote, setAdvNote] = React.useState('');
  return (
    <>
{/* --- RENDER TAB 2: MONTHLY SALARY & PAYROLL --- */}
{(internalSubTab === 'payroll' || internalSubTab === 'salary') && (() => {
        const getSalary = (m: Staff) => Number(m.salary ?? 15000) || 0;
        const getPayStatus = (m: Staff): 'Paid' | 'Pending' => m.salaryStatus === 'Paid' ? 'Paid' : 'Pending';
        const filteredSalaryStaff = staff.filter(m => salaryFilter === 'All' ? true : getPayStatus(m) === salaryFilter);
        const todayIst = getTodayIst();
        const breakdownOf = (m: Staff) =>
          computeMonthlySalary({ salary: getSalary(m), month: salaryMonth, today: todayIst, attendanceLog: m.attendanceLog, joiningDate: m.joiningDate || m.joinDate, rule: salaryRule });
        const settlementOf = (m: Staff) => salaryAfterAdvances(breakdownOf(m).payable, advanceTotalForMonth(m.salaryAdvances, salaryMonth));
        const totalMonthlyPayroll = staff.reduce((sum, m) => sum + breakdownOf(m).payable, 0);
        const totalAdvancePaid = staff.reduce((sum, m) => sum + settlementOf(m).advance, 0);
        const totalRemaining = staff.reduce((sum, m) => sum + settlementOf(m).remaining, 0);
        const totalPaidPayroll = staff.filter(m => getPayStatus(m) === 'Paid').reduce((sum, m) => sum + settlementOf(m).remaining, 0);
        const totalPendingPayroll = Math.max(0, totalRemaining - totalPaidPayroll);
        const isWeeklyOffRule = salaryRule === 'weekly-off-bonus';

        const openAdvanceForm = (staffId: string) => {
          setAdvanceFor(advanceFor === staffId ? null : staffId);
          setAdvAmount('');
          setAdvNote('');
          setAdvMode('Cash');
          const t = getTodayIst();
          setAdvDate(t.slice(0, 7) === salaryMonth ? t : `${salaryMonth}-01`);
        };

        const handleSaveAdvance = (member: Staff) => {
          const amount = Math.round((Number(advAmount) || 0) * 100) / 100;
          if (!(amount > 0)) {
            triggerSuccess('Enter the advance amount.');
            return;
          }
          if (!/^\d{4}-\d{2}-\d{2}$/.test(advDate)) {
            triggerSuccess('Enter the date the advance was paid.');
            return;
          }
          const entry: SalaryAdvance = {
            id: `ADV-${Date.now()}`,
            month: salaryMonth,
            date: advDate,
            amount,
            mode: advMode,
            note: advNote.trim() || undefined,
            recordedBy: loggedInUser || undefined,
            recordedAt: new Date().toISOString(),
          };
          const updated = staff.map(s =>
            s.id === member.id ? { ...s, salaryAdvances: [...(Array.isArray(s.salaryAdvances) ? s.salaryAdvances : []), entry] } : s
          );
          onUpdateStaff(updated);
          onUpdateAuditLogs?.(
            'Staff Salary Advance',
            `${member.name}: advance ₹${amount.toLocaleString('en-IN')} paid on ${advDate} (${advMode}) against ${salaryMonth} salary${entry.note ? ` — ${entry.note}` : ''}.`
          );
          setAdvanceFor(null);
          triggerSuccess(`Advance ₹${amount.toLocaleString('en-IN')} saved for ${member.name}.`);
        };

        const handleRemoveAdvance = (member: Staff, adv: SalaryAdvance) => {
          if (typeof window !== 'undefined' && !window.confirm(`Remove advance ₹${Number(adv.amount).toLocaleString('en-IN')} (${adv.date}) for ${member.name}?`)) return;
          const updated = staff.map(s =>
            s.id === member.id ? { ...s, salaryAdvances: (s.salaryAdvances || []).filter(a => a.id !== adv.id) } : s
          );
          onUpdateStaff(updated);
          onUpdateAuditLogs?.(
            'Staff Salary Advance Removed',
            `${member.name}: advance ₹${Number(adv.amount).toLocaleString('en-IN')} of ${adv.date} removed from ${salaryMonth} salary.`
          );
          triggerSuccess(`Advance removed for ${member.name}.`);
        };

        const handleExportRemaining = () => {
          exportToCsv(
            `remaining-salary-${salaryMonth}.csv`,
            staff.map(m => {
              const bd = breakdownOf(m);
              const st = settlementOf(m);
              const advs = advancesForMonth(m.salaryAdvances, salaryMonth);
              return {
                Month: salaryMonth,
                Staff: m.name,
                Department: m.department || '',
                'Monthly Salary': getSalary(m),
                'Days Present': bd.workedDays,
                ...(isWeeklyOffRule ? { 'Weekly-off Days': bd.bonusDays, 'Days Paid': bd.paidDays } : { 'Leave Days': bd.leaveDays }),
                'Total Salary': st.payable,
                'Advance Paid': st.advance,
                'Advance Details': advs.map(a => `${a.date} ${a.mode || ''} ₹${a.amount}`.replace(/\s+/g, ' ')).join('; '),
                'Remaining Salary': st.remaining,
                'Excess Advance': st.excessAdvance,
                Status: getPayStatus(m),
              };
            })
          );
        };

        const handleUpdateMemberSalary = (staffId: string, nextSalary: number) => {
          const updated = staff.map(s => s.id === staffId ? { ...s, salary: Math.max(0, nextSalary) } : s);
          onUpdateStaff(updated);
        };

        const handleToggleSalaryPaid = (member: Staff) => {
          const nextSt: 'Paid' | 'Pending' = getPayStatus(member) === 'Paid' ? 'Pending' : 'Paid';
          const todayStr = getTodayIst();
          const updated = staff.map(s =>
            s.id === member.id
              ? { ...s, salary: getSalary(s), salaryStatus: nextSt, lastSalaryPaidDate: nextSt === 'Paid' ? todayStr : s.lastSalaryPaidDate }
              : s
          );
          onUpdateStaff(updated);
          if (onUpdateAuditLogs) {
            const bd = breakdownOf(member);
            const stl = settlementOf(member);
            onUpdateAuditLogs('Staff Salary Updated', `${member.name} salary ₹${bd.payable.toLocaleString('en-IN')}${stl.advance > 0 ? ` − advance ₹${stl.advance.toLocaleString('en-IN')} = remaining ₹${stl.remaining.toLocaleString('en-IN')}` : ''} (base ₹${getSalary(member)}, ${bd.leaveDays} leave day(s), adjustment ₹${bd.leaveAdjustment}) marked ${nextSt} for ${salaryMonth}.`);
          }
          triggerSuccess(`${member.name} salary marked as ${nextSt}.`);
        };

        return (
          <div className="space-y-6">
            {/* Top Controls & Filter */}
            <div className="bg-white rounded-2xl p-5 border border-luxury-brown-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-serif font-bold text-luxury-brown-950">Monthly Staff Salary & Payroll</h2>
                <p className="text-xs text-luxury-brown-500">Configure monthly salary per staff member and track Paid vs Pending payouts</p>
                <p className="text-[11px] text-luxury-brown-600 mt-1" data-testid="salary-rule-text">
                  {isWeeklyOffRule ? (
                    <>
                      Rule ({SALARY_RULE_LABEL['weekly-off-bonus']}): pay = (days present + weekly-off days) × salary ÷ 30. One weekly-off day
                      per 7 days present (7 → 8, 14 → 16, 21 → 24); 26 or more days → 4 days. Half Day counts as half.
                    </>
                  ) : (
                    <>
                      Rule: 4 paid leaves a month. Each unused leave is paid extra (salary ÷ 30 per day); each leave above 4 is cut.
                      Days without attendance count as absent; Half Day counts as half.
                    </>
                  )}{' '}
                  Advances paid in the month are taken off that month&apos;s salary.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-rose-50 px-2 py-1 rounded-xl border border-rose-200 text-xs" data-testid="record-advance-bar">
                  <span className="font-bold text-rose-800">Advance Salary:</span>
                  <select
                    defaultValue=""
                    data-testid="record-advance-staff"
                    onChange={(e) => {
                      const id = e.target.value;
                      e.target.value = '';
                      if (!id) return;
                      setSalaryFilter('All');
                      if (advanceFor !== id) openAdvanceForm(id);
                      setTimeout(() => document.querySelector('[data-testid="advance-amount"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
                    }}
                    className="bg-white border border-rose-200 rounded-lg px-2 py-1 text-xs font-bold text-rose-900 cursor-pointer"
                  >
                    <option value="">+ Record advance for…</option>
                    {staff.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 bg-luxury-beige-50 px-3 py-1.5 rounded-xl border border-luxury-brown-200 text-xs">
                  <span className="font-bold text-luxury-brown-700">Month:</span>
                  <input
                    type="month"
                    value={salaryMonth}
                    onChange={(e) => setSalaryMonth(e.target.value)}
                    className="bg-white border border-luxury-brown-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-luxury-brown-900 focus:outline-none"
                  />
                </div>
                {(['All', 'Paid', 'Pending'] as const).map(flt => (
                  <button
                    key={flt}
                    type="button"
                    onClick={() => setSalaryFilter(flt)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                      salaryFilter === flt
                        ? 'bg-luxury-brown-950 text-white border-luxury-brown-950'
                        : 'bg-white text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-50'
                    }`}
                  >
                    {flt}
                  </button>
                ))}
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-brown-500">Total Staff</span>
                <p className="text-2xl font-serif font-bold text-luxury-brown-950 mt-1">{staff.length}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-luxury-gold-300 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-gold-700">Total Salary ({salaryMonth})</span>
                <p className="text-2xl font-mono font-bold text-luxury-brown-950 mt-1">₹{totalMonthlyPayroll.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Advance Paid (−)</span>
                <p className="text-2xl font-mono font-bold text-rose-600 mt-1" data-testid="advance-total">₹{totalAdvancePaid.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Remaining Salary</span>
                <p className="text-2xl font-mono font-bold text-indigo-700 mt-1" data-testid="remaining-total">₹{totalRemaining.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Paid Salary</span>
                <p className="text-2xl font-mono font-bold text-emerald-600 mt-1">₹{totalPaidPayroll.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending Salary</span>
                <p className="text-2xl font-mono font-bold text-amber-600 mt-1">₹{totalPendingPayroll.toLocaleString('en-IN')}</p>
              </div>
            </div>

            {/* Salary Ledger Table */}
            <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-luxury-brown-950 text-white text-[11px] font-mono uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Staff Name</th>
                      <th className="py-3.5 px-4">Department & Role</th>
                      <th className="py-3.5 px-4">Monthly Salary (₹)</th>
                      <th className="py-3.5 px-4">Attendance</th>
                      <th className="py-3.5 px-4">{isWeeklyOffRule ? 'Weekly-off Days' : 'Leave Adjustment'}</th>
                      <th className="py-3.5 px-4">Total Salary</th>
                      <th className="py-3.5 px-4">Advance (−)</th>
                      <th className="py-3.5 px-4">Remaining</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {filteredSalaryStaff.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-luxury-brown-400 font-mono font-bold">
                          No staff salary records match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredSalaryStaff.map(member => {
                        const sal = getSalary(member);
                        const st = getPayStatus(member);
                        const bd = breakdownOf(member);
                        const stl = settlementOf(member);
                        const monthAdvances = advancesForMonth(member.salaryAdvances, salaryMonth);
                        return (
                          <React.Fragment key={member.id}>
                          <tr className="hover:bg-luxury-beige-50/50 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-serif font-bold text-luxury-brown-950 text-sm">{member.name}</div>
                              <div className="text-[11px] font-mono text-luxury-brown-500">{member.mobile}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-luxury-brown-800">{member.designation}</div>
                              <div className="text-[10px] font-mono text-luxury-brown-500">{member.department} • {member.role || 'Staff'}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono font-bold text-luxury-brown-500">₹</span>
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={sal}
                                  onChange={(e) => handleUpdateMemberSalary(member.id, parseInt(e.target.value, 10) || 0)}
                                  className="w-28 px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg font-mono font-bold text-luxury-brown-950 bg-white focus:outline-none focus:border-luxury-gold-500"
                                />
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-[11px] text-luxury-brown-700 whitespace-nowrap">
                              <div><b className="text-emerald-700">{bd.present}</b> present{bd.halfDays ? <>, <b className="text-amber-700">{bd.halfDays}</b> half</> : null}</div>
                              <div>
                                <b className="text-rose-700">{bd.leaveDays}</b> leave
                                {bd.unmarked ? <span className="text-rose-600"> ({bd.unmarked} not marked)</span> : null}
                              </div>
                              <div className="text-[10px] text-luxury-brown-400">{bd.countedDays} of {bd.daysInMonth} days{bd.monthComplete ? '' : ' · month running'}</div>
                            </td>
                            {isWeeklyOffRule ? (
                            <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap">
                              <span className={bd.bonusDays > 0 ? 'text-emerald-700' : 'text-luxury-brown-500'}>+{bd.bonusDays} day{bd.bonusDays === 1 ? '' : 's'}</span>
                              <div className="text-[10px] font-sans font-normal text-luxury-brown-500">
                                {bd.workedDays} present + {bd.bonusDays} = {bd.paidDays} days paid
                              </div>
                            </td>
                            ) : (
                            <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap">
                              <span className={bd.leaveAdjustment > 0 ? 'text-emerald-700' : bd.leaveAdjustment < 0 ? 'text-rose-700' : 'text-luxury-brown-500'}>
                                {bd.leaveAdjustment > 0 ? '+' : bd.leaveAdjustment < 0 ? '−' : ''}₹{Math.abs(bd.leaveAdjustment).toLocaleString('en-IN')}
                              </span>
                              <div className="text-[10px] font-sans font-normal text-luxury-brown-500">
                                {bd.countedDays === 0 ? (bd.basePay === 0 && sal > 0 ? 'not joined yet' : 'month not started') : bd.leaveAdjustmentDays > 0 ? `${bd.leaveAdjustmentDays} unused leave paid` : bd.leaveAdjustmentDays < 0 ? `${-bd.leaveAdjustmentDays} extra leave cut` : '4 leaves used'}
                              </div>
                            </td>
                            )}
                            <td className="py-3.5 px-4 font-mono font-extrabold text-luxury-brown-950 whitespace-nowrap">
                              ₹{bd.payable.toLocaleString('en-IN')}
                              {!isWeeklyOffRule && bd.basePay !== sal && bd.basePay > 0 ? <div className="text-[10px] font-sans font-normal text-luxury-brown-500">joined mid-month</div> : null}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold text-rose-700">{stl.advance > 0 ? `−₹${stl.advance.toLocaleString('en-IN')}` : '₹0'}</div>
                              {monthAdvances.map(a => (
                                <div key={a.id} className="text-[10px] text-luxury-brown-500 flex items-center gap-1">
                                  <span>{a.date} · {a.mode || 'Cash'} · ₹{Number(a.amount).toLocaleString('en-IN')}</span>
                                  <button type="button" title="Remove advance" onClick={() => handleRemoveAdvance(member, a)} className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer">×</button>
                                </div>
                              ))}
                              <button
                                type="button"
                                data-testid={`add-advance-${member.id}`}
                                onClick={() => openAdvanceForm(member.id)}
                                className="mt-1 text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                              >
                                + Advance
                              </button>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-extrabold text-indigo-800 whitespace-nowrap" data-testid={`remaining-${member.id}`}>
                              ₹{stl.remaining.toLocaleString('en-IN')}
                              {stl.excessAdvance > 0 ? <div className="text-[10px] font-sans font-normal text-rose-600">advance ₹{stl.excessAdvance.toLocaleString('en-IN')} more than salary</div> : null}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                                st === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                {st === 'Paid' ? `✓ Paid${member.lastSalaryPaidDate ? ` (${member.lastSalaryPaidDate})` : ''}` : '⏳ Pending'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleSalaryPaid(member)}
                                className={`px-3.5 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer ${
                                  st === 'Paid'
                                    ? 'bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-800 border border-luxury-brown-200'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                                }`}
                              >
                                {st === 'Paid' ? 'Mark Pending' : '✓ Mark Salary Paid'}
                              </button>
                            </td>
                          </tr>
                          {advanceFor === member.id && (
                            <tr className="bg-rose-50/40">
                              <td colSpan={10} className="py-3 px-4">
                                <div className="flex flex-wrap items-end gap-2 text-xs">
                                  <div className="font-bold text-rose-800 mr-2">Advance for {member.name} ({salaryMonth})</div>
                                  <label className="flex flex-col gap-0.5">
                                    <span className="text-[10px] font-bold text-luxury-brown-600">Amount (₹)</span>
                                    <input type="number" min={0} step={1} value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} data-testid="advance-amount" className="w-28 px-2 py-1.5 border border-rose-200 rounded-lg font-mono font-bold bg-white" />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span className="text-[10px] font-bold text-luxury-brown-600">Paid on</span>
                                    <input type="date" value={advDate} onChange={(e) => setAdvDate(e.target.value)} className="px-2 py-1.5 border border-rose-200 rounded-lg font-mono bg-white" />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span className="text-[10px] font-bold text-luxury-brown-600">Mode</span>
                                    <select value={advMode} onChange={(e) => setAdvMode(e.target.value)} className="px-2 py-1.5 border border-rose-200 rounded-lg bg-white">
                                      {ADVANCE_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                  </label>
                                  <label className="flex flex-col gap-0.5 flex-1 min-w-[160px]">
                                    <span className="text-[10px] font-bold text-luxury-brown-600">Note</span>
                                    <input type="text" value={advNote} onChange={(e) => setAdvNote(e.target.value)} placeholder="optional" className="px-2 py-1.5 border border-rose-200 rounded-lg bg-white" />
                                  </label>
                                  <button type="button" data-testid="advance-save" onClick={() => handleSaveAdvance(member)} className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer">Save Advance</button>
                                  <button type="button" onClick={() => setAdvanceFor(null)} className="px-3 py-1.5 rounded-xl border border-luxury-brown-200 bg-white font-bold cursor-pointer">Cancel</button>
                                </div>
                              </td>
                            </tr>
                          )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Remaining Salary Report */}
            <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm p-5 space-y-3" data-testid="remaining-salary-report">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Remaining Salary Report — {salaryMonth}</h3>
                  <p className="text-[11px] text-luxury-brown-500">Total salary for the month, advances already paid, and what is still to be paid.</p>
                </div>
                <button type="button" onClick={handleExportRemaining} className="px-3.5 py-1.5 rounded-xl border border-luxury-brown-200 bg-white hover:bg-luxury-beige-50 text-xs font-bold cursor-pointer">
                  Download CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="text-[10px] font-mono uppercase text-luxury-brown-500 border-b border-luxury-brown-100">
                    <tr>
                      <th className="py-2 px-3">Staff</th>
                      <th className="py-2 px-3 text-right">Total Salary</th>
                      <th className="py-2 px-3 text-right">Advance Paid (−)</th>
                      <th className="py-2 px-3 text-right">Remaining</th>
                      <th className="py-2 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-50">
                    {staff.map(m => {
                      const stl = settlementOf(m);
                      return (
                        <tr key={m.id}>
                          <td className="py-2 px-3 font-semibold text-luxury-brown-900">{m.name}</td>
                          <td className="py-2 px-3 text-right font-mono">₹{stl.payable.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono text-rose-700">{stl.advance > 0 ? `−₹${stl.advance.toLocaleString('en-IN')}` : '₹0'}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-indigo-800">₹{stl.remaining.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-center font-mono text-[10px]">{getPayStatus(m)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-luxury-brown-200 font-bold">
                    <tr>
                      <td className="py-2 px-3">Total</td>
                      <td className="py-2 px-3 text-right font-mono">₹{totalMonthlyPayroll.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3 text-right font-mono text-rose-700">−₹{totalAdvancePaid.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3 text-right font-mono text-indigo-800">₹{totalRemaining.toLocaleString('en-IN')}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
