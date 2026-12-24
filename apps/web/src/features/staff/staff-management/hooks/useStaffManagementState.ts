import React, { useState, useEffect } from 'react';
import { Staff, Department, StaffStatus, RolePermission } from '@directstay/shared/types/pms';
import { sha256 } from '@directstay/shared/lib/crypto';
import { showToast } from '@directstay/shared/lib/toast';
import type { StaffManagementViewProps, InventoryItem } from '../shared';
import { DEFAULT_ROLES_TEMPLATES, PMS_MODULES_CATALOG, getDefaultModulesForRole } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useStaffManagementState({
  staff,
  currentRole,
  loggedInUser = '',
  hotelId = 'hotel-1',
  rolePermissions,
  leaveRequests = [],
  hotelName = 'Grand Pavilion Hotel',
  activeSubTab = 'directory',
  onSelectSubTab,
  onUpdateStaff,
  onUpdateRolePermissions,
  onUpdateLeaveRequests,
  onUpdateAuditLogs,
  checkins = [],
  bookings = [],
  rooms = [],
  invoices = [],
  attendanceMode = 'punch',
  salaryRule = 'paid-leaves',
}: StaffManagementViewProps): any {
  const [internalSubTab, setInternalSubTab] = useState<string>(() => {
    if (activeSubTab) return activeSubTab;
    return 'directory';
  });
  const [salaryFilter, setSalaryFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [salaryMonth, setSalaryMonth] = useState(() => new Date().toISOString().substring(0, 7));

  useEffect(() => {
    if (activeSubTab) {
      setInternalSubTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleSubTabChange = (t: string) => {
    setInternalSubTab(t);
    if (onSelectSubTab) {
      onSelectSubTab(t);
    }
  };
  
  // New Staff Local Form States
  const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [name, setName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [department, setDepartment] = useState<Department>('Reception');
  const [designation, setDesignation] = useState('');
  const [joiningDateInput, setJoiningDateInput] = useState(() => getTodayIst());
  const [employmentStatus, setEmploymentStatus] = useState<StaffStatus>('Active');
  const [shiftStartTime, setShiftStartTime] = useState('09:00');
  const [shiftEndTime, setShiftEndTime] = useState('18:00');
  const [workingHours, setWorkingHours] = useState<number>(9);
  const [workingDays, setWorkingDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [salaryInput, setSalaryInput] = useState<number>(15000);
  const [selectedRole, setSelectedRole] = useState('Receptionist');
  const [allowedModules, setAllowedModules] = useState<string[]>(() => getDefaultModulesForRole('Receptionist'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(true);
  const [revealedCardPasswords, setRevealedCardPasswords] = useState<Record<string, boolean>>({});
  const [credentialModalStaff, setCredentialModalStaff] = useState<Staff | null>(null);

  const calcHoursFromShift = (start: string, end: string): number => {
    const [sh, sm] = String(start || '09:00').split(':').map(Number);
    const [eh, em] = String(end || '18:00').split(':').map(Number);
    if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 8;
    let diffMins = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMins <= 0) diffMins += 24 * 60; // overnight shift support
    return Math.round((diffMins / 60) * 10) / 10;
  };

  // Edit Local Selected State
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);

  // Role Permission configuration states
  const [newRoleName, setNewRoleName] = useState('');
  const [selectedConfigRoleName, setSelectedConfigRoleName] = useState('Receptionist');

  // Auto-initialize role permissions if empty for tenant
  useEffect(() => {
    if (rolePermissions.length === 0) {
      const initialPerms: RolePermission[] = DEFAULT_ROLES_TEMPLATES.map((tpl, index) => ({
        id: `perm-${Date.now()}-${index}`,
        hotelId: '', // mapped on parent save
        roleName: tpl.roleName,
        isCustom: false,
        canManageBookings: tpl.canManageBookings,
        canManageRooms: tpl.canManageRooms,
        canManageStaff: tpl.canManageStaff,
        canManageExpenses: tpl.canManageExpenses,
        canManageHandovers: tpl.canManageHandovers,
        canViewReports: tpl.canViewReports,
        canManageOta: tpl.canManageOta,
        canManagePolicies: tpl.canManagePolicies
      }));
      onUpdateRolePermissions(initialPerms);
    }
  }, [rolePermissions, onUpdateRolePermissions]);

  // Local Inventory State (starts empty)
  const [inventory, setInventory] = useState<InventoryItem[]>([]);

  const [replenishId, setReplenishId] = useState('');
  const [replenishQty, setReplenishQty] = useState(20);
  const [successMsg, setSuccessMsg] = useState('');

  const handleOpenEditStaff = (member: Staff) => {
    setEditingStaffId(member.id);
    setEmployeeIdInput(member.employeeId || '');
    setName(member.name);
    setEmailInput(member.email || '');
    setMobile(member.mobile);
    setAddress(member.address || '');
    setDepartment(member.department);
    setDesignation(member.designation);
    setJoiningDateInput(member.joiningDate || member.joinDate || getTodayIst());
    setEmploymentStatus(member.status || 'Active');
    setShiftStartTime(member.shiftStartTime || '09:00');
    setShiftEndTime(member.shiftEndTime || '18:00');
    setWorkingHours(member.workingHours ?? calcHoursFromShift(member.shiftStartTime || '09:00', member.shiftEndTime || '18:00'));
    setWorkingDays(Array.isArray(member.workingDays) && member.workingDays.length > 0 ? member.workingDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    setSalaryInput(Number(member.salary ?? 15000) || 0);
    const roleVal = member.role || 'Receptionist';
    setSelectedRole(roleVal);
    setAllowedModules(
      Array.isArray(member.allowedModules) && member.allowedModules.length > 0
        ? member.allowedModules
        : getDefaultModulesForRole(roleVal)
    );
    setUsername(member.username || '');
    setPassword(member.plainPassword || '');
    setShowFormPassword(true);
    setIsAddingStaff(true);
  };

  const handleAutoGenerateCredentials = () => {
    const cleanName = (name.trim() || 'staff').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'staff';
    const roleSlug = (selectedRole || 'desk').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
    const randDigits = Math.floor(100 + Math.random() * 900);
    const genUser = `${cleanName}_${roleSlug}${randDigits.toString().slice(0, 2)}`;
    const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1, 5);
    const genPass = `${capName}@${randDigits}`;
    setUsername(genUser);
    setPassword(genPass);
    setShowFormPassword(true);
    showToast(`Generated ID: ${genUser} | Pass: ${genPass}`, 'info');
  };

  const buildStaffWhatsAppMessage = (member: Staff) => {
    const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/admin` : 'http://localhost:3000/admin';
    const mods = (member.allowedModules && member.allowedModules.length > 0
      ? member.allowedModules
      : getDefaultModulesForRole(member.role || 'Receptionist')
    )
      .map(id => PMS_MODULES_CATALOG.find(m => m.id === id)?.label || id)
      .join(', ');
    const displayPass = member.plainPassword || 'password123 (or contact Admin to reset)';

    return [
      `🏨 *${hotelName} — Staff PMS Login Credentials*`,
      ``,
      `Namaste *${member.name}* (${member.designation} • ${member.role || member.department}),`,
      `Your Hotel PMS Staff Account is active. Below are your login details:`,
      ``,
      `🌐 *Login Link:* ${loginUrl}`,
      `👤 *Login ID (Username):* ${member.username}`,
      `🔑 *Password:* ${displayPass}`,
      `🛡️ *Role / Dept:* ${member.role || 'Staff'} (${member.department})`,
      `📂 *Assigned Modules:* ${mods}`,
      ``,
      `Please sign in at the link above using your Login ID & Password.`
    ].join('\n');
  };

  const handleSendWhatsAppCredentials = (member: Staff) => {
    const digits = String(member.mobile || '').replace(/\D/g, '');
    if (digits.length < 10) {
      showToast('Valid 10-digit staff mobile number is required to send on WhatsApp.', 'warning');
      return;
    }
    const phoneWithCountry = digits.length === 10 ? `91${digits}` : digits;
    const text = buildStaffWhatsAppMessage(member);
    const waUrl = `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (onUpdateAuditLogs) {
      onUpdateAuditLogs('Staff Credentials Shared', `Shared login ID (${member.username}) & module access with ${member.name} via WhatsApp (${member.mobile}).`);
    }
    showToast(`Opening WhatsApp to send Login ID & Password to ${member.name}...`, 'success');
  };

  const handleCopyCredentials = (member: Staff) => {
    const text = buildStaffWhatsAppMessage(member).replace(/\*/g, '');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(`Copied Login ID & Password for ${member.name} to clipboard!`, 'success');
  };

  // 1. ADD OR UPDATE STAFF SUBMIT
  const saveStaffRecord = (sendOnWhatsAppAfterSave: boolean) => {
    if (!name.trim() || !mobile.trim() || !designation.trim() || !username.trim()) {
      showToast('Kindly fill in all required personnel fields (Name, Mobile, Designation, Login ID).', 'warning');
      return;
    }
    if (allowedModules.length === 0) {
      showToast('Please select at least one module to grant access.', 'warning');
      return;
    }

    const computedHours = Number(workingHours) > 0 ? Number(workingHours) : calcHoursFromShift(shiftStartTime, shiftEndTime);
    const daysSummary = workingDays.length > 0 ? workingDays.join(', ') : 'Mon-Sat';
    const shiftTimingLabel = `${shiftStartTime} – ${shiftEndTime} (${computedHours}h) • ${daysSummary}`;
    const resolvedEmpId = employeeIdInput.trim() || `EMP-${String(staff.length + 101)}`;
    const matchedRoleObj = rolePermissions.find((rp) => rp.roleName === selectedRole);

    let savedMember: Staff | null = null;

    if (editingStaffId) {
      const updated = staff.map(s => {
        if (s.id === editingStaffId) {
          const nextPlain = password.trim() ? password.trim() : (s.plainPassword || '');
          const updatedStaffObj: Staff = {
            ...s,
            employeeId: employeeIdInput.trim() || s.employeeId || resolvedEmpId,
            name: name.trim(),
            email: emailInput.trim(),
            mobile: mobile.trim(),
            address: address.trim(),
            department,
            designation: designation.trim(),
            joiningDate: joiningDateInput || s.joiningDate,
            joinDate: joiningDateInput || s.joiningDate,
            status: employmentStatus,
            shiftStartTime,
            shiftEndTime,
            workingHours: computedHours,
            workingDays: workingDays.length > 0 ? workingDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
            shiftTiming: shiftTimingLabel,
            salary: Math.max(0, Number(salaryInput) || 0),
            role: selectedRole,
            roleId: matchedRoleObj?.id,
            allowedModules,
            username: username.trim(),
            password: password.trim() ? sha256(password.trim()) : s.password,
            plainPassword: nextPlain
          };
          savedMember = updatedStaffObj;
          return updatedStaffObj;
        }
        return s;
      });
      onUpdateStaff(updated);
      if (onUpdateAuditLogs) {
        onUpdateAuditLogs('Staff Updated', `Updated personnel record for ${name.trim()} (${selectedRole}, Timing: ${shiftStartTime}–${shiftEndTime}, ${computedHours}h) with ${allowedModules.length} module(s).`);
      }
      triggerSuccess(`Updated personnel profile for ${name.trim()}.`);
    } else {
      const rawPass = password.trim() || 'password123';
      const newStaff: Staff = {
        id: `STF-${Date.now()}`,
        hotelId,
        employeeId: resolvedEmpId,
        name: name.trim(),
        email: emailInput.trim(),
        mobile: mobile.trim(),
        address: address.trim(),
        department,
        designation: designation.trim(),
        salary: Math.max(0, Number(salaryInput) || 0),
        salaryStatus: 'Pending',
        role: selectedRole,
        roleId: matchedRoleObj?.id,
        allowedModules,
        username: username.trim(),
        password: sha256(rawPass),
        plainPassword: rawPass,
        status: employmentStatus || 'Active',
        joiningDate: joiningDateInput || getTodayIst(),
        joinDate: joiningDateInput || getTodayIst(),
        shiftStartTime,
        shiftEndTime,
        workingHours: computedHours,
        workingDays: workingDays.length > 0 ? workingDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        shiftTiming: shiftTimingLabel,
        checkInsCount: 0,
        checkOutsCount: 0,
        roomsCleanedCount: 0,
        bookingsCreatedCount: 0,
        revenueGeneratedSum: 0
      };
      savedMember = newStaff;

      const updated = [newStaff, ...staff];
      onUpdateStaff(updated);
      
      // Log audit tracking
      if (onUpdateAuditLogs) {
        onUpdateAuditLogs('Staff Addition', `Added staff member ${name.trim()} as ${selectedRole} with access to ${allowedModules.length} module(s).`);
      }
      triggerSuccess(`Registered staff member ${name.trim()} into PMS.`);
    }

    if (savedMember) {
      setCredentialModalStaff(savedMember);
      if (sendOnWhatsAppAfterSave) {
        handleSendWhatsAppCredentials(savedMember);
      }
    }

    // Reset local state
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
    setIsAddingStaff(false);
  };

  const handleAddStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveStaffRecord(false);
  };

  // Role Permissions Modifiers
  const handleCreateCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoleName.trim();
    if (!trimmed) return;
    
    // Check duplicate
    const exists = rolePermissions.some(rp => rp.roleName.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      showToast('A role with this name already exists.', 'warning');
      return;
    }
    
    const newRole: RolePermission = {
      id: `perm-${Date.now()}`,
      hotelId: '',
      roleName: trimmed,
      isCustom: true,
      canManageBookings: false,
      canManageRooms: false,
      canManageStaff: false,
      canManageExpenses: false,
      canManageHandovers: false,
      canViewReports: false,
      canManageOta: false,
      canManagePolicies: false
    };
    
    const updated = [...rolePermissions, newRole];
    onUpdateRolePermissions(updated);
    if (onUpdateAuditLogs) {
      onUpdateAuditLogs('Custom Role Created', `Created custom access role "${newRole.roleName}".`);
    }
    setSelectedConfigRoleName(newRole.roleName);
    setNewRoleName('');
    triggerSuccess(`Custom role "${newRole.roleName}" added successfully.`);
  };

  const handleTogglePermission = (roleName: string, permissionKey: keyof RolePermission) => {
    let nextState = false;
    const updated = rolePermissions.map(rp => {
      if (rp.roleName === roleName) {
        nextState = !rp[permissionKey];
        return {
          ...rp,
          [permissionKey]: nextState
        };
      }
      return rp;
    });
    onUpdateRolePermissions(updated);
    if (onUpdateAuditLogs) {
      onUpdateAuditLogs(
        'Role Permissions Updated',
        `Updated permission "${String(permissionKey)}" to ${nextState ? 'Enabled' : 'Disabled'} for role "${roleName}".`
      );
    }
    triggerSuccess(`Updated permission for role: ${roleName}`);
  };

  const handleDeleteCustomRole = (roleName: string) => {
    if (!window.confirm(`Are you sure you want to delete the custom role "${roleName}"?`)) return;
    const updated = rolePermissions.filter(rp => rp.roleName !== roleName);
    onUpdateRolePermissions(updated);
    if (onUpdateAuditLogs) {
      onUpdateAuditLogs('Custom Role Deleted', `Deleted custom access role "${roleName}".`);
    }
    setSelectedConfigRoleName('Receptionist');
    triggerSuccess(`Custom role "${roleName}" deleted.`);
  };

  // 2. TOGGLE STATUS ACTIVE / INACTIVE
  const handleToggleStatus = (id: string) => {
    const matched = staff.find(s => s.id === id);
    if (!matched) return;
    const newStatus: StaffStatus = matched.status === 'Active' ? 'Inactive' : 'Active';
    
    const updated = staff.map(s => {
      if (s.id === id) {
        return { ...s, status: newStatus };
      }
      return s;
    });
    
    onUpdateStaff(updated);
    if (onUpdateAuditLogs) {
      onUpdateAuditLogs('Staff Status Toggle', `Updated staff ${matched.name} duty status to ${newStatus}.`);
    }
    triggerSuccess(`Personnel ${matched.name} is now flagged as ${newStatus}.`);
  };

  const triggerSuccess = (msg: string) => {
    showToast(msg, 'success');
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // 3. REPLENISH INVENTORY METHOD
  const handleAddInventoryStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replenishId) {
      showToast('Locate target supplies category.', 'warning');
      return;
    }
    const updated = inventory.map(item => {
      if (item.id === replenishId) {
        return { ...item, stock: item.stock + Number(replenishQty) };
      }
      return item;
    });
    setInventory(updated);
    const item = inventory.find(i => i.id === replenishId);
    triggerSuccess(`Added ${replenishQty} ${item?.unit} to ${item?.name} physical inventory.`);
    setReplenishId('');
  };

  // Filter staff by department if Admin clicks
  const [deptFilter, setDeptFilter] = useState<string>('All');

  return {
    staff,
    currentRole,
    loggedInUser,
    hotelId,
    rolePermissions,
    leaveRequests,
    hotelName,
    activeSubTab,
    onSelectSubTab,
    onUpdateStaff,
    onUpdateRolePermissions,
    onUpdateLeaveRequests,
    onUpdateAuditLogs,
    checkins,
    bookings,
    rooms,
    invoices,
    attendanceMode,
    salaryRule,
    internalSubTab,
    setInternalSubTab,
    salaryFilter,
    setSalaryFilter,
    salaryMonth,
    setSalaryMonth,
    handleSubTabChange,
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
    revealedCardPasswords,
    setRevealedCardPasswords,
    credentialModalStaff,
    setCredentialModalStaff,
    calcHoursFromShift,
    editingStaffId,
    setEditingStaffId,
    newRoleName,
    setNewRoleName,
    selectedConfigRoleName,
    setSelectedConfigRoleName,
    inventory,
    setInventory,
    replenishId,
    setReplenishId,
    replenishQty,
    setReplenishQty,
    successMsg,
    setSuccessMsg,
    handleOpenEditStaff,
    handleAutoGenerateCredentials,
    buildStaffWhatsAppMessage,
    handleSendWhatsAppCredentials,
    handleCopyCredentials,
    saveStaffRecord,
    handleAddStaffSubmit,
    handleCreateCustomRole,
    handleTogglePermission,
    handleDeleteCustomRole,
    handleToggleStatus,
    triggerSuccess,
    handleAddInventoryStock,
    deptFilter,
    setDeptFilter,
  };
}
