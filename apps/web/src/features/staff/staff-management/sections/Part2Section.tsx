import React from 'react';
import { Department, StaffStatus } from '@directstay/shared/types/pms';
import { UserPlus, Key, Eye, EyeOff, Share2, Sparkles, X, Clock } from 'lucide-react';
import { deriveAllowedSidebarTabsFromRolePerm } from '../../hrm/RolePermissionsView';
import { PMS_MODULES_CATALOG, getDefaultModulesForRole } from '../shared';
import { useStaffManagement } from '../context';

export const Part2Section: React.FC = () => {
  const {
    staff,
    rolePermissions,
    WEEK_DAYS,
    isAddingStaff,
    setIsAddingStaff,
    employeeIdInput,
    setEmployeeIdInput,
    name,
    setName,
    emailInput,
    setEmailInput,
    mobile,
    setMobile,
    address,
    setAddress,
    department,
    setDepartment,
    designation,
    setDesignation,
    joiningDateInput,
    setJoiningDateInput,
    employmentStatus,
    setEmploymentStatus,
    shiftStartTime,
    setShiftStartTime,
    shiftEndTime,
    setShiftEndTime,
    workingHours,
    setWorkingHours,
    workingDays,
    setWorkingDays,
    salaryInput,
    setSalaryInput,
    selectedRole,
    setSelectedRole,
    allowedModules,
    setAllowedModules,
    username,
    setUsername,
    password,
    setPassword,
    showFormPassword,
    setShowFormPassword,
    calcHoursFromShift,
    editingStaffId,
    setEditingStaffId,
    handleAutoGenerateCredentials,
    saveStaffRecord,
    handleAddStaffSubmit,
    deptFilter,
    setDeptFilter,
  } = useStaffManagement();
  return (
    <>
<div className="flex flex-wrap justify-between items-center gap-2.5 bg-white border rounded-xl p-4 shadow-3xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold font-mono text-luxury-brown-500 uppercase">Filter Department:</span>
              <select 
                value={deptFilter} 
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3.5 py-1 border rounded-lg bg-luxury-beige-50/50 text-xs text-luxury-brown-900 focus:outline-none"
              >
                <option value="All">All Departments</option>
                <option value="Admin">Admin</option>
                <option value="Reception">Reception</option>
                <option value="Housekeeping">Housekeeping</option>
                <option value="Accounts">Accounts</option>
                <option value="Manager">Manager</option>
              </select>
            </div>
            
            <button
              onClick={() => {
                if (isAddingStaff) {
                  setIsAddingStaff(false);
                  setEditingStaffId(null);
                } else {
                  setEditingStaffId(null);
                  setName('');
                  setMobile('');
                  setAddress('');
                  setDepartment('Reception');
                  setDesignation('');
                  setSelectedRole('Receptionist');
                  setAllowedModules(getDefaultModulesForRole('Receptionist'));
                  setUsername('');
                  setPassword('');
                  setIsAddingStaff(true);
                }
              }}
              className="px-3.5 py-1.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-lg shadow-sm flex items-center gap-1"
            >
              <UserPlus className="w-4 h-4" /> {isAddingStaff ? 'Close Form' : 'Register New Staff'}
            </button>
          </div>
{/* Add / Edit Staff Modal block */}
{isAddingStaff && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto no-print">
              <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl my-8 overflow-hidden animate-fade-in">
                <div className="bg-luxury-brown-950 text-white p-5 flex items-center justify-between">
                  <h2 className="font-serif font-bold text-base text-luxury-gold-400 flex items-center gap-2">
                    <UserPlus className="w-4 h-4" />
                    {editingStaffId ? 'Update Staff Portfolio' : 'Register New Staff Portfolio'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingStaff(false);
                      setEditingStaffId(null);
                    }}
                    className="text-luxury-brown-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <form onSubmit={handleAddStaffSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Complete Name *</label>
                  <input
                    type="text" required
                    placeholder="e.g. Ram Kumar"
                    value={name} onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-sans text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Employee ID</label>
                  <input
                    type="text"
                    placeholder={`e.g. EMP-${staff.length + 101}`}
                    value={employeeIdInput} onChange={(e) => setEmployeeIdInput(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. ram@hotel.com"
                    value={emailInput} onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-sans text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Mobile Number *</label>
                  <input
                    type="text" required
                    placeholder="e.g. 98612XXXXX"
                    value={mobile} onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-sans text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Joining Date *</label>
                  <input
                    type="date" required
                    value={joiningDateInput} onChange={(e) => setJoiningDateInput(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Employment Status *</label>
                  <select
                    value={employmentStatus} onChange={(e) => setEmploymentStatus(e.target.value as StaffStatus)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 text-sm font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Department *</label>
                  <select
                    value={department} onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 text-sm"
                  >
                    <option value="Reception">Reception Desk</option>
                    <option value="Housekeeping">Housekeeping Operations</option>
                    <option value="Accounts">Accounts & Cashiering</option>
                    <option value="Manager">Management Office</option>
                    <option value="Kitchen">Food & Beverage (Kitchen)</option>
                    <option value="Security">Security Patrol</option>
                    <option value="Maintenance">Engineering & Maintenance</option>
                    <option value="Other">Other Ancillary Services</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">System Security Role *</label>
                  <select
                    value={selectedRole} onChange={(e) => {
                      const rName = e.target.value;
                      setSelectedRole(rName);
                      const rp = rolePermissions.find((item) => item.roleName === rName);
                      {
                        const roleTabs = rp ? deriveAllowedSidebarTabsFromRolePerm(rp) : [];
                        setAllowedModules(
                          roleTabs.length > 0
                            ? roleTabs.filter((id) => PMS_MODULES_CATALOG.some((m) => m.id === id))
                            : getDefaultModulesForRole(rName)
                        );
                      }
                      // Auto department selection helper based on role templates
                      if (rName === 'Manager') setDepartment('Manager');
                      else if (rName === 'Receptionist' || rName === 'Cashier') setDepartment('Reception');
                      else if (rName === 'Accountant') setDepartment('Accounts');
                      else if (rName === 'Housekeeping') setDepartment('Housekeeping');
                      else if (rName === 'Kitchen') setDepartment('Kitchen');
                      else if (rName === 'Security') setDepartment('Security');
                      else if (rName === 'Maintenance') setDepartment('Maintenance');
                    }}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 text-sm font-semibold text-luxury-gold-700"
                  >
                    {rolePermissions.map(rp => (
                      <option key={rp.id} value={rp.roleName}>{rp.roleName}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Designation / Title *</label>
                  <input
                    type="text" required
                    placeholder="e.g. Senior Reception Supervisor"
                    value={designation} onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-sans text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase">Monthly Salary (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    placeholder="15000"
                    value={salaryInput}
                    onChange={(e) => setSalaryInput(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 font-mono font-bold text-sm"
                  />
                </div>

                {/* WORK TIMING & SHIFT SCHEDULE */}
                <div className="col-span-1 md:col-span-2 bg-amber-50/50 border border-amber-200/80 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                    <span className="text-xs font-serif font-bold text-luxury-brown-950 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-luxury-gold-600" /> Work Timing &amp; Weekly Duty Schedule
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-amber-300 text-amber-900">
                      {shiftStartTime} – {shiftEndTime} ({workingHours} hrs/day)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">Shift Start Time *</label>
                      <input
                        type="time"
                        required
                        value={shiftStartTime}
                        onChange={(e) => {
                          const next = e.target.value;
                          setShiftStartTime(next);
                          setWorkingHours(calcHoursFromShift(next, shiftEndTime));
                        }}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950 font-mono text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">Shift End Time *</label>
                      <input
                        type="time"
                        required
                        value={shiftEndTime}
                        onChange={(e) => {
                          const next = e.target.value;
                          setShiftEndTime(next);
                          setWorkingHours(calcHoursFromShift(shiftStartTime, next));
                        }}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950 font-mono text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">Working Hours / Day</label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        step={0.5}
                        value={workingHours}
                        onChange={(e) => setWorkingHours(Math.max(1, Math.min(24, Number(e.target.value) || 8)))}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white text-luxury-brown-950 font-mono font-bold text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">Working Days</label>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEK_DAYS.map((day) => {
                        const selected = workingDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setWorkingDays((prev) =>
                                prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              selected
                                ? 'bg-luxury-brown-950 text-luxury-gold-400 border-luxury-brown-950'
                                : 'bg-white text-luxury-brown-600 border-luxury-brown-200 hover:bg-luxury-beige-50'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <div className="col-span-2 bg-luxury-beige-50/70 border border-luxury-gold-500/30 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-luxury-brown-200/60 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-luxury-gold-600" />
                      <span className="text-xs font-serif font-bold text-luxury-brown-950">
                        Staff Portal Login ID & Password Setup
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoGenerateCredentials}
                      className="px-2.5 py-1 rounded-lg bg-luxury-brown-950 hover:bg-luxury-brown-800 text-luxury-gold-400 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-Generate ID & Pass
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">Staff Login ID (Username) *</label>
                      <input
                        type="text" required
                        placeholder="e.g. ram_reception"
                        value={username} onChange={(e) => setUsername(e.target.value)}
                        className="w-full px-3 py-2 border border-luxury-brown-300 rounded-lg bg-white text-luxury-brown-950 text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-luxury-brown-700 block uppercase">
                        {editingStaffId ? 'Login Password (View / Reset) *' : 'Staff Login Password *'}
                      </label>
                      <div className="relative flex items-center">
                        <input
                          type={showFormPassword ? 'text' : 'password'}
                          required={!editingStaffId}
                          placeholder={editingStaffId ? 'Enter new password to change' : 'e.g. Ram@2026'}
                          value={password} onChange={(e) => setPassword(e.target.value)}
                          className="w-full pl-3 pr-9 py-2 border border-luxury-brown-300 rounded-lg bg-white text-luxury-brown-950 text-sm font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => setShowFormPassword(v => !v)}
                          className="absolute right-2.5 text-luxury-brown-500 hover:text-luxury-brown-900 cursor-pointer"
                          title={showFormPassword ? 'Hide Password' : 'Show Password'}
                        >
                          {showFormPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* MODULE ACCESS CONTROL CHECKBOXES */}
              <div className="space-y-2.5 pt-2 border-t border-luxury-brown-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-luxury-brown-800 block uppercase font-mono">
                      Allowed PMS Modules (Select Module Access) *
                    </label>
                    <span className="text-[11px] text-luxury-brown-500">
                      Choose which sidebar modules this staff member can access ({allowedModules.length} of {PMS_MODULES_CATALOG.length} selected)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <button
                      type="button"
                      onClick={() => setAllowedModules(PMS_MODULES_CATALOG.map(m => m.id))}
                      className="px-2.5 py-1 rounded-lg bg-luxury-beige-100 hover:bg-luxury-gold-500/20 text-luxury-brown-900 font-bold cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      title="Modules this role has in Staff Roles & RBAC"
                      onClick={() => {
                        const rp = rolePermissions.find(
                          (item: any) => String(item.roleName || '').trim().toLowerCase() === String(selectedRole || '').trim().toLowerCase()
                        );
                        const roleTabs = rp
                          ? deriveAllowedSidebarTabsFromRolePerm(rp).filter((id) => PMS_MODULES_CATALOG.some((m) => m.id === id))
                          : [];
                        setAllowedModules(roleTabs.length > 0 ? roleTabs : getDefaultModulesForRole(selectedRole));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-700 font-semibold cursor-pointer"
                    >
                      Role Default
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllowedModules([])}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PMS_MODULES_CATALOG.map((mod) => {
                    const isChecked = allowedModules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-emerald-50/60 border-emerald-300 text-luxury-brown-950'
                            : 'bg-luxury-beige-50/40 border-luxury-brown-200/60 text-luxury-brown-600 hover:bg-luxury-beige-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAllowedModules((prev) =>
                                prev.includes(mod.id) ? prev : [...prev, mod.id]
                              );
                            } else {
                              setAllowedModules((prev) => prev.filter((id) => id !== mod.id));
                            }
                          }}
                          className="mt-0.5 rounded border-luxury-brown-300 text-emerald-600 focus:ring-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-tight">{mod.label}</div>
                          <div className="text-[10px] text-luxury-brown-500 leading-snug mt-0.5">
                            {mod.desc}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <label className="text-[10px] font-bold text-luxury-brown-600 block uppercase font-mono">Permanent Home Address</label>
                <textarea
                  placeholder="e.g. Plot No 12, Berhampur City"
                  value={address} onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg bg-white text-luxury-brown-950 text-sm h-16"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 text-xs pt-2 border-t border-luxury-brown-100">
                <button 
                  type="button" 
                  onClick={() => {
                    setIsAddingStaff(false);
                    setEditingStaffId(null);
                  }} 
                  className="px-4 py-2 border rounded-lg hover:bg-luxury-beige-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-luxury-brown-950 text-white hover:bg-luxury-brown-900 rounded-lg font-bold cursor-pointer"
                >
                  {editingStaffId ? 'Update Staff Record' : 'Save Staff Record'}
                </button>
                <button 
                  type="button"
                  onClick={() => saveStaffRecord(true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{editingStaffId ? 'Update & Send ID/Pass on WhatsApp' : 'Save & Send ID/Pass on WhatsApp'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* Post-Save / Share Staff Credentials Modal */}
    </>
  );
};
