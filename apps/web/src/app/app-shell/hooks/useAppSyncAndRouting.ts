import { getPmsData, savePmsData, INITIAL_SYSTEM_WEBSITE } from '../../../data/dummyData';
import { fetchAllFromSupabase, syncAllToSupabase, markDbHydrated, createNotificationApi, markNotificationReadApi, markAllNotificationsReadApi } from '../../../data/supabaseClient';
import { showToast } from '@directstay/shared/lib/toast';
import { Room, UserRole, Hotel, AppNotification, NotificationEventType } from '@directstay/shared/types/pms';
import { filterNotificationsForRoleAndHotel } from '../../../features/notifications/NotificationBellAndDrawer';
import { mapPosPathToSubTab } from '../../../features/pos/posConfigHelpers';
import { PUBLIC_SEO_PAGES, resolvePublicSeoPageFromPath, trackSeoConversionEvent } from '../../../features/public-site/seoManager';
import { setClientKnownStateRevision } from '../../../data/billingApi';
import { SUPERADMIN_ROUTE_ALIASES, OWNER_ROUTE_ALIASES, ADMIN_ROUTE_ALIASES, getRoleBasePath, writeFastSessionSnapshot, isAccountDeletionPath } from '../routingAndSnapshots';

export function useAppSyncAndRouting(ctx: any): any {
  const {
    setHotels,
    setPackages,
    setCustomPages,
    selectedHotelId,
    setSelectedHotelId,
    setIsStandalonePosMode,
    setSystemWebsite,
    setSuperAdminSubTab,
    setOwnerSubTab,
    setRawNotifications,
    setIsNotFoundRoute,
    setPublicHotelBookingId,
    setPublicDigitalMenuHotelId,
    hasStoredValidAuth,
    setIsPublicWebsiteForced,
    setIsPrototypeWebsite,
    setPortalLoginMode,
    setUnauthView,
    setPublicSeoPage,
    setSelectedBlogSlug,
    setIsInitialHydrating,
    setRawRooms,
    setRawBookings,
    setRawCheckins,
    setRawInvoices,
    setRawExpenses,
    setRawHandovers,
    setRawPolicies,
    setRawWaterBottles,
    setRawStaff,
    setRawAuditLogs,
    setRawRoomVerifications,
    setRawRolePermissions,
    setRawInventoryProducts,
    setRawInventoryCategories,
    setRawInventorySuppliers,
    setRawInventoryPurchases,
    setRawInventoryStockMovements,
    setRawPosItems,
    setRawPosOrders,
    setRawPettyCash,
    setRawCashBankAccounts,
    setRawFinanceVouchers,
    setRawVendors,
    setRawOwnerPayments,
    setRawReimbursements,
    setRawDailyClosings,
    setRawLaundryItems,
    setRawLaundryOrders,
    setRawLostAndFoundItems,
    setRawCleaningLogs,
    setRawDeletedItems,
    setRawTravelAgents,
    setRawAgentCommissionPayments,
    setRawPosAdvanceBookings,
    setRawPosCategories,
    setRawPosTables,
    setRawLeaveRequests,
    setFinanceSubTab,
    setFrontDeskSubTab,
    setGuestUserListSubTab,
    setRoomSubTab,
    setHousekeepingSubTab,
    setPosSubTab,
    setInventorySubTab,
    setOtaSubTab,
    setReportsSubTab,
    setStaffSubTab,
    setInvoiceSubTab,
    setProfileSection,
    setActiveTab,
    currentRole,
    setCurrentRole,
    setIsSyncingCloud,
    setSyncToastMessage,
    setNotificationBadge,
  } = ctx;

  const emitNotification = (params: {
    hotelId: string;
    recipientRole: 'SuperAdmin' | 'Admin' | 'Owner' | 'All';
    title: string;
    message: string;
    type: NotificationEventType;
    severity?: 'info' | 'success' | 'warning' | 'error';
    linkPath?: string;
    entityId?: string;
    dedupeKey?: string;
  }) => {
    const dedupeKey =
      params.dedupeKey ||
      `${params.hotelId}:${params.recipientRole}:${params.type}:${params.entityId || ''}:${params.title}`;

    const newNotif: AppNotification = {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      hotelId: params.hotelId,
      recipientRole: params.recipientRole,
      title: params.title,
      message: params.message,
      type: params.type,
      severity: params.severity || 'info',
      isRead: false,
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      linkPath: params.linkPath,
      entityId: params.entityId,
      dedupeKey,
    };

    setRawNotifications(prev => {
      if (prev.some(n => n.dedupeKey && n.dedupeKey === dedupeKey)) {
        return prev;
      }
      const updated = [newNotif, ...prev];
      savePmsData({ notifications: updated }, true);
      return updated;
    });

    // Persist & broadcast via centralized backend notification service
    createNotificationApi({
      id: newNotif.id,
      hotelId: newNotif.hotelId,
      recipientRole: newNotif.recipientRole,
      title: newNotif.title,
      message: newNotif.message,
      type: newNotif.type,
      severity: newNotif.severity,
      linkPath: newNotif.linkPath,
      entityId: newNotif.entityId,
      dedupeKey,
    }).catch(() => {});
  };

  const handleMarkNotificationAsRead = (notificationId: string) => {
    setRawNotifications(prev => {
      const wasUnread = prev.some(n => n.id === notificationId && !n.isRead);
      if (wasUnread) setNotificationBadge(count => Math.max(0, count - 1));
      const updated = prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n);
      savePmsData({ notifications: updated }, true);
      return updated;
    });
    markNotificationReadApi(notificationId).catch(() => {});
  };

  const handleMarkAllNotificationsAsRead = () => {
    setNotificationBadge(0);
    setRawNotifications(prev => {
      const visibleIds = new Set(
        filterNotificationsForRoleAndHotel(prev, currentRole, selectedHotelId).map(n => n.id)
      );
      const updated = prev.map(n => visibleIds.has(n.id) ? { ...n, isRead: true } : n);
      savePmsData({ notifications: updated });
      return updated;
    });
    markAllNotificationsReadApi().catch(() => {});
    showToast('All notifications marked as read', 'success');
  };


  const applyAllPmsData = (data: Record<string, any>, isClear = false, fromServer = false) => {
    if (
      data &&
      fromServer &&
      !isClear &&
      (Array.isArray(data.hotels) || data.systemWebsite || Array.isArray(data.bookings) || Array.isArray(data.rooms))
    ) {
      if (data._stateRevision !== undefined) {
        setClientKnownStateRevision(Number(data._stateRevision));
      }
      markDbHydrated(true);
      writeFastSessionSnapshot(data);
      setIsInitialHydrating(false);
    }
    if (Array.isArray(data.hotels)) {
      setHotels(data.hotels);
      if (data.hotels.length > 0) {
        setSelectedHotelId(prev => {
          const savedRole =
            typeof window !== 'undefined'
              ? sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role') || ''
              : '';
          const savedHotelId =
            typeof window !== 'undefined'
              ? sessionStorage.getItem('pms_hotel_id') || localStorage.getItem('pms_hotel_id') || ''
              : '';
          if (data.hotels.some((h: Hotel) => h.id === prev)) return prev;
          if (savedHotelId && data.hotels.some((h: Hotel) => h.id === savedHotelId)) return savedHotelId;
          // Never overwrite an authenticated tenant's hotelId with local seed's hotel-1 before server hydration completes
          if (!fromServer && prev) return prev;
          if (!fromServer && savedRole && savedRole !== 'SuperAdmin' && savedHotelId) return savedHotelId;
          return data.hotels[0].id;
        });
      }
    }
    if (Array.isArray(data.packages) && data.packages.length > 0) setPackages(data.packages);
    if (Array.isArray(data.customPages)) setCustomPages(data.customPages);
    if (Array.isArray(data.rooms)) {
      const cleanedRooms = data.rooms.filter((r: Room) =>
        !(
          !r.bedType &&
          !r.floor &&
          ((r.category === 'Standard' && r.rate === 1800 && r.extraPersonCharge === 400) ||
            (r.category === 'Deluxe' && r.rate === 3500 && r.extraPersonCharge === 600) ||
            (r.category === 'Executive Suite' && r.rate === 6500 && r.extraPersonCharge === 1000) ||
            (r.category === 'Presidential Suite' && r.rate === 12000 && r.extraPersonCharge === 1500))
        )
      );
      setRawRooms(cleanedRooms);
      if (cleanedRooms.length !== data.rooms.length) {
        savePmsData({ rooms: cleanedRooms }, true);
      }
    }
    if (Array.isArray(data.bookings)) setRawBookings(data.bookings);
    if (Array.isArray(data.checkins)) setRawCheckins(data.checkins);
    if (Array.isArray(data.invoices)) setRawInvoices(data.invoices);
    if (Array.isArray(data.expenses)) setRawExpenses(data.expenses);
    if (Array.isArray(data.handovers)) setRawHandovers(data.handovers);
    if (Array.isArray(data.policies)) setRawPolicies(data.policies);
    if (Array.isArray(data.waterBottles)) setRawWaterBottles(data.waterBottles);
    if (Array.isArray(data.staff)) setRawStaff(data.staff);
    if (Array.isArray(data.auditLogs)) setRawAuditLogs(data.auditLogs);
    if (Array.isArray(data.roomVerifications)) setRawRoomVerifications(data.roomVerifications);
    if (Array.isArray(data.rolePermissions) && data.rolePermissions.length > 0) setRawRolePermissions(data.rolePermissions);
    if (Array.isArray(data.inventoryProducts)) {
      setRawInventoryProducts(
        data.inventoryProducts.filter(
          p => !((p.id?.startsWith('inv-prod-water-') || p.sku === 'WATER-1L') && Number(p.currentStock || 0) === 0)
        )
      );
    }
    if (Array.isArray(data.inventoryCategories) && data.inventoryCategories.length > 0) setRawInventoryCategories(data.inventoryCategories);
    if (Array.isArray(data.inventorySuppliers)) setRawInventorySuppliers(data.inventorySuppliers);
    if (Array.isArray(data.inventoryPurchases)) setRawInventoryPurchases(data.inventoryPurchases);
    if (Array.isArray(data.inventoryStockMovements)) setRawInventoryStockMovements(data.inventoryStockMovements);
    if (Array.isArray(data.posItems)) setRawPosItems(data.posItems);
    if (Array.isArray(data.posOrders)) setRawPosOrders(data.posOrders);
    if (Array.isArray(data.pettyCash)) setRawPettyCash(data.pettyCash);
    if (Array.isArray(data.cashBankAccounts)) setRawCashBankAccounts(data.cashBankAccounts);
    if (Array.isArray(data.vouchers)) setRawFinanceVouchers(data.vouchers);
    if (Array.isArray(data.vendors)) setRawVendors(data.vendors);
    if (Array.isArray(data.ownerPayments)) setRawOwnerPayments(data.ownerPayments);
    if (Array.isArray(data.reimbursements)) setRawReimbursements(data.reimbursements);
    if (Array.isArray(data.dailyClosings)) setRawDailyClosings(data.dailyClosings);
    if (Array.isArray(data.laundryItems) && data.laundryItems.length > 0) setRawLaundryItems(data.laundryItems);
    if (Array.isArray(data.laundryOrders)) setRawLaundryOrders(data.laundryOrders);
    if (Array.isArray(data.lostAndFoundItems)) setRawLostAndFoundItems(data.lostAndFoundItems);
    if (Array.isArray(data.cleaningLogs)) setRawCleaningLogs(data.cleaningLogs);
    if (data.systemWebsite) setSystemWebsite({ ...INITIAL_SYSTEM_WEBSITE, ...data.systemWebsite });
    if (Array.isArray(data.notifications)) setRawNotifications(data.notifications);
    if (Array.isArray(data.deletedItems)) setRawDeletedItems(data.deletedItems);
    if (Array.isArray(data.travelAgents)) setRawTravelAgents(data.travelAgents);
    if (Array.isArray(data.agentCommissionPayments)) setRawAgentCommissionPayments(data.agentCommissionPayments);
    if (Array.isArray(data.posAdvanceBookings)) setRawPosAdvanceBookings(data.posAdvanceBookings);
    if (Array.isArray(data.posCategories)) setRawPosCategories(data.posCategories);
    if (Array.isArray(data.posTables)) setRawPosTables(data.posTables);
    if (Array.isArray(data.leaveRequests)) setRawLeaveRequests(data.leaveRequests);
  };

  const handleClearCacheAndSync = async () => {
    setIsSyncingCloud(true);
    setSyncToastMessage(null);
    try {
      const cloudData = await fetchAllFromSupabase();
      if (cloudData && Object.keys(cloudData).length > 0) {
        savePmsData(cloudData, true);
        applyAllPmsData(cloudData, false, true);
        setSyncToastMessage('Latest MongoDB Atlas Cloud database data synchronized.');
      } else {
        const currentState = getPmsData();
        await syncAllToSupabase(currentState);
        setSyncToastMessage('Database state synchronized to MongoDB Atlas Cloud.');
      }
    } catch (e) {
      setSyncToastMessage('Database state refreshed.');
    } finally {
      setIsSyncingCloud(false);
      setTimeout(() => setSyncToastMessage(null), 4500);
    }
  };

  // Evaluate and apply browser URL route
  const syncStateFromLocation = (pathInput?: string, authOverride?: boolean, roleOverride?: UserRole) => {
    if (typeof window === 'undefined') return;
    const isAuth = authOverride !== undefined ? authOverride : hasStoredValidAuth();
    const role = (roleOverride || (sessionStorage.getItem('pms_role') as UserRole) || (localStorage.getItem('pms_role') as UserRole) || 'SuperAdmin') as UserRole;

    const rawPath = pathInput ?? window.location.pathname;
    const cleanPath = (rawPath || '/').replace(/\/+$/, '') || '/';
    const segments = cleanPath.split('/').filter(Boolean);
    const searchParams = new URLSearchParams(window.location.search);
    const hash = window.location.hash.toLowerCase();
    const hasLoginQuery = searchParams.get('view') === 'login' || searchParams.has('login') || hash === '#login' || hash.includes('login');
    const hotelBookingQuery = searchParams.get('hotelBooking');
    const digitalMenuQuery = searchParams.get('digitalMenu');

    // Public account-deletion page is rendered by AppPublicAndAuthGates; never treat it as a 404.
    if (isAccountDeletionPath(cleanPath)) {
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      return;
    }

    // Direct Hotel Digital Menu Page (`/?digitalMenu=<id>`, `/digital-menu/<id>`, `/menu/<id>`)
    if (
      digitalMenuQuery !== null ||
      segments[0]?.toLowerCase() === 'digital-menu' ||
      segments[0]?.toLowerCase() === 'menu'
    ) {
      const targetMenuHotelId = digitalMenuQuery || segments[1] || selectedHotelId || 'hotel-1';
      // Keep the room of a room-wise QR (`?room=101`); the address bar can be cleaned up later on.
      try {
        const qrRoom = new URLSearchParams(window.location.search).get('room');
        const roomKey = `ds_menu_room:${targetMenuHotelId}`;
        if (qrRoom && qrRoom.trim()) window.sessionStorage.setItem(roomKey, qrRoom.trim().slice(0, 40));
        else window.sessionStorage.removeItem(roomKey);
      } catch { /* storage blocked: the guest types the room */ }
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      setPublicDigitalMenuHotelId(targetMenuHotelId);
      return;
    } else {
      setPublicDigitalMenuHotelId(null);
    }

    // Direct Hotel Booking Page (`/?hotelBooking=<id>` or `/book/<id>`)
    if (hotelBookingQuery || (segments[0]?.toLowerCase() === 'book' && segments[1])) {
      const targetBookHotelId = hotelBookingQuery || segments[1];
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      setPublicHotelBookingId(targetBookHotelId);
      return;
    } else {
      setPublicHotelBookingId(null);
    }

    // 1. Root '/' or '/login' or '/prototype'
    if (segments[0]?.toLowerCase() === 'prototype' || segments[0]?.toLowerCase() === 'mobile-prototype') {
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      setIsPrototypeWebsite(true);
      sessionStorage.setItem('pms_website_prototype', 'true');
      const subPath = '/' + segments.slice(1).join('/');
      const protoSeoRoute = segments.length > 1 ? resolvePublicSeoPageFromPath(subPath) : null;
      setPublicSeoPage(protoSeoRoute?.pageKey || 'home');
      if (!isAuth) {
        setUnauthView('front-website');
        setIsPublicWebsiteForced(false);
      } else {
        setIsPublicWebsiteForced(true);
      }
      return;
    }

    if (segments.length === 0) {
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      setIsPrototypeWebsite(true);
      setPublicSeoPage('home');
      if (hasLoginQuery) {
        if (isAuth) {
          const target = getRoleBasePath(role);
          window.history.replaceState({}, '', target);
          setIsPublicWebsiteForced(false);
          syncStateFromLocation(target, isAuth, role);
        } else {
          window.history.replaceState({}, '', '/login');
          setUnauthView('login');
        }
        return;
      }
      if (window.location.hash) {
        window.history.replaceState({}, '', '/');
      }
      if (!isAuth) {
        setUnauthView('front-website');
        setIsPublicWebsiteForced(false);
      } else {
        setIsPublicWebsiteForced(true);
      }
      return;
    }

    // 1b. Public SEO Pages (/features/, /pricing/, /free-trial/, /hotel-reservation-software/, /hotel-billing-software/, /about/, /contact/, /gallery/, /privacy-policy/, /blog/, /blog/:slug, etc.)
    const seoRoute = resolvePublicSeoPageFromPath(cleanPath);
    if (seoRoute.pageKey) {
      setIsNotFoundRoute(false);
      setPortalLoginMode(null);
      setIsPrototypeWebsite(true);
      setPublicSeoPage(seoRoute.pageKey);
      if (seoRoute.blogSlug) {
        setSelectedBlogSlug(seoRoute.blogSlug);
      } else if (seoRoute.pageKey === 'blog') {
        setSelectedBlogSlug(null);
      }
      if (seoRoute.redirectToPath) {
        window.history.replaceState({}, '', seoRoute.redirectToPath);
      }
      if (seoRoute.pageKey === 'pricing') {
        trackSeoConversionEvent('pricing_page_view', { pagePath: PUBLIC_SEO_PAGES.pricing.path });
      }
      if (!isAuth) {
        setUnauthView('front-website');
        setIsPublicWebsiteForced(false);
      } else {
        setIsPublicWebsiteForced(true);
      }
      return;
    }

    if (segments[0].toLowerCase() === 'login' && segments.length === 1) {
      setIsNotFoundRoute(false);
      setIsPublicWebsiteForced(false);
      setPortalLoginMode('general');
      setUnauthView('login');
      return;
    }

    let rootSeg = segments[0].toLowerCase();
    if (rootSeg === 'superamdin') {
      const normalized = ['/superadmin', ...segments.slice(1)].join('/');
      window.history.replaceState({}, '', normalized);
      rootSeg = 'superadmin';
    }

    if (rootSeg === 'superadmin') {
      if (segments.length > 2) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      const rawSub = (segments[1] || 'dashboard').toLowerCase();
      const mappedSub = SUPERADMIN_ROUTE_ALIASES[rawSub];
      if (!mappedSub) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      setIsNotFoundRoute(false);
      setIsPublicWebsiteForced(false);

      if (mappedSub === 'profile') {
        setActiveTab('profile');
      } else if (mappedSub === 'notifications') {
        setActiveTab('notifications');
      } else {
        setActiveTab('superAdminHub');
        setSuperAdminSubTab(mappedSub);
      }

      if (!isAuth || role !== 'SuperAdmin') {
        setPortalLoginMode('superadmin');
        return;
      }
      setPortalLoginMode(null);
      return;
    }

    if (rootSeg === 'hotelowner') {
      if (segments.length > 2) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      const rawSub = segments[1] || 'dashboard';
      const mappedSub = OWNER_ROUTE_ALIASES[rawSub] || OWNER_ROUTE_ALIASES[rawSub.toLowerCase()];
      if (!mappedSub) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      setIsNotFoundRoute(false);
      setIsPublicWebsiteForced(false);

      if (mappedSub === 'profile') {
        setActiveTab('profile');
      } else if (mappedSub === 'notifications') {
        setActiveTab('notifications');
      } else {
        setActiveTab('hotelOwnerHub');
        setOwnerSubTab(mappedSub);
      }

      if (!isAuth || role !== 'Owner') {
        setPortalLoginMode('hotelowner');
        return;
      }
      setPortalLoginMode(null);
      return;
    }

    if (rootSeg === 'pos') {
      const mappedPosSub = mapPosPathToSubTab(cleanPath);
      const queryHotelId = searchParams.get('hotelId');
      const hasHandoffParam = Boolean(searchParams.get('posHandoff'));
      if (queryHotelId) {
        setSelectedHotelId(queryHotelId);
        sessionStorage.setItem('pms_hotel_id', queryHotelId);
        localStorage.setItem('pms_hotel_id', queryHotelId);
      }
      setIsNotFoundRoute(false);
      setIsPublicWebsiteForced(false);
      setIsStandalonePosMode(true);
      setActiveTab('pos');
      setPosSubTab(mappedPosSub);
      if (!isAuth && !hasHandoffParam) {
        setPortalLoginMode('admin');
        return;
      }
      setPortalLoginMode(null);
      return;
    }

    setIsStandalonePosMode(false);

    if (rootSeg === 'admin') {
      if (segments.length > 3) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      const rawTab = segments[1] || 'dashboard';
      const mapped = ADMIN_ROUTE_ALIASES[rawTab] || ADMIN_ROUTE_ALIASES[rawTab.toLowerCase()];
      if (!mapped) {
        setIsNotFoundRoute(true);
        setPortalLoginMode(null);
        return;
      }
      const sub = segments[2] || mapped.subTab;
      setIsNotFoundRoute(false);
      setIsPublicWebsiteForced(false);

      if (mapped.tab === 'frontDesk' && sub === 'billing') {
        setActiveTab('invoice');
        setFrontDeskSubTab('billing');
      } else {
        setActiveTab(mapped.tab);
        if (mapped.tab === 'frontDesk') setFrontDeskSubTab(sub || 'dashboard');
        if (mapped.tab === 'userList') setGuestUserListSubTab((sub as any) === 'documents' ? 'documents' : 'directory');
        if (mapped.tab === 'finance') setFinanceSubTab(sub || 'dashboard');
        if (mapped.tab === 'invoice' && sub) setInvoiceSubTab(sub);
        if (mapped.tab === 'rooms' && sub) setRoomSubTab(sub);
        if (mapped.tab === 'housekeeping' && sub) setHousekeepingSubTab(sub);
        if (mapped.tab === 'pos' && sub) setPosSubTab(sub === 'billing' ? 'terminal' : sub);
        if (mapped.tab === 'inventory' && sub) setInventorySubTab(sub);
        if (mapped.tab === 'otaManager' && sub) setOtaSubTab(sub);
        if (mapped.tab === 'reports' && sub) setReportsSubTab(sub);
        if (mapped.tab === 'staff' && sub) setStaffSubTab(sub);
        if (mapped.tab === 'profile' && sub) setProfileSection(sub as any);
      }

      const queryHotelId = searchParams.get('hotelId');
      if (queryHotelId) {
        setSelectedHotelId(queryHotelId);
        sessionStorage.setItem('pms_hotel_id', queryHotelId);
      }

      const isSuperAdminImpersonating = isAuth && (role === 'SuperAdmin' || sessionStorage.getItem('pms_role') === 'SuperAdmin' || localStorage.getItem('pms_role') === 'SuperAdmin') && (Boolean(queryHotelId) || searchParams.get('asAdmin') === 'true');

      if (isSuperAdminImpersonating) {
        setCurrentRole('Admin');
        setPortalLoginMode(null);
        return;
      }

      if (!isAuth || role === 'SuperAdmin' || role === 'Owner') {
        setPortalLoginMode('admin');
        return;
      }
      setPortalLoginMode(null);
      return;
    }

    setPortalLoginMode(null);
    setIsNotFoundRoute(true);
  };


  return {
    emitNotification,
    handleMarkNotificationAsRead,
    handleMarkAllNotificationsAsRead,
    applyAllPmsData,
    handleClearCacheAndSync,
    syncStateFromLocation,
  };
}
