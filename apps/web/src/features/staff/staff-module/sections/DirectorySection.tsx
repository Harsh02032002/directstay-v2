import React from 'react';
import { Users, ShieldCheck, CheckCircle2, Trash2, Save, MessageCircle, KeyRound } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { PMS_MODULES_LIST } from '../../../../app/rbacPermissions';
import { SUB_TABS } from '../shared';
import { useStaffModule } from '../context';

export const DirectorySection: React.FC = () => {
  const {
    onSubTabChange,
    staff,
    onUpdateStaffMember,
    onDeleteStaffMember,
    onSaveRbacMatrix,
    currentTab,
    name,
    setName,
    role,
    setRole,
    department,
    setDepartment,
    shift,
    setShift,
    mobile,
    setMobile,
    email,
    setEmail,
    salary,
    setSalary,
    customUsername,
    setCustomUsername,
    customPassword,
    setCustomPassword,
    autoShareWhatsapp,
    setAutoShareWhatsapp,
    actionBanner,
    setActionBanner,
    selectedRoleForRbac,
    setSelectedRoleForRbac,
    rbacMatrix,
    setRbacMatrix,
    handleShareCredentialsOnWhatsApp,
    derivedUsername,
    derivedPassword,
    handleCreate,
    handleTogglePermission,
    totalBasePayroll,
  } = useStaffModule();
  return (
    <>
{/* Header & Sub-Tab Navigation */}
<div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              Staff Workspace, Shifts & RBAC Control
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Employee Roster, Shift Allocation, Role-Based Access Permissions & Monthly Salary Payroll
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 text-[11px] sm:text-xs w-full md:w-auto">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-center">
              Active On-Duty: {staff.filter((s) => s.status === 'Active').length} Staff
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-center truncate">
              Payroll: {formatCurrency(totalBasePayroll)}
            </span>
          </div>
        </div>

        {/* Sub-Tab Navigation Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSubTabChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {actionBanner && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs text-emerald-900 font-bold">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {actionBanner}
            </span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="text-emerald-700 hover:underline text-[11px] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
{/* ===================================================================== */}
{/* TAB 1: STAFF ROSTER & SHIFTS (`directory`)                            */}
{/* ===================================================================== */}
{currentTab === 'directory' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreate}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
          >
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-500" />
              Onboard Hotel Staff Member
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rohit Meena"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                  >
                    <option value="Receptionist">Receptionist</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Manager">Manager</option>
                    <option value="Accounts">Accounts</option>
                    <option value="Kitchen Chef">Kitchen Chef</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                  >
                    <option value="Front Office">Front Office</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="F&B Kitchen">F&B Kitchen</option>
                    <option value="Accounts">Accounts</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Assigned Shift</label>
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  <option value="Morning (7AM–3PM)">Morning (7AM–3PM)</option>
                  <option value="Evening (3PM–11PM)">Evening (3PM–11PM)</option>
                  <option value="Night (11PM–7AM)">Night (11PM–7AM)</option>
                  <option value="General (9AM–6PM)">General (9AM–6PM)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    WhatsApp Mobile *
                  </label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="9829044556"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  Staff Email <span className="text-slate-400 font-normal">(for Login Credentials, Payslip &amp; Password OTP)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@hotel.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>

              {/* Portal Login Username & Password */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-amber-600" />
                  Staff Portal Login Credentials
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      Login Username
                    </label>
                    <input
                      type="text"
                      value={customUsername}
                      onChange={(e) => setCustomUsername(e.target.value)}
                      placeholder={derivedUsername}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      Login Password
                    </label>
                    <input
                      type="text"
                      value={customPassword}
                      onChange={(e) => setCustomPassword(e.target.value)}
                      placeholder={derivedPassword}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono font-bold text-xs"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoShareWhatsapp}
                    onChange={(e) => setAutoShareWhatsapp(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-600 rounded"
                  />
                  <span className="text-[11px] font-bold text-emerald-800">
                    Auto-open WhatsApp with Login ID & Password on save
                  </span>
                </label>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              + Add Staff & Issue Login
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Login ID & Pass</th>
                    <th className="py-3 px-4">Role & Dept</th>
                    <th className="py-3 px-4">Shift Allocation</th>
                    <th className="py-3 px-4">Salary</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">WhatsApp & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((m) => {
                    const staffPass =
                      m.password || `${m.name.trim().split(' ')[0] || 'Staff'}@123`;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{m.name}</div>
                          <div className="text-[10px] text-slate-500">
                            +91 {m.mobile || 'No Phone'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-800 text-[11px]">
                            👤 @{m.username}
                          </div>
                          <div className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded inline-flex items-center gap-1 mt-0.5">
                            🔑 {staffPass}
                            {onUpdateStaffMember && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextPass = window.prompt(
                                    `Set new login password for ${m.name} (@${m.username}):`,
                                    staffPass
                                  );
                                  if (nextPass && nextPass.trim()) {
                                    onUpdateStaffMember(m.id, { password: nextPass.trim() });
                                    setActionBanner(
                                      `Updated password for ${m.name} (@${m.username}).`
                                    );
                                  }
                                }}
                                className="text-[9px] text-blue-700 hover:underline ml-1 cursor-pointer"
                                title="Change Password"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{m.role}</div>
                          <div className="text-[10px] text-slate-500">{m.department}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={m.shift}
                            onChange={(e) => {
                              if (onUpdateStaffMember) {
                                onUpdateStaffMember(m.id, { shift: e.target.value });
                                setActionBanner(
                                  `Updated shift for ${m.name} to ${e.target.value}.`
                                );
                              }
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-[11px]"
                          >
                            <option value="Morning">Morning</option>
                            <option value="Morning (7AM–3PM)">Morning (7AM–3PM)</option>
                            <option value="Evening (3PM–11PM)">Evening (3PM–11PM)</option>
                            <option value="Night (11PM–7AM)">Night (11PM–7AM)</option>
                            <option value="General (9AM–6PM)">General (9AM–6PM)</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 font-extrabold">{formatCurrency(m.salary)}</td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = m.status === 'Active' ? 'On Leave' : 'Active';
                              if (onUpdateStaffMember) {
                                onUpdateStaffMember(m.id, { status: nextStatus });
                                setActionBanner(`${m.name} marked as ${nextStatus}.`);
                              }
                            }}
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] cursor-pointer ${
                              m.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {m.status}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleShareCredentialsOnWhatsApp({
                                  ...m,
                                  password: staffPass,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] inline-flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                              title={`Send Login ID & Password to +91 ${m.mobile} on WhatsApp`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp Login</span>
                            </button>
                            {onDeleteStaffMember && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Remove ${m.name} from staff roster?`)) {
                                    onDeleteStaffMember(m.id);
                                    setActionBanner(`Removed ${m.name} from staff roster.`);
                                  }
                                }}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                title="Delete Staff"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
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
{/* ===================================================================== */}
{/* TAB 2: RBAC MODULE PERMISSIONS (`roles`)                              */}
{/* ===================================================================== */}
{currentTab === 'roles' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-500" />
                Role-Based Access Control (RBAC) & Module Permission Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Configure granular View, Create/Edit, Delete/Cancel, and Export privileges for each hotel designation
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['Receptionist', 'Housekeeping', 'Manager', 'Accounts', 'Kitchen Chef'] as const).map(
                (rName) => (
                  <button
                    key={rName}
                    type="button"
                    onClick={() => setSelectedRoleForRbac(rName)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selectedRoleForRbac === rName
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {rName}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => {
                  setRbacMatrix(rbacMatrix);
                  if (onSaveRbacMatrix) {
                    onSaveRbacMatrix(rbacMatrix);
                  }
                  setActionBanner(
                    `Saved & applied RBAC Module Permissions for ${selectedRoleForRbac} role across Sidebar & all PMS Modules.`
                  );
                }}
                className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Role Policy
              </button>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3.5 px-5">PMS Module / Workspace</th>
                  <th className="py-3.5 px-4 text-center">View Module</th>
                  <th className="py-3.5 px-4 text-center">Create & Edit</th>
                  <th className="py-3.5 px-4 text-center">Cancel / Delete</th>
                  <th className="py-3.5 px-4 text-center">Approve & CSV Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PMS_MODULES_LIST.map((mod) => {
                  const rule = rbacMatrix[selectedRoleForRbac]?.[mod.id] || {
                    view: false,
                    createEdit: false,
                    deleteCancel: false,
                    approveExport: false,
                  };
                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5 font-bold text-slate-900">{mod.name}</td>
                      {(['view', 'createEdit', 'deleteCancel', 'approveExport'] as const).map(
                        (field) => (
                          <td key={field} className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={rule[field]}
                              onChange={() =>
                                handleTogglePermission(selectedRoleForRbac, mod.id, field)
                              }
                              className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                            />
                          </td>
                        )
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* ===================================================================== */}
{/* TAB 4: MONTHLY PAYROLL & KPIs (`payroll`)                             */}
{/* ===================================================================== */}
    </>
  );
};
