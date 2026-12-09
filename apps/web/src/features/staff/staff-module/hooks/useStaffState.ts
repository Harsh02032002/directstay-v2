import React, { useState } from 'react';
import { HybridSplitRow, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { PaymentMethod, StaffMemberRecord } from '@directstay/shared/types/hub';
import { DEFAULT_RBAC_MATRIX, PermissionRule, RbacMatrix, useRbacMatrix } from '../../../../app/rbacPermissions';
import type { StaffModuleProps, PayrollAdjustment } from '../shared';
import { SUB_TABS } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useStaffState({
  activeSubTab,
  onSubTabChange,
  staff,
  hotelName = 'Grand Pavilion Hotel',
  onAddStaff,
  onUpdateStaffMember,
  onDeleteStaffMember,
  onSaveRbacMatrix,
  onDisburseSalary,
}: StaffModuleProps): any {
  const currentTab =
    activeSubTab === 'dashboard' || !SUB_TABS.some((t) => t.id === activeSubTab)
      ? 'directory'
      : activeSubTab;

  // Sub-Tab 1: Roster & Onboarding form state
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffMemberRecord['role']>('Receptionist');
  const [department, setDepartment] = useState<StaffMemberRecord['department']>('Front Office');
  const [shift, setShift] = useState('Morning (7AM–3PM)');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [salary, setSalary] = useState(22000);
  const [customUsername, setCustomUsername] = useState('');
  const [customPassword, setCustomPassword] = useState('');
  const [autoShareWhatsapp, setAutoShareWhatsapp] = useState(true);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Sub-Tab 2: RBAC Matrix state (persisted globally & synced to Sidebar + Modules)
  const [selectedRoleForRbac, setSelectedRoleForRbac] = useState<string>('Receptionist');
  const [rbacMatrix, setRbacMatrix] = useRbacMatrix();

  // Sub-Tab 3: Monthly Payroll & KPIs state
  const [payrollMonth, setPayrollMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [payrollAdjustments, setPayrollAdjustments] = useState<Record<string, PayrollAdjustment>>({});
  const [salaryPaymentMode, setSalaryPaymentMode] = useState<PaymentMethod>('UPI');
  const [isSalaryHybrid, setIsSalaryHybrid] = useState(false);
  const [salaryHybridRows, setSalaryHybridRows] = useState<HybridSplitRow[]>(() =>
    createInitialHybridRows(0, ['UPI', 'Cash', 'Bank Transfer'])
  );

  // Helper to open WhatsApp with pre-filled Login ID & Password on the staff member's phone number
  const handleShareCredentialsOnWhatsApp = (member: {
    id?: string;
    name: string;
    role: string;
    department: string;
    shift: string;
    mobile: string;
    username: string;
    password?: string;
  }) => {
    let rawPhone = (member.mobile || '').replace(/\D/g, '');
    if (!rawPhone || rawPhone.length < 10) {
      const entered = window.prompt(
        `Enter 10-digit WhatsApp mobile number for ${member.name}:`,
        member.mobile || ''
      );
      if (!entered) return;
      rawPhone = entered.replace(/\D/g, '');
      if (member.id && onUpdateStaffMember && rawPhone.length >= 10) {
        onUpdateStaffMember(member.id, { mobile: rawPhone.slice(-10) });
      }
    }
    if (!rawPhone) return;

    const formattedPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const loginUrl = `${window.location.origin}/admin`;
    const staffPassword =
      member.password || `${member.name.trim().split(' ')[0] || 'Staff'}@123`;

    const messageText = [
      `🏨 *${hotelName} — Staff PMS Login Credentials*`,
      ``,
      `Hello *${member.name}*,`,
      `Your Hotel PMS Staff Portal account is active. Please use the login details below:`,
      ``,
      `🔹 *Role*: ${member.role} (${member.department})`,
      `🔹 *Shift*: ${member.shift}`,
      `🌐 *Portal Link*: ${loginUrl}`,
      `👤 *Login Username*: ${member.username}`,
      `🔑 *Password*: ${staffPassword}`,
      ``,
      `Please keep your login credentials confidential.`,
    ].join('\n');

    const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setActionBanner(
      `Opened WhatsApp chat for ${member.name} (+${formattedPhone}) with pre-filled Login ID & Password.`
    );
  };


  const derivedUsername =
    customUsername.trim() || name.trim().toLowerCase().replace(/\s+/g, '.') || 'staff.user';
  const derivedPassword =
    customPassword.trim() ||
    (name.trim() ? `${name.trim().split(' ')[0]}@123` : 'Staff@123');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newMemberPayload: Omit<StaffMemberRecord, 'id'> = {
      name: name.trim(),
      role,
      department,
      mobile: mobile.trim(),
      email: email.trim() || undefined,
      username: derivedUsername,
      password: derivedPassword,
      shift,
      salary,
      joiningDate: getTodayIst(),
      status: 'Active',
      checkInsHandled: 0,
      roomsCleaned: 0,
    };
    onAddStaff(newMemberPayload);
    setActionBanner(
      `Added staff member ${name.trim()} (Login: ${derivedUsername} / Pass: ${derivedPassword}).`
    );

    if (autoShareWhatsapp && mobile.trim()) {
      handleShareCredentialsOnWhatsApp(newMemberPayload);
    }

    setName('');
    setMobile('');
    setEmail('');
    setCustomUsername('');
    setCustomPassword('');
  };

  const handleTogglePermission = (
    roleName: string,
    modId: string,
    field: keyof PermissionRule
  ) => {
    const rolePerms = rbacMatrix[roleName] || DEFAULT_RBAC_MATRIX[roleName] || DEFAULT_RBAC_MATRIX.Receptionist;
    const currentMod = rolePerms[modId] || {
      view: false,
      createEdit: false,
      deleteCancel: false,
      approveExport: false,
    };
    const nextValue = !currentMod[field];
    const updatedMod: PermissionRule = {
      ...currentMod,
      [field]: nextValue,
    };
    // If view is unchecked, also uncheck action permissions; if an action is checked, ensure view is true
    if (field === 'view' && !nextValue) {
      updatedMod.createEdit = false;
      updatedMod.deleteCancel = false;
      updatedMod.approveExport = false;
    } else if (field !== 'view' && nextValue) {
      updatedMod.view = true;
    }

    const nextMatrix: RbacMatrix = {
      ...rbacMatrix,
      [roleName]: {
        ...rolePerms,
        [modId]: updatedMod,
      },
    };
    setRbacMatrix(nextMatrix);
    if (onSaveRbacMatrix) {
      onSaveRbacMatrix(nextMatrix);
    }
  };


  const getAdjustment = (staffId: string): PayrollAdjustment => {
    const key = `${staffId}_${payrollMonth}`;
    return (
      payrollAdjustments[key] || {
        incentive: 0,
        deduction: 0,
        paidStatus: 'Pending',
      }
    );
  };

  const updateAdjustment = (staffId: string, patch: Partial<PayrollAdjustment>) => {
    const key = `${staffId}_${payrollMonth}`;
    setPayrollAdjustments((prev) => ({
      ...prev,
      [key]: {
        ...getAdjustment(staffId),
        ...patch,
      },
    }));
  };

  const totalBasePayroll = staff.reduce((s, m) => s + (Number(m.salary) || 0), 0);
  const totalNetPayroll = staff.reduce((s, m) => {
    const adj = getAdjustment(m.id);
    return s + Math.max(0, (Number(m.salary) || 0) + adj.incentive - adj.deduction);
  }, 0);

  return {
    activeSubTab,
    onSubTabChange,
    staff,
    hotelName,
    onAddStaff,
    onUpdateStaffMember,
    onDeleteStaffMember,
    onSaveRbacMatrix,
    onDisburseSalary,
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
    payrollMonth,
    setPayrollMonth,
    payrollAdjustments,
    setPayrollAdjustments,
    salaryPaymentMode,
    setSalaryPaymentMode,
    isSalaryHybrid,
    setIsSalaryHybrid,
    salaryHybridRows,
    setSalaryHybridRows,
    handleShareCredentialsOnWhatsApp,
    derivedUsername,
    derivedPassword,
    handleCreate,
    handleTogglePermission,
    getAdjustment,
    updateAdjustment,
    totalBasePayroll,
    totalNetPayroll,
  };
}
