import React from 'react';
import { Users, ShieldCheck, ThumbsUp, CalendarDays, Clock, Palmtree, Briefcase } from 'lucide-react';
import StaffAttendanceView from '../../hrm/StaffAttendanceView';
import StaffRosterView from '../../hrm/StaffRosterView';
import StaffLeavesView from '../../hrm/StaffLeavesView';
import AllUsersView from '../../hrm/AllUsersView';
import RolePermissionsView from '../../hrm/RolePermissionsView';
import { useStaffManagement } from '../context';

export const Part1Section: React.FC = () => {
  const {
    staff,
    currentRole,
    loggedInUser,
    hotelId,
    rolePermissions,
    leaveRequests,
    hotelName,
    attendanceMode,
    onUpdateRolePermissions,
    onUpdateStaff,
    onUpdateLeaveRequests,
    onUpdateAuditLogs,
    checkins,
    bookings,
    internalSubTab,
    handleSubTabChange,
    successMsg,
    handleOpenEditStaff,
    handleSendWhatsAppCredentials,
  } = useStaffManagement();
  return (
    <>
{/* Dynamic Sub-Module Navigation Header */}
<div className="bg-white border border-luxury-brown-100 rounded-3xl p-5 shadow-sm space-y-4 no-print">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-luxury-gold-500/10 text-luxury-gold-700 border border-luxury-gold-500/20 text-[10px] font-mono uppercase tracking-wider font-bold mb-1.5">
              {internalSubTab === 'allUsers' ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-luxury-gold-600" /> Administration • Users
                </>
              ) : (
                <>
                  <Briefcase className="w-3.5 h-3.5 text-luxury-gold-600" /> Human Resource Management (HRM)
                </>
              )}
            </div>
            <h1 className="text-2xl font-serif text-luxury-brown-950 font-bold tracking-wide flex items-center gap-2">
              {internalSubTab === 'allUsers'
                ? 'System Users Directory'
                : 'Hotel Human Resources & Personnel Hub'}
            </h1>
            <p className="text-xs text-luxury-brown-500 mt-0.5">
              {internalSubTab === 'allUsers'
                ? 'View registered user accounts, contact details, and account statuses.'
                : 'Staff onboarding & work timings, attendance, payroll, shift rosters, leave approvals, and Staff Roles & RBAC.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 bg-luxury-beige-50 border border-luxury-brown-100 px-3.5 py-1.5 rounded-xl text-xs shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono text-luxury-brown-700 font-bold">{hotelName}</span>
          </div>
        </div>

        {/* Sub-Tabs Pill Navigation Bar */}
        {internalSubTab !== 'allUsers' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-2 border-t border-luxury-brown-50 scrollbar-thin">
            <>
              <button
                type="button"
                onClick={() => handleSubTabChange('directory')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'directory' || internalSubTab === 'staff'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Staff Directory &amp; Onboarding</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTabChange('roles')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'roles'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Staff Roles &amp; RBAC</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTabChange('attendance')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'attendance'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Attendance &amp; Daily Logs</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTabChange('payroll')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'payroll' || internalSubTab === 'salary'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Monthly Payroll &amp; Salaries</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTabChange('roster')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'roster'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Shift Roster &amp; Timings</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTabChange('leaves')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  internalSubTab === 'leaves'
                    ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-sm'
                    : 'bg-luxury-beige-50/70 hover:bg-luxury-beige-100 text-luxury-brown-700 border border-luxury-brown-100'
                }`}
              >
                <Palmtree className="w-3.5 h-3.5 text-luxury-gold-500" />
                <span>Leave Management</span>
              </button>
            </>
        </div>
        )}
      </div>
{successMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs p-3 rounded-lg font-mono font-bold text-center">
          🛎️ PMS Alert: {successMsg}
        </div>
      )}
{/* --- HRM SUB-VIEWS --- */}
{internalSubTab === 'attendance' && (
        <StaffAttendanceView
          staff={staff}
          hotelName={hotelName}
          onAddAuditLog={onUpdateAuditLogs}
          onUpdateStaff={onUpdateStaff}
          simpleMode={attendanceMode === 'simple'}
        />
      )}
{internalSubTab === 'roster' && (
        <StaffRosterView
          staff={staff}
          hotelName={hotelName}
          onAddAuditLog={onUpdateAuditLogs}
        />
      )}
{internalSubTab === 'leaves' && (
        <StaffLeavesView
          staff={staff}
          leaveRequests={leaveRequests}
          onUpdateLeaveRequests={onUpdateLeaveRequests}
          currentRole={currentRole}
          loggedInUser={loggedInUser}
          hotelId={hotelId}
          hotelName={hotelName}
          rolePermissions={rolePermissions}
          onAddAuditLog={onUpdateAuditLogs}
        />
      )}
{/* --- ALL USERS DIRECTORY (Staff + Guest Customers + Bookings — without Add Staff) --- */}
{internalSubTab === 'allUsers' && (
        <AllUsersView
          staff={staff}
          checkins={checkins}
          bookings={bookings}
          hotelName={hotelName}
          onOpenEditStaff={handleOpenEditStaff}
          onSendWhatsAppCredentials={handleSendWhatsAppCredentials}
        />
      )}
{/* --- HRM STAFF ROLES & MODULE RBAC --- */}
{internalSubTab === 'roles' && (
        <RolePermissionsView
          rolePermissions={rolePermissions}
          staff={staff}
          onUpdateRolePermissions={onUpdateRolePermissions}
          onAddAuditLog={onUpdateAuditLogs}
          onUpdateStaff={onUpdateStaff}
        />
      )}
{/* --- RENDER TAB 1: PERSONNEL SETUP --- */}
    </>
  );
};
