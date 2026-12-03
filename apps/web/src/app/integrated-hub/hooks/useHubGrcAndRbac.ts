import React, { useEffect } from 'react';
import { useRbacMatrix, getRoleModulePermission, getAllowedSidebarTabsForRole, normalizeRbacRole } from '../../rbacPermissions';
import { INITIAL_HOTEL_PROFILE } from '../../../data/initialData';
import { BookingRecord } from '@directstay/shared/types/hub';
import { requestAtomicGrcNumber, toGrcPrintData } from '@directstay/shared/billing/stayBilling';
import { renderGrcHtml } from '@directstay/shared/print/printTemplates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';

export function useHubGrcAndRbac(ctx: any): any {
  const {
    activeTab,
    setActiveTab,
    hotelName,
    hotelAddress,
    hotelGst,
    hotelPhone,
    hotelEmail,
    hotelSettings,
    currentRole,
    appBookings,
    appCheckins,
    billSettings,
    bookings,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    checkoutClearanceBooking,
    syncBookingsToDb,
    logAudit,
  } = ctx;

  const effectiveHotelProfile = {
    ...INITIAL_HOTEL_PROFILE,
    name: hotelName || hotelSettings?.name || INITIAL_HOTEL_PROFILE.name,
    hotelName: hotelName || hotelSettings?.name || INITIAL_HOTEL_PROFILE.name,
    address: hotelAddress || hotelSettings?.address || INITIAL_HOTEL_PROFILE.address,
    gstin: hotelGst || hotelSettings?.gstNumber || INITIAL_HOTEL_PROFILE.gstin,
    gstNumber:
      hotelGst ||
      hotelSettings?.gstNumber ||
      INITIAL_HOTEL_PROFILE.gstNumber ||
      INITIAL_HOTEL_PROFILE.gstin,
    panNumber: hotelSettings?.panNumber || INITIAL_HOTEL_PROFILE.panNumber || '',
    website: hotelSettings?.website || INITIAL_HOTEL_PROFILE.website || '',
    logoUrl: hotelSettings?.logoUrl || '',
    phone:
      hotelPhone ||
      hotelSettings?.phoneNumber ||
      hotelSettings?.phone ||
      INITIAL_HOTEL_PROFILE.phone,
    email:
      hotelEmail ||
      hotelSettings?.emailAddress ||
      hotelSettings?.email ||
      INITIAL_HOTEL_PROFILE.email,
    checkInTime: hotelSettings?.checkInTime || INITIAL_HOTEL_PROFILE.checkInTime,
    checkOutTime: hotelSettings?.checkOutTime || INITIAL_HOTEL_PROFILE.checkOutTime,
  };

  // Print Guest Registration Card (HOTEL RAJ RESIDENCY Exact PDF Replica)
  const handlePrintGrc = async (targetBkg: BookingRecord) => {
    const rawAppBkg = appBookings.find((ab) => ab.id === targetBkg.id);
    const linkedCheckin = appCheckins.find(
      (c) =>
        c.id === targetBkg.id ||
        (c as any).bookingId === targetBkg.id ||
        c.id === targetBkg.bookingNo
    );
    const persistedRegNo = String(
      targetBkg.grcNumber ||
        (rawAppBkg as any)?.grcNumber ||
        linkedCheckin?.grcNumber ||
        ''
    ).trim();
    const regNo =
      persistedRegNo ||
      (await requestAtomicGrcNumber({
        existingGrc: persistedRegNo,
        checkinId: linkedCheckin?.id || targetBkg.id,
        bookingId: targetBkg.id,
        settings: billSettings,
      })) ||
      'PENDING (Assigned at Check-In)';

    if (!persistedRegNo && regNo) {
      const nextBookings = bookings.map((b) =>
        b.id === targetBkg.id ? { ...b, grcNumber: regNo } : b
      );
      syncBookingsToDb(nextBookings);
      if (selectedBookingForDrawer?.id === targetBkg.id) {
        setSelectedBookingForDrawer({ ...targetBkg, grcNumber: regNo });
      }
    }

    const html = renderGrcHtml(
      toGrcPrintData({
        hotel: { ...effectiveHotelProfile, ...(hotelSettings || {}) },
        regNo,
        booking: rawAppBkg || targetBkg,
        checkin: linkedCheckin || null,
        settings: billSettings,
        terms: hotelSettings?.grcTerms,
      })
    );
    openPrintWindow(html, true);
    logAudit(
      'Front Desk',
      'GRC Printed',
      `Printed Guest Registration Card ${regNo} for ${targetBkg.customerName} (Room ${targetBkg.roomNumbers.join(', ')}).`,
      'info'
    );
  };

  // RBAC Module Permission Enforcement for Staff Logins
  const [rbacMatrix] = useRbacMatrix();
  const normalizedStaffRole = normalizeRbacRole(currentRole);
  const staffUsername =
    typeof window !== 'undefined' ? sessionStorage.getItem('pms_staff_username') : null;
  const activeModulePerm = getRoleModulePermission(
    rbacMatrix,
    currentRole,
    activeTab,
    staffUsername
  );

  // Auto-redirect staff away from modules where View is unchecked in RBAC
  useEffect(() => {
    if (normalizedStaffRole && !activeModulePerm.view) {
      const allowedTabs = getAllowedSidebarTabsForRole(rbacMatrix, currentRole, staffUsername);
      const fallbackTab = allowedTabs.find((t) => t !== 'notifications' && t !== 'profile') || 'dashboard';
      if (fallbackTab && fallbackTab !== activeTab) {
        setActiveTab(fallbackTab);
      }
    }
  }, [normalizedStaffRole, activeModulePerm.view, rbacMatrix, currentRole, staffUsername, activeTab, setActiveTab]);

  // Capture-phase guard to block Create/Edit, Cancel/Delete, or Approve/CSV Export clicks & form submits when unchecked in RBAC
  const handleRbacActionGuardCapture = (e: React.SyntheticEvent<HTMLDivElement>) => {
    if (!normalizedStaffRole) return; // Admin / Owner / SuperAdmin have full access
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (e.type === 'submit' && !activeModulePerm.createEdit) {
      e.preventDefault();
      e.stopPropagation();
      window.alert(
        `Access Restricted (${normalizedStaffRole}): "Create & Edit" permission is disabled for this module in RBAC Module Permissions.`
      );
      return;
    }

    const btn = target.closest('button, a[download]') as HTMLElement | null;
    if (!btn) return;
    const text = `${btn.textContent || ''} ${btn.getAttribute('title') || ''}`.toLowerCase();

    // Never block sub-tab navigation, search, preview, print, GRC, close, or modal dismiss buttons
    if (
      text.includes('close') ||
      text.includes('dismiss') ||
      text.includes('preview') ||
      text.includes('view') ||
      text.includes('print') ||
      text.includes('grc') ||
      text.includes('id doc') ||
      text.includes('back')
    ) {
      return;
    }

    // 1. Check Cancel / Delete permission
    if (!activeModulePerm.deleteCancel) {
      const isDeleteOrCancelAction =
        text.includes('delete') ||
        text.includes('remove') ||
        text.includes('decommission') ||
        text.includes('cancel booking') ||
        text.includes('cancel reservation') ||
        text.includes('no-show') ||
        text.includes('trash');
      if (isDeleteOrCancelAction) {
        e.preventDefault();
        e.stopPropagation();
        window.alert(
          `Access Restricted (${normalizedStaffRole}): "Cancel / Delete" permission is disabled for this module in RBAC Module Permissions.`
        );
        return;
      }
    }

    // 2. Check Approve & CSV Export permission
    if (!activeModulePerm.approveExport) {
      const isExportOrApproveAction =
        text.includes('export') ||
        text.includes('csv') ||
        text.includes('excel') ||
        text.includes('approve') ||
        btn.hasAttribute('download');
      if (isExportOrApproveAction) {
        e.preventDefault();
        e.stopPropagation();
        window.alert(
          `Access Restricted (${normalizedStaffRole}): "Approve & CSV Export" permission is disabled for this module in RBAC Module Permissions.`
        );
        return;
      }
    }

    // 3. Check Create & Edit permission
    if (!activeModulePerm.createEdit) {
      const isCreateOrEditAction =
        btn.getAttribute('type') === 'submit' ||
        text.includes('+ add') ||
        text.includes('add ') ||
        text.includes('create ') ||
        text.includes('new ') ||
        text.includes('save ') ||
        text.includes('edit') ||
        text.includes('update ') ||
        text.includes('check-in') ||
        text.includes('check in') ||
        text.includes('checkout') ||
        text.includes('check-out') ||
        text.includes('book') ||
        text.includes('record') ||
        text.includes('issue') ||
        text.includes('disburse') ||
        text.includes('sync') ||
        text.includes('block') ||
        text.includes('assign') ||
        text.includes('complete');
      if (isCreateOrEditAction) {
        e.preventDefault();
        e.stopPropagation();
        window.alert(
          `Access Restricted (${normalizedStaffRole}): "Create & Edit" permission is disabled for this module in RBAC Module Permissions (View-Only Mode).`
        );
      }
    }
  };

  const liveDrawerBooking = selectedBookingForDrawer
    ? bookings.find((b) => b.id === selectedBookingForDrawer.id) || selectedBookingForDrawer
    : null;
  const liveCheckoutClearanceBooking = checkoutClearanceBooking
    ? bookings.find((b) => b.id === checkoutClearanceBooking.id) || checkoutClearanceBooking
    : null;

  return {
    effectiveHotelProfile,
    handlePrintGrc,
    rbacMatrix,
    normalizedStaffRole,
    staffUsername,
    activeModulePerm,
    handleRbacActionGuardCapture,
    liveDrawerBooking,
    liveCheckoutClearanceBooking,
  };
}
