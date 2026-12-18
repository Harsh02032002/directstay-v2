import React from 'react';
import { isValidEmailAddress } from '../../../features/notifications/bookingEmailService';
import { sendStaffCredentialsEmail, sendSalaryPayslipEmail } from '../../../features/notifications/pmsEmailDispatcher';
import { FinanceExpenseRecord, FinanceVoucherRecord } from '@directstay/shared/types/hub';
import { type Staff } from '@directstay/shared/types/pms';
import { ReportsModule, StaffModule, ServerAuditLogsPanel, PublicBookingModule, WebsiteBuilderModule } from '../lazyModules';
import { useIntegratedHub } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const HubReportsStaffMiscTabs: React.FC = () => {
  const {
    activeTab,
    selectedHotelId,
    hotelName,
    hotelSettings,
    currentRole,
    loggedInUser,
    appRooms,
    appBookings,
    appCheckins,
    appInvoices,
    appExpenses,
    appStaff,
    appAuditLogs,
    appWaterBottles,
    appPosItems,
    appPosOrders,
    appVouchers,
    appOwnerPayments,
    appHandovers,
    appDailyClosings,
    appLaundryOrders,
    appPosAdvanceBookings,
    onUpdateExpenses,
    onUpdateStaff,
    onUpdateVouchers,
    reportsSubTab,
    setReportsSubTab,
    staffSubTab,
    setStaffSubTab,
    persistModuleCollectionToApi,
    bookings,
    rooms,
    assetGroups,
    invoices,
    tasks,
    otaChannels,
    expenses,
    setExpenses,
    setVouchers,
    ownerPayments,
    staff,
    setStaff,
    waterLogs,
    setQuickAddOpen,
    setQuickAddMode,
    setPreselectedRoom,
    setPaymentBooking,
    logAudit,
    handleNavigate,
    effectiveHotelProfile,
  } = useIntegratedHub();
  return (
    <>
      {activeTab === 'reports' && (
        <ReportsModule
          activeSubTab={reportsSubTab}
          onSubTabChange={setReportsSubTab}
          bookings={bookings}
          invoices={invoices}
          otaChannels={otaChannels}
          waterLogs={waterLogs}
          tasks={tasks}
          rooms={rooms}
          appCheckins={appCheckins}
          appBookings={appBookings}
          appInvoices={appInvoices}
          appExpenses={Array.from(
            new Map(
              [...(appExpenses || []), ...(expenses || [])].map((e: any) => [String(e.id || Math.random()), e])
            ).values()
          )}
          appOwnerPayments={Array.from(
            new Map(
              [...(appOwnerPayments || []), ...(ownerPayments || [])].map((op: any) => [String(op.id || Math.random()), op])
            ).values()
          )}
          appHandovers={appHandovers}
          appDailyClosings={appDailyClosings}
          appWaterBottles={appWaterBottles}
          appLaundryOrders={appLaundryOrders}
          appPosOrders={appPosOrders}
          appPosItems={appPosItems}
          appPosAdvanceBookings={appPosAdvanceBookings}
          appRooms={appRooms}
          appStaff={appStaff}
          hotelSettings={{
            ...(hotelSettings || {}),
            id: selectedHotelId,
            name: effectiveHotelProfile.hotelName || (hotelSettings as any)?.name || 'DirectStay Hotel',
            ownerName: (hotelSettings as any)?.ownerName || 'Owner',
          }}
          hotelId={selectedHotelId}
          userKey={loggedInUser || currentRole}
          onNavigateModule={(tab, sub) => handleNavigate(tab, sub)}
          onOpenRecordPayment={(b) => setPaymentBooking(b)}
        />
      )}

      {activeTab === 'staff' && (
        <StaffModule
          activeSubTab={staffSubTab}
          onSubTabChange={setStaffSubTab}
          staff={staff}
          hotelName={effectiveHotelProfile.hotelName}
          onSaveRbacMatrix={(nextMatrix) => {
            persistModuleCollectionToApi('rbacMatrix', [{ id: 'rbac-master', matrix: nextMatrix }]);
            logAudit(
              'Staff & RBAC',
              'RBAC Module Permissions Updated',
              'Updated role-based module access & action permissions.',
              'info'
            );
          }}
          onAddStaff={(m) => {
            const newId = `STF-${Date.now()}`;
            setStaff((prev) => [{ id: newId, ...m }, ...prev]);
            if (onUpdateStaff) {
              const dbStaff: Staff = {
                id: newId,
                hotelId: selectedHotelId,
                name: m.name,
                designation: m.role,
                role: m.role,
                department: m.department as any,
                phone: m.mobile,
                mobile: m.mobile,
                email: m.email || '',
                shift: (m.shift.startsWith('Morning') ? 'Morning' : m.shift.startsWith('Evening') ? 'Evening' : 'Night') as any,
                status: 'Active',
                salary: m.salary,
                joinDate: m.joiningDate,
                joiningDate: m.joiningDate,
                username: m.username,
                password: m.password || 'Staff@123',
                plainPassword: m.password || 'Staff@123',
              } as any;
              onUpdateStaff([dbStaff, ...appStaff]);
            }
            // Auto-dispatch #10 New Staff Login Credentials Email
            if (m.email && isValidEmailAddress(m.email)) {
              void sendStaffCredentialsEmail({
                hotelId: selectedHotelId,
                hotelName: hotelName || hotelSettings?.name || 'DirectStay Hotel',
                staffName: m.name,
                role: m.role,
                department: m.department,
                shift: m.shift,
                joiningDate: m.joiningDate,
                loginUrl: `${window.location.origin}/admin`,
                username: m.username,
                password: m.password || 'Staff@123',
                recipientEmail: m.email,
              });
            }
          }}
          onUpdateStaffMember={(id, updates) => {
            setStaff((prev) =>
              prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
            );
            if (onUpdateStaff) {
              onUpdateStaff(
                appStaff.map((s) =>
                  s.id === id
                    ? ({
                        ...s,
                        phone: updates.mobile ?? s.phone,
                        mobile: updates.mobile ?? (s as any).mobile ?? s.phone,
                        username: updates.username ?? s.username,
                        password: updates.password ?? (s as any).password,
                        plainPassword: updates.password ?? (s as any).plainPassword,
                        shift: updates.shift
                          ? ((updates.shift.startsWith('Morning')
                              ? 'Morning'
                              : updates.shift.startsWith('Evening')
                              ? 'Evening'
                              : 'Night') as any)
                          : s.shift,
                        status: updates.status ? (updates.status as any) : s.status,
                        salary: updates.salary ?? s.salary,
                      } as any)
                    : s
                )
              );
            }
          }}
          onDeleteStaffMember={(id) => {
            setStaff((prev) => prev.filter((s) => s.id !== id));
            if (onUpdateStaff) {
              onUpdateStaff(appStaff.filter((s) => s.id !== id));
            }
          }}
          onDisburseSalary={({ staffId, staffName, role, month, netAmount, paymentMethod, splits }) => {
            const todayStr = getTodayIst();
            const baseTs = Date.now();
            const effectiveSplits =
              Array.isArray(splits) && splits.length > 0
                ? splits.filter((sp) => Number(sp.amount) > 0)
                : [{ amount: netAmount, paymentMethod }];

            const newExps: FinanceExpenseRecord[] = [];
            const mappedAppExps: any[] = [];
            const newVchs: FinanceVoucherRecord[] = [];
            const mappedAppVchs: any[] = [];

            effectiveSplits.forEach((sp, idx) => {
              const splitAmt = Math.round(Number(sp.amount || 0) * 100) / 100;
              if (splitAmt <= 0) return;
              const splitMethod = sp.paymentMethod || paymentMethod;
              const newExpId = `EXP-SAL-${baseTs}-${idx}`;
              const expNo = `EXP-SAL-${String(baseTs + idx).slice(-4)}`;
              const desc =
                effectiveSplits.length > 1
                  ? `Monthly Salary Disbursement for ${month} — ${staffName} (${splitMethod} split)`
                  : `Monthly Salary Disbursement for ${month} — ${staffName}`;
              const newExp: FinanceExpenseRecord = {
                id: newExpId,
                expenseNo: expNo,
                date: todayStr,
                category: 'Staff Salary & Daily Wages',
                department: 'HR & Payroll',
                vendorName: `${staffName} (${role})`,
                description: desc,
                amount: splitAmt,
                gstAmount: 0,
                paymentMethod: splitMethod,
                approvalStatus: 'Approved',
                recordedBy: loggedInUser || 'Admin',
              };
              newExps.push(newExp);
              mappedAppExps.push({
                id: newExpId,
                hotelId: selectedHotelId,
                expenseNo: expNo,
                department: 'HR & Payroll',
                category: 'Staff Salary & Daily Wages',
                amount: splitAmt,
                gstAmount: 0,
                date: todayStr,
                description: desc,
                vendorName: newExp.vendorName,
                paymentMethod: splitMethod,
                approvalStatus: 'Approved',
                createdBy: newExp.recordedBy,
                sourceType: 'salary_disbursement',
                sourceId: `${staffId}:${month}`,
              });

              const newVchId = `VCH-SAL-${baseTs}-${idx}`;
              const vchNo = `PV-SAL-${String(baseTs + idx).slice(-4)}`;
              const newVch: FinanceVoucherRecord = {
                id: newVchId,
                voucherNo: vchNo,
                type: 'Payment Voucher',
                date: todayStr,
                partyName: `${staffName} (${role})`,
                category: 'Staff Salary & Daily Wages',
                referenceNo: expNo,
                paymentMethod: splitMethod,
                amount: splitAmt,
                narration: `Salary Paid for ${month}${effectiveSplits.length > 1 ? ` (${splitMethod})` : ''}`,
                preparedBy: loggedInUser || 'Admin',
              };
              newVchs.push(newVch);
              mappedAppVchs.push({
                id: newVchId,
                hotelId: selectedHotelId,
                voucherNumber: vchNo,
                voucherType: 'Payment Voucher',
                date: todayStr,
                partyName: newVch.partyName,
                category: 'Staff Salary & Daily Wages',
                referenceNo: expNo,
                paymentMethod: splitMethod as any,
                amount: splitAmt,
                narration: newVch.narration,
                preparedBy: newVch.preparedBy,
                status: 'Issued',
                sourceType: 'salary_disbursement',
                sourceId: `${staffId}:${month}`,
              });
            });

            if (newExps.length > 0) {
              setExpenses((prev) => [...newExps, ...prev]);
              if (onUpdateExpenses) {
                onUpdateExpenses([...mappedAppExps, ...appExpenses]);
              }
            }
            if (newVchs.length > 0) {
              setVouchers((prev) => [...newVchs, ...prev]);
              if (onUpdateVouchers) {
                onUpdateVouchers([...mappedAppVchs, ...appVouchers]);
              }
            }
            // Auto-dispatch #11 Staff Monthly Salary Payslip Email
            const matchedStf =
              staff.find((s) => s.id === staffId) ||
              (appStaff.find((s) => s.id === staffId) as any);
            const stfEmail = String(matchedStf?.email || '').trim();
            if (isValidEmailAddress(stfEmail)) {
              void sendSalaryPayslipEmail({
                hotelId: selectedHotelId,
                hotelName: hotelName || hotelSettings?.name || 'DirectStay Hotel',
                staffName,
                role,
                month,
                baseSalary: Number(matchedStf?.salary || netAmount),
                netAmount,
                paymentMethod,
                paidDate: todayStr,
                recipientEmail: stfEmail,
              });
            }
          }}
        />
      )}

      {activeTab === 'auditLogs' && (
        <ServerAuditLogsPanel appAuditLogs={appAuditLogs} currentRole={String(currentRole || '')} />
      )}

      {activeTab === 'websiteBuilder' && <WebsiteBuilderModule />}

      {activeTab === 'bookingEngine' && (
        <PublicBookingModule
          assetGroups={assetGroups}
          rooms={rooms}
          hotelId={selectedHotelId}
          hotelName={effectiveHotelProfile.name}
          hotelAddress={effectiveHotelProfile.address}
          onBookFromWebsite={(rm) => {
            setPreselectedRoom(rm || null);
            setQuickAddMode('reservations');
            setQuickAddOpen(true);
          }}
        />
      )}
    </>
  );
};
