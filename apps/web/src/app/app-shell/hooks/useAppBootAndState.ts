/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import { savePmsData, INITIAL_SYSTEM_WEBSITE, INITIAL_NOTIFICATIONS } from '../../../data/dummyData';
import { hasPendingSync, fetchNotificationsApi, fetchUnreadCountApi, isBackendServerActive } from '../../../data/supabaseClient';
import { subscribeToasts, ToastItem } from '@directstay/shared/lib/toast';
import { Room, Booking, GuestCheckIn, Invoice, Expense, CashHandover, HotelPolicy, UserRole, WaterBottleRecord, Staff, AuditLog, RoomVerification, Hotel, SystemWebsiteConfig, RolePermission, SaaSPackage, CustomPage, InventoryProduct, InventoryCategory, InventorySupplier, InventoryPurchase, InventoryStockMovement, PosItem, PosOrder, PosCategory, PosTableRecord, PettyCashTransaction, CashBankAccount, FinanceVoucher, Vendor, OwnerDirectorPayment, StaffReimbursement, DailyClosingRecord, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, AppNotification, DeletedItemRecord, TravelAgent, AgentCommissionPayment, FoodAdvanceBooking, StaffLeaveRequest } from '@directstay/shared/types/pms';
import { type LoginPortalMode } from '../../../features/auth/LoginView';
import { type HotelOwnerSubTab } from '../../../features/owner/HotelOwnerView';
import { mapPosPathToSubTab } from '../../../features/pos/posConfigHelpers';
import { PublicSeoPageKey, resolvePublicSeoPageFromPath } from '../../../features/public-site/seoManager';
import { setClientKnownStateRevision } from '../../../data/billingApi';
import { startLiveStateSync } from '../../../data/liveStateSync';
import type { SuperAdminSubTabType } from '../routingAndSnapshots';
import { ADMIN_ROUTE_ALIASES, readFastSessionSnapshot } from '../routingAndSnapshots';

export function useAppBootAndState(): any {
  const [bootSnap] = useState<Record<string, any> | null>(() => {
    const snap = readFastSessionSnapshot();
    if (snap && snap._stateRevision !== undefined) {
      setClientKnownStateRevision(Number(snap._stateRevision));
    }
    return snap;
  });
  // SaaS Multi-Hotel States
  const [hotels, setHotels] = useState<Hotel[]>(() => (Array.isArray(bootSnap?.hotels) ? bootSnap.hotels : []));
  const [packages, setPackages] = useState<SaaSPackage[]>(() => (Array.isArray(bootSnap?.packages) ? bootSnap.packages : []));
  const [customPages, setCustomPages] = useState<CustomPage[]>(() => (Array.isArray(bootSnap?.customPages) ? bootSnap.customPages : []));
  const [selectedHotelId, setSelectedHotelId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const qHotel = new URLSearchParams(window.location.search).get('hotelId');
      if (qHotel) return qHotel;
    }
    return (
      sessionStorage.getItem('pms_hotel_id') ||
      localStorage.getItem('pms_hotel_id') ||
      bootSnap?.hotels?.[0]?.id ||
      ''
    );
  });
  const [isStandalonePosMode, setIsStandalonePosMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname.toLowerCase().startsWith('/pos');
  });
  const [systemWebsite, setSystemWebsite] = useState<SystemWebsiteConfig>(() =>
    bootSnap?.systemWebsite ? { ...INITIAL_SYSTEM_WEBSITE, ...bootSnap.systemWebsite } : INITIAL_SYSTEM_WEBSITE
  );
  const [superAdminSubTab, setSuperAdminSubTab] = useState<SuperAdminSubTabType>('dashboard');
  const [ownerSubTab, setOwnerSubTab] = useState<HotelOwnerSubTab>('dashboard');
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>(() =>
    Array.isArray(bootSnap?.notifications) ? bootSnap.notifications : INITIAL_NOTIFICATIONS
  );
  const [isNotFoundRoute, setIsNotFoundRoute] = useState<boolean>(false);
  const [publicHotelBookingId, setPublicHotelBookingId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('hotelBooking')) return sp.get('hotelBooking');
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const segs = cleanPath.split('/').filter(Boolean);
    if (segs[0]?.toLowerCase() === 'book' && segs[1]) return segs[1];
    return null;
  });
  const [publicDigitalMenuHotelId, setPublicDigitalMenuHotelId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const sp = new URLSearchParams(window.location.search);
    if (sp.has('digitalMenu')) return sp.get('digitalMenu') || 'hotel-1';
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const segs = cleanPath.split('/').filter(Boolean);
    if (segs[0]?.toLowerCase() === 'digital-menu' || segs[0]?.toLowerCase() === 'menu') {
      return segs[1] || 'hotel-1';
    }
    return null;
  });
  const getStoredAuthToken = (): string => {
    if (typeof window === 'undefined') return '';
    return (
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      localStorage.getItem('pms_session_token') ||
      localStorage.getItem('pms_auth_token') ||
      ''
    );
  };
  const hasStoredValidAuth = (): boolean => {
    if (typeof window === 'undefined') return false;
    const flag =
      sessionStorage.getItem('pms_authenticated') === 'true' ||
      localStorage.getItem('pms_authenticated') === 'true';
    const tok = getStoredAuthToken();
    if (flag && !tok) {
      sessionStorage.removeItem('pms_authenticated');
      localStorage.removeItem('pms_authenticated');
      return false;
    }
    return Boolean(flag && tok);
  };

  const [isPublicWebsiteForced, setIsPublicWebsiteForced] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isAuth = hasStoredValidAuth();
    if (!isAuth) return false;
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const segs = cleanPath.split('/').filter(Boolean);
    if (cleanPath === '/' || segs[0]?.toLowerCase() === 'prototype' || segs[0]?.toLowerCase() === 'mobile-prototype') return true;
    const seoRoute = resolvePublicSeoPageFromPath(cleanPath);
    return Boolean(seoRoute.pageKey);
  });
  const [isPrototypeWebsite, setIsPrototypeWebsite] = useState<boolean>(true);
  const [portalLoginMode, setPortalLoginMode] = useState<LoginPortalMode | null>(() => {
    if (typeof window === 'undefined') return null;
    const isAuth = hasStoredValidAuth();
    const role = ((sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role')) as UserRole) || 'SuperAdmin';
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const firstSeg = cleanPath.split('/').filter(Boolean)[0]?.toLowerCase();
    if (firstSeg === 'superadmin' || firstSeg === 'superamdin') {
      return (!isAuth || role !== 'SuperAdmin') ? 'superadmin' : null;
    }
    if (firstSeg === 'hotelowner') {
      return (!isAuth || role !== 'Owner') ? 'hotelowner' : null;
    }
    if (firstSeg === 'admin') {
      const sp = new URLSearchParams(window.location.search);
      const isImpersonating = isAuth && (role === 'SuperAdmin' || sessionStorage.getItem('pms_role') === 'SuperAdmin' || localStorage.getItem('pms_role') === 'SuperAdmin') && (Boolean(sp.get('hotelId')) || sp.get('asAdmin') === 'true');
      if (isImpersonating) return null;
      return (!isAuth || role === 'SuperAdmin' || role === 'Owner') ? 'admin' : null;
    }
    return null;
  });
  const [notificationPageFilter, setNotificationPageFilter] = useState<'all' | 'unread'>('all');

  // Authentication States
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => hasStoredValidAuth());
  const [isRedeemingPosHandoff, setIsRedeemingPosHandoff] = useState<boolean>(() => {
    if (typeof window === 'undefined' || hasStoredValidAuth()) return false;
    return Boolean(new URLSearchParams(window.location.search).get('posHandoff'));
  });
  const [loggedInUser, setLoggedInUser] = useState<string>(() => sessionStorage.getItem('pms_user') || localStorage.getItem('pms_user') || '');
  const [unauthView, setUnauthView] = useState<'front-website' | 'login'>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
      if (
        searchParams.get('view') === 'login' || 
        searchParams.has('login') || 
        hash === '#login' || 
        hash.includes('login') ||
        path === '/login'
      ) {
        return 'login';
      }
    }
    return 'front-website';
  });
  const [publicSeoPage, setPublicSeoPage] = useState<PublicSeoPageKey>(() => {
    if (typeof window !== 'undefined') {
      return resolvePublicSeoPageFromPath(window.location.pathname).pageKey || 'home';
    }
    return 'home';
  });
  const [selectedBlogSlug, setSelectedBlogSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return resolvePublicSeoPageFromPath(window.location.pathname).blogSlug || null;
    }
    return null;
  });

  // Raw states containing all records across all properties (hydrated synchronously from fast session cache when available)
  const [isInitialHydrating, setIsInitialHydrating] = useState<boolean>(() => hasStoredValidAuth() && !bootSnap);
  const [rawRooms, setRawRooms] = useState<Room[]>(() => (Array.isArray(bootSnap?.rooms) ? bootSnap.rooms : []));
  const [rawBookings, setRawBookings] = useState<Booking[]>(() => (Array.isArray(bootSnap?.bookings) ? bootSnap.bookings : []));
  const [rawCheckins, setRawCheckins] = useState<GuestCheckIn[]>(() => (Array.isArray(bootSnap?.checkins) ? bootSnap.checkins : []));
  const [rawInvoices, setRawInvoices] = useState<Invoice[]>(() => (Array.isArray(bootSnap?.invoices) ? bootSnap.invoices : []));
  const [rawExpenses, setRawExpenses] = useState<Expense[]>(() => (Array.isArray(bootSnap?.expenses) ? bootSnap.expenses : []));
  const [rawHandovers, setRawHandovers] = useState<CashHandover[]>(() => (Array.isArray(bootSnap?.handovers) ? bootSnap.handovers : []));
  const [rawPolicies, setRawPolicies] = useState<HotelPolicy[]>(() => (Array.isArray(bootSnap?.policies) ? bootSnap.policies : []));
  const [rawWaterBottles, setRawWaterBottles] = useState<WaterBottleRecord[]>(() => (Array.isArray(bootSnap?.waterBottles) ? bootSnap.waterBottles : []));
  const [rawStaff, setRawStaff] = useState<Staff[]>(() => (Array.isArray(bootSnap?.staff) ? bootSnap.staff : []));
  const [rawAuditLogs, setRawAuditLogs] = useState<AuditLog[]>(() => (Array.isArray(bootSnap?.auditLogs) ? bootSnap.auditLogs : []));
  const [rawRoomVerifications, setRawRoomVerifications] = useState<RoomVerification[]>(() => (Array.isArray(bootSnap?.roomVerifications) ? bootSnap.roomVerifications : []));
  const [rawRolePermissions, setRawRolePermissions] = useState<RolePermission[]>(() => (Array.isArray(bootSnap?.rolePermissions) ? bootSnap.rolePermissions : []));
  const [rawInventoryProducts, setRawInventoryProducts] = useState<InventoryProduct[]>(() => {
    const list = Array.isArray(bootSnap?.inventoryProducts) ? bootSnap.inventoryProducts : [];
    return list.filter(p => !((p.id?.startsWith('inv-prod-water-') || p.sku === 'WATER-1L') && Number(p.currentStock || 0) === 0));
  });
  const [rawInventoryCategories, setRawInventoryCategories] = useState<InventoryCategory[]>(() => (Array.isArray(bootSnap?.inventoryCategories) ? bootSnap.inventoryCategories : []));
  const [rawInventorySuppliers, setRawInventorySuppliers] = useState<InventorySupplier[]>(() => (Array.isArray(bootSnap?.inventorySuppliers) ? bootSnap.inventorySuppliers : []));
  const [rawInventoryPurchases, setRawInventoryPurchases] = useState<InventoryPurchase[]>(() => (Array.isArray(bootSnap?.inventoryPurchases) ? bootSnap.inventoryPurchases : []));
  const [rawInventoryStockMovements, setRawInventoryStockMovements] = useState<InventoryStockMovement[]>(() => (Array.isArray(bootSnap?.inventoryStockMovements) ? bootSnap.inventoryStockMovements : []));
  const [rawPosItems, setRawPosItems] = useState<PosItem[]>(() => (Array.isArray(bootSnap?.posItems) ? bootSnap.posItems : []));
  const [rawPosOrders, setRawPosOrders] = useState<PosOrder[]>(() => (Array.isArray(bootSnap?.posOrders) ? bootSnap.posOrders : []));
  const [rawPettyCash, setRawPettyCash] = useState<PettyCashTransaction[]>(() => (Array.isArray(bootSnap?.pettyCash) ? bootSnap.pettyCash : []));
  const [rawCashBankAccounts, setRawCashBankAccounts] = useState<CashBankAccount[]>(() => (Array.isArray(bootSnap?.cashBankAccounts) ? bootSnap.cashBankAccounts : []));
  const [rawFinanceVouchers, setRawFinanceVouchers] = useState<FinanceVoucher[]>(() => (Array.isArray(bootSnap?.vouchers) ? bootSnap.vouchers : []));
  const [rawVendors, setRawVendors] = useState<Vendor[]>(() => (Array.isArray(bootSnap?.vendors) ? bootSnap.vendors : []));
  const [rawOwnerPayments, setRawOwnerPayments] = useState<OwnerDirectorPayment[]>(() => (Array.isArray(bootSnap?.ownerPayments) ? bootSnap.ownerPayments : []));
  const [rawReimbursements, setRawReimbursements] = useState<StaffReimbursement[]>(() => (Array.isArray(bootSnap?.reimbursements) ? bootSnap.reimbursements : []));
  const [rawDailyClosings, setRawDailyClosings] = useState<DailyClosingRecord[]>(() => (Array.isArray(bootSnap?.dailyClosings) ? bootSnap.dailyClosings : []));
  const [rawLaundryItems, setRawLaundryItems] = useState<LaundryItemMaster[]>(() => (Array.isArray(bootSnap?.laundryItems) ? bootSnap.laundryItems : []));
  const [rawLaundryOrders, setRawLaundryOrders] = useState<LaundryOrder[]>(() => (Array.isArray(bootSnap?.laundryOrders) ? bootSnap.laundryOrders : []));
  const [rawLostAndFoundItems, setRawLostAndFoundItems] = useState<LostAndFoundItem[]>(() => (Array.isArray(bootSnap?.lostAndFoundItems) ? bootSnap.lostAndFoundItems : []));
  const [rawCleaningLogs, setRawCleaningLogs] = useState<HousekeepingCleaningLog[]>(() => (Array.isArray(bootSnap?.cleaningLogs) ? bootSnap.cleaningLogs : []));
  const [rawDeletedItems, setRawDeletedItems] = useState<DeletedItemRecord[]>(() => (Array.isArray(bootSnap?.deletedItems) ? bootSnap.deletedItems : []));
  const [rawTravelAgents, setRawTravelAgents] = useState<TravelAgent[]>(() => (Array.isArray(bootSnap?.travelAgents) ? bootSnap.travelAgents : []));
  const [rawAgentCommissionPayments, setRawAgentCommissionPayments] = useState<AgentCommissionPayment[]>(() => (Array.isArray(bootSnap?.agentCommissionPayments) ? bootSnap.agentCommissionPayments : []));
  const [rawPosAdvanceBookings, setRawPosAdvanceBookings] = useState<FoodAdvanceBooking[]>(() => (Array.isArray(bootSnap?.posAdvanceBookings) ? bootSnap.posAdvanceBookings : []));
  const [rawPosCategories, setRawPosCategories] = useState<PosCategory[]>(() => (Array.isArray(bootSnap?.posCategories) ? bootSnap.posCategories : []));
  const [rawPosTables, setRawPosTables] = useState<PosTableRecord[]>(() => (Array.isArray(bootSnap?.posTables) ? bootSnap.posTables : []));
  const [rawLeaveRequests, setRawLeaveRequests] = useState<StaffLeaveRequest[]>(() => (Array.isArray(bootSnap?.leaveRequests) ? bootSnap.leaveRequests : []));

  // Derive initial route tab/subtabs synchronously so deep-links & page reloads never flash or redirect to /admin
  const initialRouteInfo = React.useMemo(() => {
    if (typeof window === 'undefined') {
      return { tab: '', sub: '' };
    }
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const segs = cleanPath.split('/').filter(Boolean);
    const root = (segs[0] || '').toLowerCase();
    if (root === 'pos') {
      return { tab: 'pos', sub: mapPosPathToSubTab(cleanPath) };
    }
    if (root === 'admin') {
      const rawTab = segs[1] || 'dashboard';
      const mapped = ADMIN_ROUTE_ALIASES[rawTab] || ADMIN_ROUTE_ALIASES[rawTab.toLowerCase()];
      if (mapped) {
        const sub = segs[2] || mapped.subTab || '';
        if (mapped.tab === 'frontDesk' && sub === 'billing') {
          return { tab: 'invoice', sub: 'all' };
        }
        return { tab: mapped.tab, sub };
      }
    }
    return { tab: '', sub: '' };
  }, []);

  // Module Navigation SubTabs
  const [financeSubTab, setFinanceSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'finance' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [frontDeskSubTab, setFrontDeskSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'frontDesk' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [guestUserListSubTab, setGuestUserListSubTab] = useState<'directory' | 'documents'>(() =>
    initialRouteInfo.tab === 'userList' && initialRouteInfo.sub === 'documents' ? 'documents' : 'directory'
  );
  const [roomSubTab, setRoomSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'rooms' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [housekeepingSubTab, setHousekeepingSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'housekeeping' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [posSubTab, setPosSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'pos' && initialRouteInfo.sub ? initialRouteInfo.sub : 'terminal'
  );
  const [inventorySubTab, setInventorySubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'inventory' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [otaSubTab, setOtaSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'otaManager' && initialRouteInfo.sub ? initialRouteInfo.sub : 'channels'
  );
  const [reportsSubTab, setReportsSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'reports' && initialRouteInfo.sub ? initialRouteInfo.sub : 'dashboard'
  );
  const [staffSubTab, setStaffSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'staff' && initialRouteInfo.sub ? initialRouteInfo.sub : 'directory'
  );
  const [invoiceSubTab, setInvoiceSubTab] = useState<string>(() =>
    initialRouteInfo.tab === 'invoice' && initialRouteInfo.sub ? initialRouteInfo.sub : 'all'
  );
  const [profileSection, setProfileSection] = useState<
    'general' | 'tax' | 'payment_mode' | 'whatsapp' | 'properties' | 'master' | 'shift' | 'laundry' | 'invoice_header' | 'hrm_rules' | 'coupons' | 'renewal' | 'compliance' | 'data'
  >(() => {
    if (initialRouteInfo.tab === 'profile' && initialRouteInfo.sub) {
      return initialRouteInfo.sub as any;
    }
    const saved = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('pms_profile_section') : null;
    if (saved) return saved as any;
    return 'tax';
  });

  // Navigation and Role
  const [activeTab, setActiveTab] = useState(() => {
    if (initialRouteInfo.tab) return initialRouteInfo.tab;
    const savedRole = sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role');
    if (savedRole === 'SuperAdmin') return 'superAdminHub';
    if (savedRole === 'Owner') return 'hotelOwnerHub';
    if (savedRole === 'Housekeeping' || savedRole === 'Reception' || savedRole === 'Receptionist') return 'frontDesk';
    return 'dashboard';
  });
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const savedRole = (sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role')) as UserRole;
    if (typeof window !== 'undefined' && savedRole === 'SuperAdmin') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('hotelId') || sp.get('asAdmin') === 'true') return 'Admin';
    }
    return savedRole || 'SuperAdmin';
  });
  const prevRoleRef = React.useRef<UserRole>(currentRole);
  const hasSyncedInitialLocationRef = React.useRef<boolean>(false);

  // Deep Link States
  const [selectedBookingForCheckin, setSelectedBookingForCheckin] = useState<Booking | null>(null);
  const [selectedBookingForInvoice, setSelectedBookingForInvoice] = useState<Booking | null>(null);

  // Cloud Sync, Notification Stream & Toast States
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [syncToastMessage, setSyncToastMessage] = useState<string | null>(null);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [notificationTypeFilter, setNotificationTypeFilter] = useState<string>('all');
  const [notificationPage, setNotificationPage] = useState<number>(1);
  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(null);
  const [activeToasts, setActiveToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    return subscribeToasts((toasts) => setActiveToasts(toasts));
  }, []);

  // Prevent mouse wheel from inadvertently stepping or resetting numbers and dates when scrolling forms/modals
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleWheelCapture = (e: WheelEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        active.tagName === 'INPUT' &&
        ['number', 'date', 'datetime-local', 'time', 'month', 'week'].includes(
          (active as HTMLInputElement).type
        )
      ) {
        active.blur();
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.tagName === 'INPUT' &&
        ['number', 'date', 'datetime-local', 'time', 'month', 'week'].includes(
          (target as HTMLInputElement).type
        )
      ) {
        target.blur();
      }
    };

    window.addEventListener('wheel', handleWheelCapture, { capture: true, passive: true });
    return () => {
      window.removeEventListener('wheel', handleWheelCapture, { capture: true });
    };
  }, []);

  useEffect(() => {
    const onProfileNav = (e: any) => {
      if (e.detail?.section) {
        setProfileSection(e.detail.section);
      }
    };
    window.addEventListener('directstay:profile-nav', onProfileNav);
    return () => window.removeEventListener('directstay:profile-nav', onProfileNav);
  }, []);

  // Zero-touch live deployment auto-updater: seamlessly loads new frontend builds without manual refresh
  useEffect(() => {
    if (typeof window === 'undefined' || !isBackendServerActive()) return;

    const getLoadedBundleId = (): string => {
      const scripts = Array.from(document.querySelectorAll('script[src]'));
      for (const s of scripts) {
        const src = s.getAttribute('src') || '';
        const m = src.match(/\/assets\/(index-[^"'\s?]+\.js)/);
        if (m && m[1]) return m[1];
      }
      return '';
    };

    const loadedBundleId = getLoadedBundleId();
    if (!loadedBundleId) return; // Dev mode (Vite HMR handles updates)

    let reloadScheduled = false;
    const performSafeReload = (targetBuildId: string) => {
      if (reloadScheduled) return;
      if (sessionStorage.getItem('pms_auto_reloaded_build') === targetBuildId) return;
      reloadScheduled = true;

      const tryReloadNow = () => {
        if (hasPendingSync()) {
          setTimeout(tryReloadNow, 1500);
          return;
        }
        const activeTag = (document.activeElement?.tagName || '').toUpperCase();
        const isTyping =
          activeTag === 'INPUT' ||
          activeTag === 'TEXTAREA' ||
          activeTag === 'SELECT' ||
          (document.activeElement as HTMLElement | null)?.isContentEditable;
        if (isTyping) {
          window.addEventListener('focusout', () => setTimeout(tryReloadNow, 300), { once: true });
          return;
        }
        sessionStorage.setItem('pms_auto_reloaded_build', targetBuildId);
        window.location.reload();
      };

      tryReloadNow();
    };

    const checkServerBuildVersion = async () => {
      if (reloadScheduled || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/version?_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const serverBuildId = String(json?.buildId || '').trim();
        if (serverBuildId && serverBuildId !== loadedBundleId) {
          performSafeReload(serverBuildId);
        }
      } catch {}
    };

    const interval = setInterval(checkServerBuildVersion, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkServerBuildVersion();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkServerBuildVersion);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkServerBuildVersion);
    };
  }, []);

  const [notificationBadge, setNotificationBadge] = useState(0);

  const refreshNotificationBadge = React.useCallback(async () => {
    if (!isAuthenticated || !isBackendServerActive()) return;
    const res = await fetchUnreadCountApi();
    if (res.success) setNotificationBadge(res.unreadCount);
  }, [isAuthenticated]);

  const refreshNotificationsFromServer = React.useCallback(async () => {
    if (!isAuthenticated || !isBackendServerActive()) return;
    setIsLoadingNotifications(true);
    setNotificationError(null);
    try {
      const res = await fetchNotificationsApi({ page: 1, limit: 15 });
      if (res.success && Array.isArray(res.notifications)) {
        if (typeof res.unreadCount === 'number') setNotificationBadge(res.unreadCount);
        setRawNotifications((prev) => {
          const serverMap = new Map(res.notifications.map((n: AppNotification) => [n.id, n]));
          const merged = [
            ...res.notifications,
            ...prev.filter((p) => !serverMap.has(p.id)),
          ].slice(0, 15);
          savePmsData({ notifications: merged }, true);
          return merged;
        });
      }
    } catch {
      // Quietly fall back to local notifications
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [isAuthenticated, currentRole, selectedHotelId]);

  // Badge only on login. The notification list loads when the bell or tab is opened.
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined' || !isBackendServerActive()) {
      setIsRealtimeConnected(false);
      return;
    }

    const start = window.setTimeout(() => {
      void refreshNotificationBadge();
    }, 5000);
    const fallbackPoll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshNotificationBadge();
    }, 30000);

    return () => {
      window.clearTimeout(start);
      window.clearInterval(fallbackPoll);
      setIsRealtimeConnected(false);
    };
  }, [isAuthenticated, currentRole, selectedHotelId, refreshNotificationBadge]);

  useEffect(() => {
    if (activeTab === 'notifications') void refreshNotificationsFromServer();
  }, [activeTab, refreshNotificationsFromServer]);

  // Live multi-device sync: when another device saves (POS bill, check-in, payment…), the server pushes a
  // `state_changed` event and this browser refetches its hotel state, so every screen updates without re-login.
  const liveSyncApplyRef = React.useRef<(data: Record<string, any>) => void>(() => {});
  const liveSyncBadgeRef = React.useRef<() => void>(() => {});
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined' || !isBackendServerActive()) {
      setIsRealtimeConnected(false);
      return;
    }
    return startLiveStateSync({
      onRemoteState: (data) => liveSyncApplyRef.current(data),
      onStatus: setIsRealtimeConnected,
      onNotification: () => liveSyncBadgeRef.current(),
    });
  }, [isAuthenticated, currentRole, selectedHotelId]);


  return {
    bootSnap,
    hotels,
    setHotels,
    packages,
    setPackages,
    customPages,
    setCustomPages,
    selectedHotelId,
    setSelectedHotelId,
    isStandalonePosMode,
    setIsStandalonePosMode,
    systemWebsite,
    setSystemWebsite,
    superAdminSubTab,
    setSuperAdminSubTab,
    ownerSubTab,
    setOwnerSubTab,
    rawNotifications,
    setRawNotifications,
    isNotFoundRoute,
    setIsNotFoundRoute,
    publicHotelBookingId,
    setPublicHotelBookingId,
    publicDigitalMenuHotelId,
    setPublicDigitalMenuHotelId,
    getStoredAuthToken,
    hasStoredValidAuth,
    isPublicWebsiteForced,
    setIsPublicWebsiteForced,
    isPrototypeWebsite,
    setIsPrototypeWebsite,
    portalLoginMode,
    setPortalLoginMode,
    notificationPageFilter,
    setNotificationPageFilter,
    isAuthenticated,
    setIsAuthenticated,
    isRedeemingPosHandoff,
    setIsRedeemingPosHandoff,
    loggedInUser,
    setLoggedInUser,
    unauthView,
    setUnauthView,
    publicSeoPage,
    setPublicSeoPage,
    selectedBlogSlug,
    setSelectedBlogSlug,
    isInitialHydrating,
    setIsInitialHydrating,
    rawRooms,
    setRawRooms,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    rawInvoices,
    setRawInvoices,
    rawExpenses,
    setRawExpenses,
    rawHandovers,
    setRawHandovers,
    rawPolicies,
    setRawPolicies,
    rawWaterBottles,
    setRawWaterBottles,
    rawStaff,
    setRawStaff,
    rawAuditLogs,
    setRawAuditLogs,
    rawRoomVerifications,
    setRawRoomVerifications,
    rawRolePermissions,
    setRawRolePermissions,
    rawInventoryProducts,
    setRawInventoryProducts,
    rawInventoryCategories,
    setRawInventoryCategories,
    rawInventorySuppliers,
    setRawInventorySuppliers,
    rawInventoryPurchases,
    setRawInventoryPurchases,
    rawInventoryStockMovements,
    setRawInventoryStockMovements,
    rawPosItems,
    setRawPosItems,
    rawPosOrders,
    setRawPosOrders,
    rawPettyCash,
    setRawPettyCash,
    rawCashBankAccounts,
    setRawCashBankAccounts,
    rawFinanceVouchers,
    setRawFinanceVouchers,
    rawVendors,
    setRawVendors,
    rawOwnerPayments,
    setRawOwnerPayments,
    rawReimbursements,
    setRawReimbursements,
    rawDailyClosings,
    setRawDailyClosings,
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
    initialRouteInfo,
    financeSubTab,
    setFinanceSubTab,
    frontDeskSubTab,
    setFrontDeskSubTab,
    guestUserListSubTab,
    setGuestUserListSubTab,
    roomSubTab,
    setRoomSubTab,
    housekeepingSubTab,
    setHousekeepingSubTab,
    posSubTab,
    setPosSubTab,
    inventorySubTab,
    setInventorySubTab,
    otaSubTab,
    setOtaSubTab,
    reportsSubTab,
    setReportsSubTab,
    staffSubTab,
    setStaffSubTab,
    invoiceSubTab,
    setInvoiceSubTab,
    profileSection,
    setProfileSection,
    activeTab,
    setActiveTab,
    currentRole,
    setCurrentRole,
    prevRoleRef,
    hasSyncedInitialLocationRef,
    selectedBookingForCheckin,
    setSelectedBookingForCheckin,
    selectedBookingForInvoice,
    setSelectedBookingForInvoice,
    isSyncingCloud,
    setIsSyncingCloud,
    syncToastMessage,
    setSyncToastMessage,
    isLoadingNotifications,
    setIsLoadingNotifications,
    notificationError,
    setNotificationError,
    isRealtimeConnected,
    setIsRealtimeConnected,
    notificationTypeFilter,
    setNotificationTypeFilter,
    notificationPage,
    setNotificationPage,
    selectedNotificationId,
    setSelectedNotificationId,
    activeToasts,
    setActiveToasts,
    notificationBadge,
    setNotificationBadge,
    refreshNotificationBadge,
    refreshNotificationsFromServer,
    liveSyncApplyRef,
    liveSyncBadgeRef,
  };
}
