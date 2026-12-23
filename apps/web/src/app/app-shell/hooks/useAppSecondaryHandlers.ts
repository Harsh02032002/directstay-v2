import { getPmsData, savePmsData } from '../../../data/dummyData';
import { waitForPendingSyncs, appendAuditLogToCloud } from '../../../data/supabaseClient';
import { showToast } from '@directstay/shared/lib/toast';
import { normalizeInvoiceConditions } from '@directstay/shared/billing/invoiceConditions';
import { Booking, GuestCheckIn, Invoice, Staff, AuditLog, RoomVerification, HotelSettings, Hotel, SystemWebsiteConfig, RolePermission, PosCategory, PosTableRecord, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, AppNotification, DeletedItemRecord, TravelAgent, AgentCommissionPayment, FoodAdvanceBooking, StaffLeaveRequest } from '@directstay/shared/types/pms';
import { filterNotificationsForRoleAndHotel } from '../../../features/notifications/NotificationBellAndDrawer';
import { type LoginPortalMode } from '../../../features/auth/LoginView';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useAppSecondaryHandlers(ctx: any): any {
  const {
    hotels,
    setHotels,
    selectedHotelId,
    setSystemWebsite,
    rawNotifications,
    setPortalLoginMode,
    setNotificationPageFilter,
    isAuthenticated,
    loggedInUser,
    setUnauthView,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    rawInvoices,
    setRawInvoices,
    setRawStaff,
    setRawAuditLogs,
    rawRoomVerifications,
    setRawRoomVerifications,
    rawRolePermissions,
    setRawRolePermissions,
    rawLaundryItems,
    setRawLaundryItems,
    rawLaundryOrders,
    setRawLaundryOrders,
    rawLostAndFoundItems,
    setRawLostAndFoundItems,
    rawCleaningLogs,
    setRawCleaningLogs,
    rawDeletedItems,
    setRawDeletedItems,
    rawTravelAgents,
    setRawTravelAgents,
    rawAgentCommissionPayments,
    setRawAgentCommissionPayments,
    rawPosAdvanceBookings,
    setRawPosAdvanceBookings,
    rawPosCategories,
    setRawPosCategories,
    rawPosTables,
    setRawPosTables,
    rawLeaveRequests,
    setRawLeaveRequests,
    setFrontDeskSubTab,
    setActiveTab,
    currentRole,
    setSelectedBookingForCheckin,
    setSelectedBookingForInvoice,
    setNotificationTypeFilter,
    setNotificationPage,
    setSelectedNotificationId,
    refreshNotificationBadge,
    liveSyncApplyRef,
    liveSyncBadgeRef,
    emitNotification,
    handleMarkNotificationAsRead,
    applyAllPmsData,
    syncStateFromLocation,
    effectiveTenantHotelId,
    rooms,
    handleUpdateRooms,
    auditSeqRef,
  } = ctx;

  const handleUpdateGlobalHotels = (updatedHotels: Hotel[], scheduleAlreadySaved = false) => {
    if (scheduleAlreadySaved) {
      const [updatedHotel] = updatedHotels;
      const applySchedule = (currentHotels: Hotel[]) => currentHotels.map((hotel) =>
        hotel.id === updatedHotel.id
          ? { ...hotel, dailySalesReportSchedule: updatedHotel.dailySalesReportSchedule }
          : hotel
      );
      setHotels(applySchedule);
      savePmsData({ hotels: applySchedule(getPmsData().hotels) }, true);
      return;
    }

    const prevHotels = hotels;
    setHotels(updatedHotels);
    savePmsData({ hotels: updatedHotels });

    const broadcastHotelApproval = () => {
      try {
        const approvalPayload = {
          ts: Date.now(),
          hotels: updatedHotels.map(h => ({
            id: h.id,
            name: h.name,
            username: h.username,
            ownerUsername: h.ownerUsername,
            emailAddress: h.emailAddress,
            status: h.status,
            subscriptionStatus: h.subscriptionStatus,
            subscriptionEndDate: h.subscriptionEndDate,
          })),
        };
        localStorage.setItem('pms_hotel_status_broadcast', JSON.stringify(approvalPayload));
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('pms_hotel_approval_channel');
          bc.postMessage(approvalPayload);
          bc.close();
        }
      } catch {}
    };

    broadcastHotelApproval();
    waitForPendingSyncs().then(() => broadcastHotelApproval()).catch(() => {});

    updatedHotels.forEach(uh => {
      const oldH = prevHotels.find(h => h.id === uh.id);
      if (oldH && oldH.status !== uh.status) {
        const eventType = uh.status === 'Suspended' || uh.status === 'Rejected' ? 'suspension' : 'approval';
        const sev = uh.status === 'Approved' ? 'success' : 'warning';
        handleAddAuditLogDirectly(
          `Hotel ${uh.status}`,
          `Property "${uh.name}" (${uh.id}) status changed from "${oldH.status}" to "${uh.status}".`,
          uh.id
        );
        emitNotification({
          hotelId: uh.id,
          recipientRole: 'All',
          title: `Property Status Updated: ${uh.name}`,
          message: `${uh.name} status changed from "${oldH.status}" to "${uh.status}".`,
          type: eventType,
          severity: sev,
          linkPath: '/hotelowner/property',
          entityId: uh.id,
          dedupeKey: `${uh.id}:status:${uh.status}`,
        });
        emitNotification({
          hotelId: 'SUPERADMIN',
          recipientRole: 'SuperAdmin',
          title: `Hotel ${uh.status}: ${uh.name}`,
          message: `Platform status for ${uh.name} updated from "${oldH.status}" to "${uh.status}".`,
          type: eventType,
          severity: sev,
          linkPath: '/superadmin/hotels',
          entityId: uh.id,
          dedupeKey: `SUPERADMIN:${uh.id}:status:${uh.status}`,
        });
        showToast(`Hotel "${uh.name}" marked as ${uh.status}`, sev === 'success' ? 'success' : 'warning');
      } else if (
        oldH &&
        (oldH.subscriptionEndDate !== uh.subscriptionEndDate ||
          oldH.packageId !== uh.packageId ||
          oldH.subscriptionPlan !== uh.subscriptionPlan ||
          (Array.isArray(uh.subscriptionInvoices) ? uh.subscriptionInvoices.length : 0) >
            (Array.isArray(oldH.subscriptionInvoices) ? oldH.subscriptionInvoices.length : 0))
      ) {
        const latestSubInv =
          Array.isArray(uh.subscriptionInvoices) && uh.subscriptionInvoices.length > 0
            ? uh.subscriptionInvoices[0]
            : null;
        const invSuffix = latestSubInv
          ? ` Tax Invoice #${latestSubInv.invoiceNumber} (${latestSubInv.packageName} • ₹${Number(latestSubInv.totalAmount || 0).toLocaleString('en-IN')}) generated.`
          : '';
        handleAddAuditLogDirectly(
          'Subscription Plan Updated',
          `Property "${uh.name}" (${uh.id}) subscription updated to ${uh.subscriptionPlan} (Expires: ${uh.subscriptionEndDate || 'N/A'}).${invSuffix}`,
          uh.id
        );
        emitNotification({
          hotelId: uh.id,
          recipientRole: 'All',
          title: `Membership Renewed: ${uh.name}`,
          message: `${uh.name} membership is active on ${latestSubInv?.packageName || uh.subscriptionPlan} (Valid until ${uh.subscriptionEndDate || 'N/A'}).${invSuffix}`,
          type: 'subscription',
          severity: 'success',
          linkPath: '/hotelowner/subscription',
          entityId: uh.id,
          dedupeKey: `${uh.id}:sub:${uh.subscriptionPlan}:${uh.subscriptionEndDate}:${latestSubInv?.id || ''}`,
        });
        emitNotification({
          hotelId: 'SUPERADMIN',
          recipientRole: 'SuperAdmin',
          title: `Subscription Renewed: ${uh.name}`,
          message: `${uh.name} subscription updated to ${latestSubInv?.packageName || uh.subscriptionPlan} (Expires: ${uh.subscriptionEndDate || 'N/A'}).${invSuffix}`,
          type: 'subscription',
          severity: 'success',
          linkPath: '/superadmin/subscriptions',
          entityId: uh.id,
          dedupeKey: `SUPERADMIN:${uh.id}:sub:${uh.subscriptionPlan}:${uh.subscriptionEndDate}:${latestSubInv?.id || ''}`,
        });
        showToast('Subscription updated successfully', 'success');
      }
    });
  };

  const handleUpdateSingleHotel = (updatedHotel: Hotel) => {
    const updatedList = hotels.map(h => h.id === updatedHotel.id ? updatedHotel : h);
    handleUpdateGlobalHotels(updatedList);
    showToast('Property profile saved successfully', 'success');
  };

  const handleUpdateGlobalStaff = (updatedStaff: Staff[]) => {
    setRawStaff(updatedStaff);
    savePmsData({ staff: updatedStaff });
    showToast('Profile credentials updated successfully', 'success');
  };

  const handleUpdateAuditLogs = (updated: AuditLog[]) => {
    setRawAuditLogs(prev => {
      const existingIds = new Set(prev.map(a => a.id));
      const newlyAdded = updated
        .filter(a => a && a.id && !existingIds.has(a.id))
        .map(a => ({ ...a, hotelId: a.hotelId || selectedHotelId }));
      const merged = [...newlyAdded, ...prev];
      savePmsData({ auditLogs: merged });
      return merged;
    });
  };

  const handleUpdateRoomVerifications = (updated: RoomVerification[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawRoomVerifications.filter(v => (v.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(v => ({ ...v, hotelId: v.hotelId || targetHotel }))
    ];
    setRawRoomVerifications(merged);
    savePmsData({ roomVerifications: merged });
  };

  const handleUpdateRolePermissions = (updated: RolePermission[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawRolePermissions.filter(rp => (rp.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(rp => ({ ...rp, hotelId: rp.hotelId || targetHotel }))
    ];
    setRawRolePermissions(merged);
    savePmsData({ rolePermissions: merged });
  };

  const handleUpdateHotelSettings = (updated: HotelSettings) => {
    handleUpdateHotelSettingsState(updated);
  };

  const handleUpdateHotelSettingsState = (updated: HotelSettings) => {
    const updatedHotels = hotels.map(h => {
      if (h.id === selectedHotelId) {
        return {
          ...h,
          name: updated.name ?? h.name,
          logoUrl: updated.logoUrl ?? h.logoUrl,
          address: updated.address ?? h.address,
          gstNumber: updated.gstNumber ?? h.gstNumber,
          phoneNumber: updated.phoneNumber ?? h.phoneNumber,
          emailAddress: updated.emailAddress ?? h.emailAddress,
          website: updated.website ?? h.website,
          checkInTime: updated.checkInTime ?? h.checkInTime,
          checkOutTime: updated.checkOutTime ?? h.checkOutTime,
          earlyCheckInEnabled: updated.earlyCheckInEnabled !== undefined ? updated.earlyCheckInEnabled : (h.earlyCheckInEnabled ?? false),
          earlyCheckInType: updated.earlyCheckInType || h.earlyCheckInType || 'hourly',
          earlyCheckInHourlyRate: updated.earlyCheckInHourlyRate !== undefined ? Number(updated.earlyCheckInHourlyRate) : (h.earlyCheckInHourlyRate ?? 0),
          earlyCheckInFixedRate: updated.earlyCheckInFixedRate !== undefined ? Number(updated.earlyCheckInFixedRate) : (h.earlyCheckInFixedRate ?? 0),
          lateCheckOutEnabled: updated.lateCheckOutEnabled !== undefined ? updated.lateCheckOutEnabled : (h.lateCheckOutEnabled ?? false),
          lateCheckOutType: updated.lateCheckOutType || h.lateCheckOutType || 'hourly',
          lateCheckOutHourlyRate: updated.lateCheckOutHourlyRate !== undefined ? Number(updated.lateCheckOutHourlyRate) : (h.lateCheckOutHourlyRate ?? 0),
          lateCheckOutFixedRate: updated.lateCheckOutFixedRate !== undefined ? Number(updated.lateCheckOutFixedRate) : (h.lateCheckOutFixedRate ?? 0),
          lateCheckOutPercent: updated.lateCheckOutPercent !== undefined ? Number(updated.lateCheckOutPercent) : (h.lateCheckOutPercent ?? 0),
          timeZone: updated.timeZone ?? h.timeZone,
          dateFormat: updated.dateFormat ?? h.dateFormat,
          businessDate: updated.businessDate ?? h.businessDate,
          lastNightAuditAt: updated.lastNightAuditAt ?? h.lastNightAuditAt,
          isGstEnabled: updated.isGstEnabled !== undefined ? updated.isGstEnabled : h.isGstEnabled,
          defaultGstRate: updated.defaultGstRate !== undefined ? Number(updated.defaultGstRate) : h.defaultGstRate,
          foodGstRate: updated.foodGstRate !== undefined ? Number(updated.foodGstRate) : h.foodGstRate,
          inHouseKitchenAvailable:
            updated.inHouseKitchenAvailable !== undefined
              ? Boolean(updated.inHouseKitchenAvailable)
              : h.inHouseKitchenAvailable,
          inHouseRestaurantAvailable:
            updated.inHouseRestaurantAvailable !== undefined
              ? Boolean(updated.inHouseRestaurantAvailable)
              : h.inHouseRestaurantAvailable,
          posOutletName:
            updated.posOutletName !== undefined ? updated.posOutletName : h.posOutletName,
          posA4InvoiceEnabled:
            updated.posA4InvoiceEnabled !== undefined
              ? Boolean(updated.posA4InvoiceEnabled)
              : (h.posA4InvoiceEnabled ?? true),
          posDefaultInvoiceFormat:
            updated.posDefaultInvoiceFormat !== undefined
              ? updated.posDefaultInvoiceFormat
              : (h.posDefaultInvoiceFormat ?? 'thermal'),
          posFssaiNumber: updated.posFssaiNumber !== undefined ? updated.posFssaiNumber : h.posFssaiNumber,
          posLogoUrl: updated.posLogoUrl !== undefined ? updated.posLogoUrl : h.posLogoUrl,
          posRestaurantName:
            updated.posRestaurantName !== undefined ? updated.posRestaurantName : h.posRestaurantName,
          posPricesIncludeGst:
            updated.posPricesIncludeGst !== undefined ? Boolean(updated.posPricesIncludeGst) : h.posPricesIncludeGst,
          gstSlabs: Array.isArray(updated.gstSlabs) && updated.gstSlabs.length > 0 ? updated.gstSlabs : h.gstSlabs,
          // Single Bill Calculator settings (My Profile Settings → Billing)
          invoicePrefix: updated.invoicePrefix !== undefined ? updated.invoicePrefix : h.invoicePrefix,
          nextInvoiceSequence: updated.nextInvoiceSequence !== undefined ? Number(updated.nextInvoiceSequence) : h.nextInvoiceSequence,
          invoiceNumberingSettings:
            updated.invoiceNumberingSettings !== undefined
              ? updated.invoiceNumberingSettings
              : h.invoiceNumberingSettings,
          roomRateIncludesGst: updated.roomRateIncludesGst !== undefined ? Boolean(updated.roomRateIncludesGst) : h.roomRateIncludesGst,
          taxOnAncillary: updated.taxOnAncillary !== undefined ? Boolean(updated.taxOnAncillary) : h.taxOnAncillary,
          waterBottleEnabled:
            updated.waterBottleEnabled !== undefined
              ? Boolean(updated.waterBottleEnabled)
              : (h.waterBottleEnabled ?? false),
          waterBottleRate: updated.waterBottleRate !== undefined ? Number(updated.waterBottleRate) : h.waterBottleRate,
          grcPrefix: updated.grcPrefix !== undefined ? updated.grcPrefix : h.grcPrefix,
          nextGrcSequence: updated.nextGrcSequence !== undefined ? Number(updated.nextGrcSequence) : h.nextGrcSequence,
          autoMarkDirtyOnCheckout:
            updated.autoMarkDirtyOnCheckout !== undefined
              ? Boolean(updated.autoMarkDirtyOnCheckout)
              : (h.autoMarkDirtyOnCheckout ?? true),
          allowBackDatedCheckIn:
            updated.allowBackDatedCheckIn !== undefined
              ? Boolean(updated.allowBackDatedCheckIn)
              : (h.allowBackDatedCheckIn ?? false),
          customFloors: Array.isArray(updated.customFloors)
            ? updated.customFloors
            : h.customFloors,
          grcTerms: Array.isArray(updated.grcTerms) ? updated.grcTerms : h.grcTerms,
          placeOfSupply: updated.placeOfSupply !== undefined ? updated.placeOfSupply : h.placeOfSupply,
          panNumber: updated.panNumber !== undefined ? updated.panNumber : h.panNumber,
          invoiceConditions: updated.invoiceConditions
            ? normalizeInvoiceConditions(updated.invoiceConditions, {
                isGstEnabled: updated.isGstEnabled ?? h.isGstEnabled ?? true,
                defaultGstRate: updated.defaultGstRate ?? h.defaultGstRate ?? 5
              })
            : h.invoiceConditions
        };
      }
      return h;
    });
    setHotels(updatedHotels);
    savePmsData({ hotels: updatedHotels });
    handleAddAuditLogDirectly(
      'Hotel Settings Updated',
      `Updated hotel profile & dynamic GST configuration for "${updated.name}" (GST Enabled: ${updated.isGstEnabled !== false ? 'Yes' : 'No'}, Default Room GST: ${updated.defaultGstRate ?? 5}%, GSTIN: ${updated.gstNumber || 'N/A'}).`
    );
    showToast('Dynamic GST & Hotel Settings saved successfully', 'success');
  };

  const handleAddAuditLogDirectly = (
    action: string,
    details: string,
    targetHotelIdOverride?: string,
    actorOverride?: { username?: string; role?: string }
  ) => {
    const cleanAction = String(action || '').trim();
    const cleanDetails = String(details || '').trim();
    if (!cleanAction && !cleanDetails) return;

    const effectiveRole = String(
      actorOverride?.role || currentRole || sessionStorage.getItem('pms_role') || 'Admin'
    ).trim();
    const rawUser = String(
      actorOverride?.username || loggedInUser || sessionStorage.getItem('pms_user') || effectiveRole
    ).trim();
    const effectiveUser = rawUser || effectiveRole;
    const performedBy = `${effectiveUser} (${effectiveRole})`;
    const effectiveHotelId =
      targetHotelIdOverride ||
      (effectiveRole === 'SuperAdmin' ? selectedHotelId || 'SUPERADMIN' : selectedHotelId || 'hotel-1');

    auditSeqRef.current = (auditSeqRef.current + 1) % 1_000_000;
    const seqStr = String(auditSeqRef.current).padStart(4, '0');
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const newId = `AUD-${nowMs}-${seqStr}-${Math.random().toString(36).slice(2, 6)}`;

    const newLog: AuditLog = {
      id: newId,
      hotelId: effectiveHotelId,
      action: cleanAction || 'System Action',
      performedBy,
      actorId: `${effectiveRole.toLowerCase()}:${effectiveUser}`,
      actorUsername: effectiveUser,
      actorRole: effectiveRole,
      outcome: 'success',
      details: cleanDetails,
      dateTime: nowIso,
      persistedAt: nowIso
    };

    setRawAuditLogs(prev => {
      // Prevent duplicate entries within 3-second window for identical (hotelId, action, details)
      const isDup = prev.some(existing => {
        if (!existing) return false;
        if ((existing.hotelId || 'hotel-1') !== effectiveHotelId) return false;
        if (
          String(existing.action || '').trim().toLowerCase() === cleanAction.toLowerCase() &&
          String(existing.details || '').trim() === cleanDetails
        ) {
          const existingMs = Date.parse(existing.dateTime || '');
          if (!isNaN(existingMs) && Math.abs(nowMs - existingMs) < 3000) {
            return true;
          }
        }
        return false;
      });
      if (isDup) return prev;

      const updated = [newLog, ...prev];
      savePmsData({ auditLogs: updated });
      return updated;
    });

    appendAuditLogToCloud({
      id: newLog.id,
      hotelId: effectiveHotelId,
      action: newLog.action,
      details: newLog.details
    }).catch(() => {});
  };

  const handleMoveToDeletedFolder = (item: Omit<DeletedItemRecord, 'id' | 'deletedAt' | 'deletedBy'>) => {
    const actorUser = String(loggedInUser || sessionStorage.getItem('pms_user') || currentRole).trim();
    const newRecord: DeletedItemRecord = {
      id: `DEL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hotelId: effectiveTenantHotelId,
      deletedAt: new Date().toLocaleString(),
      deletedBy: `${actorUser} (${currentRole})`,
      ...item
    };
    const updated = [newRecord, ...rawDeletedItems];
    setRawDeletedItems(updated);
    savePmsData({ deletedItems: updated });
    handleAddAuditLogDirectly(
      `${item.itemType} Moved to Deleted Folder`,
      `Moved ${item.itemType} #${item.itemId} (${item.guestName || item.title}) to Deleted Folder. Data preserved safely.`
    );
    showToast(`${item.itemType} #${item.itemId} moved to Deleted Folder. You can restore it anytime.`, 'info');
  };

  const handleRestoreDeletedItem = (deletedItem: DeletedItemRecord) => {
    if (deletedItem.itemType === 'Booking' && deletedItem.data) {
      const restoredBooking: Booking = deletedItem.data;
      const linked = (deletedItem as any)?.metadata?.linkedCheckin || (restoredBooking as any)?.linkedCheckin;
      setRawBookings(prev => [restoredBooking, ...prev.filter(b => b.id !== restoredBooking.id)]);
      if (linked) {
        setRawCheckins(prev => [linked, ...prev.filter(c => c.id !== linked.id)]);
        savePmsData({
          bookings: [restoredBooking, ...rawBookings.filter(b => b.id !== restoredBooking.id)],
          checkins: [linked, ...rawCheckins.filter(c => c.id !== linked.id)],
        });
      } else {
        savePmsData({ bookings: [restoredBooking, ...rawBookings.filter(b => b.id !== restoredBooking.id)] });
      }
      if (restoredBooking.roomNumber && restoredBooking.checkInDate === getTodayIst()) {
        const updatedRooms = rooms.map(r => r.number === restoredBooking.roomNumber && r.status === 'Available' ? { ...r, status: 'Reserved' as const } : r);
        handleUpdateRooms(updatedRooms);
      }
    } else if (deletedItem.itemType === 'Guest' && deletedItem.data) {
      const restoredGuest: GuestCheckIn = deletedItem.data;
      setRawCheckins(prev => [restoredGuest, ...prev.filter(c => c.id !== restoredGuest.id)]);
      savePmsData({ checkins: [restoredGuest, ...rawCheckins.filter(c => c.id !== restoredGuest.id)] });
    } else if (deletedItem.itemType === 'Invoice' && deletedItem.data) {
      const restoredInv: Invoice = deletedItem.data;
      setRawInvoices(prev => [restoredInv, ...prev.filter(i => i.id !== restoredInv.id)]);
      savePmsData({ invoices: [restoredInv, ...rawInvoices.filter(i => i.id !== restoredInv.id)] });
    }

    const updated = rawDeletedItems.filter(d => d.id !== deletedItem.id);
    setRawDeletedItems(updated);
    savePmsData({ deletedItems: updated });
    handleAddAuditLogDirectly(
      `${deletedItem.itemType} Restored from Deleted Folder`,
      `Restored ${deletedItem.itemType} #${deletedItem.itemId} (${deletedItem.guestName || deletedItem.title}) back to active records.`
    );
    showToast(`Successfully restored ${deletedItem.itemType} #${deletedItem.itemId}!`, 'success');
  };

  const handlePermanentDelete = (deletedId: string) => {
    const item = rawDeletedItems.find(d => d.id === deletedId);
    const updated = rawDeletedItems.filter(d => d.id !== deletedId);
    setRawDeletedItems(updated);
    savePmsData({ deletedItems: updated });
    if (item) {
      handleAddAuditLogDirectly(
        `Permanent Delete Executed`,
        `Authorized permanent erase of ${item.itemType} #${item.itemId} (${item.guestName || item.title}) from Deleted Folder.`
      );
    }
    showToast('Record permanently deleted from Recycle Bin.', 'info');
  };

  const handleAddRoomVerification = (verification: RoomVerification) => {
    const updated = [verification, ...rawRoomVerifications];
    setRawRoomVerifications(updated);
    savePmsData({ roomVerifications: updated });
  };

  const handleUpdateSystemWebsite = (updated: SystemWebsiteConfig) => {
    setSystemWebsite(updated);
    savePmsData({ systemWebsite: updated });
    handleAddAuditLogDirectly(
      'Website CMS Updated',
      `Updated public website CMS configuration for "${updated.businessName || 'DirectStay'}".`
    );
  };

  const handleUpdateLaundryItems = (updated: LaundryItemMaster[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawLaundryItems.filter(l => (l.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(l => ({ ...l, hotelId: l.hotelId || targetHotel }))];
    setRawLaundryItems(merged);
    savePmsData({ laundryItems: merged });
  };

  const handleUpdateLaundryOrders = (updated: LaundryOrder[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawLaundryOrders.filter(o => (o.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(o => ({ ...o, hotelId: o.hotelId || targetHotel }))
    ];
    setRawLaundryOrders(merged);
    savePmsData({ laundryOrders: merged });
  };

  const handleUpdateLostAndFoundItems = (updated: LostAndFoundItem[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawLostAndFoundItems.filter(i => (i.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(i => ({ ...i, hotelId: i.hotelId || targetHotel }))
    ];
    setRawLostAndFoundItems(merged);
    savePmsData({ lostAndFoundItems: merged });
  };

  const handleUpdateCleaningLogs = (updated: HousekeepingCleaningLog[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawCleaningLogs.filter(l => (l.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(l => ({ ...l, hotelId: l.hotelId || targetHotel }))
    ];
    setRawCleaningLogs(merged);
    savePmsData({ cleaningLogs: merged });
  };

  const handleUpdateTravelAgents = (updated: TravelAgent[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawTravelAgents.filter(a => (a.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(a => ({ ...a, hotelId: a.hotelId || targetHotel }))
    ];
    setRawTravelAgents(merged);
    savePmsData({ travelAgents: merged });
  };

  const handleUpdateAgentCommissionPayments = (updated: AgentCommissionPayment[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawAgentCommissionPayments.filter(p => (p.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(p => ({ ...p, hotelId: p.hotelId || targetHotel }))
    ];
    setRawAgentCommissionPayments(merged);
    savePmsData({ agentCommissionPayments: merged });
  };

  const handleUpdatePosAdvanceBookings = (updated: FoodAdvanceBooking[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawPosAdvanceBookings.filter(fb => (fb.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(fb => ({ ...fb, hotelId: fb.hotelId || targetHotel }))
    ];
    setRawPosAdvanceBookings(merged);
    savePmsData({ posAdvanceBookings: merged });
  };

  const handleUpdatePosCategories = (updated: PosCategory[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawPosCategories.filter(c => (c.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(c => ({ ...c, hotelId: c.hotelId || targetHotel }))
    ];
    setRawPosCategories(merged);
    savePmsData({ posCategories: merged });
  };

  const handleUpdatePosTables = (updated: PosTableRecord[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawPosTables.filter(t => (t.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(t => ({ ...t, hotelId: t.hotelId || targetHotel }))
    ];
    setRawPosTables(merged);
    savePmsData({ posTables: merged });
  };

  const handleUpdateLeaveRequests = (updated: StaffLeaveRequest[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawLeaveRequests.filter(lr => (lr.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(lr => ({ ...lr, hotelId: lr.hotelId || targetHotel }))
    ];
    setRawLeaveRequests(merged);
    savePmsData({ leaveRequests: merged });
  };

  // Nav tab router
  // Same apply path as login hydration (see handleLogin), used by live multi-device sync
  liveSyncApplyRef.current = (data: Record<string, any>) => {
    savePmsData(data, true);
    applyAllPmsData(data, false, true);
  };
  liveSyncBadgeRef.current = () => {
    void refreshNotificationBadge();
  };

  // Safe binders for deep check-ins
  const handleSetSelectedForCheckin = (bk: Booking | null) => {
    setSelectedBookingForCheckin(bk);
    setActiveTab('frontDesk');
    setFrontDeskSubTab('checkin');
    try {
      if (window.location.pathname !== '/admin/frontDesk/checkin') {
        window.history.pushState({}, '', '/admin/frontDesk/checkin');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore navigation history errors
    }
  };

  const handleSetSelectedForInvoice = (bk: Booking | null) => {
    setSelectedBookingForInvoice(bk);
    setActiveTab('frontDesk');
    setFrontDeskSubTab('billing');
  };

  const handleNavigateNotificationLink = (linkPath: string) => {
    if (!linkPath) return;
    window.history.pushState({}, '', linkPath);
    syncStateFromLocation(linkPath, isAuthenticated, currentRole);
  };

  const handleOpenSingleNotification = (notif: AppNotification) => {
    if (!notif) return;
    if (!notif.isRead) {
      handleMarkNotificationAsRead(notif.id);
    }
    setNotificationPageFilter('all');
    setNotificationTypeFilter('all');

    const visibleList = filterNotificationsForRoleAndHotel(
      rawNotifications,
      currentRole,
      selectedHotelId
    );
    const idx = visibleList.findIndex(n => n.id === notif.id);
    if (idx >= 0) {
      setNotificationPage(Math.floor(idx / 10) + 1);
    } else {
      setNotificationPage(1);
    }

    setSelectedNotificationId(notif.id);
    setActiveTab('notifications');

    const notifCenterPath =
      currentRole === 'SuperAdmin'
        ? '/superadmin/notifications'
        : currentRole === 'Owner'
        ? '/hotelowner/notifications'
        : '/admin/notifications';
    window.history.pushState({}, '', notifCenterPath);
  };

  const handleSwitchPortalLogin = (mode: LoginPortalMode) => {
    if (mode === 'superadmin') {
      window.history.pushState({}, '', '/superadmin');
      syncStateFromLocation('/superadmin', isAuthenticated, currentRole);
    } else if (mode === 'hotelowner') {
      window.history.pushState({}, '', '/hotelowner');
      syncStateFromLocation('/hotelowner', isAuthenticated, currentRole);
    } else if (mode === 'admin') {
      window.history.pushState({}, '', '/admin');
      syncStateFromLocation('/admin', isAuthenticated, currentRole);
    } else {
      setPortalLoginMode(null);
      setUnauthView('login');
      window.history.pushState({}, '', '/login');
    }
  };


  return {
    handleUpdateGlobalHotels,
    handleUpdateSingleHotel,
    handleUpdateGlobalStaff,
    handleUpdateAuditLogs,
    handleUpdateRoomVerifications,
    handleUpdateRolePermissions,
    handleUpdateHotelSettings,
    handleUpdateHotelSettingsState,
    handleAddAuditLogDirectly,
    handleMoveToDeletedFolder,
    handleRestoreDeletedItem,
    handlePermanentDelete,
    handleAddRoomVerification,
    handleUpdateSystemWebsite,
    handleUpdateLaundryItems,
    handleUpdateLaundryOrders,
    handleUpdateLostAndFoundItems,
    handleUpdateCleaningLogs,
    handleUpdateTravelAgents,
    handleUpdateAgentCommissionPayments,
    handleUpdatePosAdvanceBookings,
    handleUpdatePosCategories,
    handleUpdatePosTables,
    handleUpdateLeaveRequests,
    handleSetSelectedForCheckin,
    handleSetSelectedForInvoice,
    handleNavigateNotificationLink,
    handleOpenSingleNotification,
    handleSwitchPortalLogin,
  };
}
