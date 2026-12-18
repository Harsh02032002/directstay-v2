import React from 'react';
import { Staff } from '@directstay/shared/types/pms';
import { useStaffManagement } from '../context';
import { computeMonthlySalary } from '@directstay/shared/lib/staffSalary';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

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
  } = useStaffManagement();
  return (
    <>
{/* --- RENDER TAB 2: MONTHLY SALARY & PAYROLL --- */}
{(internalSubTab === 'payroll' || internalSubTab === 'salary') && (() => {
        const getSalary = (m: Staff) => Number(m.salary ?? 15000) || 0;
        const getPayStatus = (m: Staff): 'Paid' | 'Pending' => m.salaryStatus === 'Paid' ? 'Paid' : 'Pending';
        const filteredSalaryStaff = staff.filter(m => salaryFilter === 'All' ? true : getPayStatus(m) === salaryFilter);
        const todayIst = getTodayIst();
        const breakdownOf = (m: Staff) =>
          computeMonthlySalary({ salary: getSalary(m), month: salaryMonth, today: todayIst, attendanceLog: m.attendanceLog, joiningDate: m.joiningDate || m.joinDate });
        const totalMonthlyPayroll = staff.reduce((sum, m) => sum + breakdownOf(m).payable, 0);
        const totalPaidPayroll = staff.filter(m => getPayStatus(m) === 'Paid').reduce((sum, m) => sum + breakdownOf(m).payable, 0);
        const totalPendingPayroll = Math.max(0, totalMonthlyPayroll - totalPaidPayroll);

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
            onUpdateAuditLogs('Staff Salary Updated', `${member.name} salary ₹${bd.payable.toLocaleString('en-IN')} (base ₹${getSalary(member)}, ${bd.leaveDays} leave day(s), adjustment ₹${bd.leaveAdjustment}) marked ${nextSt} for ${salaryMonth}.`);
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
                <p className="text-[11px] text-luxury-brown-600 mt-1">
                  Rule: 4 paid leaves a month. Each unused leave is paid extra (salary ÷ 30 per day); each leave above 4 is cut.
                  Days without attendance count as absent; Half Day counts as half.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-brown-500">Total Staff</span>
                <p className="text-2xl font-serif font-bold text-luxury-brown-950 mt-1">{staff.length}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-luxury-gold-300 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-luxury-gold-700">Total Payable ({salaryMonth})</span>
                <p className="text-2xl font-mono font-bold text-luxury-brown-950 mt-1">₹{totalMonthlyPayroll.toLocaleString('en-IN')}</p>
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
                      <th className="py-3.5 px-4">Leave Adjustment</th>
                      <th className="py-3.5 px-4">Payable</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {filteredSalaryStaff.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-luxury-brown-400 font-mono font-bold">
                          No staff salary records match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredSalaryStaff.map(member => {
                        const sal = getSalary(member);
                        const st = getPayStatus(member);
                        const bd = breakdownOf(member);
                        return (
                          <tr key={member.id} className="hover:bg-luxury-beige-50/50 transition-colors">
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
                            <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap">
                              <span className={bd.leaveAdjustment > 0 ? 'text-emerald-700' : bd.leaveAdjustment < 0 ? 'text-rose-700' : 'text-luxury-brown-500'}>
                                {bd.leaveAdjustment > 0 ? '+' : bd.leaveAdjustment < 0 ? '−' : ''}₹{Math.abs(bd.leaveAdjustment).toLocaleString('en-IN')}
                              </span>
                              <div className="text-[10px] font-sans font-normal text-luxury-brown-500">
                                {bd.countedDays === 0 ? (bd.basePay === 0 && sal > 0 ? 'not joined yet' : 'month not started') : bd.leaveAdjustmentDays > 0 ? `${bd.leaveAdjustmentDays} unused leave paid` : bd.leaveAdjustmentDays < 0 ? `${-bd.leaveAdjustmentDays} extra leave cut` : '4 leaves used'}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-extrabold text-luxury-brown-950 whitespace-nowrap">
                              ₹{bd.payable.toLocaleString('en-IN')}
                              {bd.basePay !== sal && bd.basePay > 0 ? <div className="text-[10px] font-sans font-normal text-luxury-brown-500">joined mid-month</div> : null}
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
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
