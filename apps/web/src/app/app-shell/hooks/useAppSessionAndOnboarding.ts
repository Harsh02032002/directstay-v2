/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect } from 'react';
import { savePmsData, clearPmsMemoryCache } from '../../../data/dummyData';
import { fetchAllFromSupabase, markDbHydrated, onboardHotelApi, isBackendServerActive } from '../../../data/supabaseClient';
import { showToast } from '@directstay/shared/lib/toast';
import { Room, HotelPolicy, UserRole, Staff, AuditLog, Hotel, PettyCashTransaction, CashBankAccount, FinanceVoucher, Vendor, OwnerDirectorPayment, StaffReimbursement, DailyClosingRecord, AppNotification } from '@directstay/shared/types/pms';
import { prefetchPosHandoffCode } from '../../../features/pos/posConfigHelpers';
import { trackSeoConversionEvent, findMatchingSeoRedirect } from '../../../features/public-site/seoManager';
import { getAuthoritativePatchSeq } from '../../../data/billingApi';
import { clearFastSessionSnapshots } from '../routingAndSnapshots';
import { unregisterBrowserPush } from '../../../features/platform/pushClient';

export function useAppSessionAndOnboarding(ctx: any): any {
  const {
    hotels,
    setHotels,
    selectedHotelId,
    setSelectedHotelId,
    systemWebsite,
    setSuperAdminSubTab,
    setOwnerSubTab,
    rawNotifications,
    setRawNotifications,
    setIsNotFoundRoute,
    setIsPublicWebsiteForced,
    setPortalLoginMode,
    isAuthenticated,
    setIsAuthenticated,
    loggedInUser,
    setLoggedInUser,
    setUnauthView,
    setIsInitialHydrating,
    rawRooms,
    setRawRooms,
    rawPolicies,
    setRawPolicies,
    rawStaff,
    setRawStaff,
    rawAuditLogs,
    setRawAuditLogs,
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
    setActiveTab,
    currentRole,
    setCurrentRole,
    prevRoleRef,
    emitNotification,
    applyAllPmsData,
    syncStateFromLocation,
  } = ctx;
  // Values produced by later hooks: read them at call time from the live context (see index.tsx).
  const live = ctx.__live;
  const handleAddAuditLogDirectly = (...args: any[]) => live.handleAddAuditLogDirectly(...args);


  const handleUpdatePettyCash = (updated: PettyCashTransaction[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawPettyCash.filter(p => (p.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(p => ({ ...p, hotelId: p.hotelId || targetHotel }))];
    setRawPettyCash(merged);
    savePmsData({ pettyCash: merged });
  };

  const handleUpdateCashBankAccounts = (updated: CashBankAccount[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawCashBankAccounts.filter(a => (a.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(a => ({ ...a, hotelId: a.hotelId || targetHotel }))];
    setRawCashBankAccounts(merged);
    savePmsData({ cashBankAccounts: merged });
  };

  const handleUpdateVouchers = (updated: FinanceVoucher[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawFinanceVouchers.filter(v => (v.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(v => ({ ...v, hotelId: v.hotelId || targetHotel }))];
    setRawFinanceVouchers(merged);
    savePmsData({ vouchers: merged });
  };

  const handleUpdateVendors = (updated: Vendor[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawVendors.filter(v => (v.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(v => ({ ...v, hotelId: v.hotelId || targetHotel }))];
    setRawVendors(merged);
    savePmsData({ vendors: merged });
  };

  const handleUpdateOwnerPayments = (updated: OwnerDirectorPayment[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const prevIds = new Set(rawOwnerPayments.map(o => o.id));
    const newEntry = updated.find(o => !prevIds.has(o.id));
    if (newEntry) {
      emitNotification({
        hotelId: newEntry.hotelId || targetHotel,
        recipientRole: 'Owner',
        title: `Owner Ledger Entry: ${newEntry.type}`,
        message: `₹${Math.abs(newEntry.amount || 0).toLocaleString('en-IN')} recorded under "${newEntry.type}" (${newEntry.paymentMethod}).`,
        type: 'payment',
        severity: 'success',
        linkPath: '/hotelowner/financials',
        entityId: newEntry.id,
        dedupeKey: `${newEntry.hotelId || targetHotel}:owner_payment:${newEntry.id}`,
      });
      showToast('Owner ledger entry saved successfully', 'success');
    }
    const other = rawOwnerPayments.filter(o => (o.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(o => ({ ...o, hotelId: o.hotelId || targetHotel }))];
    setRawOwnerPayments(merged);
    savePmsData({ ownerPayments: merged });
  };

  const handleUpdateReimbursements = (updated: StaffReimbursement[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawReimbursements.filter(r => (r.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(r => ({ ...r, hotelId: r.hotelId || targetHotel }))];
    setRawReimbursements(merged);
    savePmsData({ reimbursements: merged });
  };

  const handleUpdateDailyClosings = (updated: DailyClosingRecord[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const other = rawDailyClosings.filter(d => (d.hotelId || 'hotel-1') !== targetHotel);
    const merged = [...other, ...updated.map(d => ({ ...d, hotelId: d.hotelId || targetHotel }))];
    setRawDailyClosings(merged);
    savePmsData({ dailyClosings: merged });
  };

  // Soft pivot default tab when currentRole actually changes
  useEffect(() => {
    if (!isAuthenticated) return;
    if (prevRoleRef.current === currentRole) return;
    prevRoleRef.current = currentRole;
    sessionStorage.setItem('pms_role', currentRole);
    if (currentRole === 'SuperAdmin') {
      sessionStorage.removeItem('pms_hotel_id');
    } else if (selectedHotelId) {
      sessionStorage.setItem('pms_hotel_id', selectedHotelId);
    } else if (hotels[0]?.id) {
      setSelectedHotelId(hotels[0].id);
      sessionStorage.setItem('pms_hotel_id', hotels[0].id);
    }

    const existingToken =
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      localStorage.getItem('pms_session_token') ||
      localStorage.getItem('pms_auth_token') ||
      '';
    if (isBackendServerActive() && existingToken) {
      const targetHotel = currentRole === 'SuperAdmin' ? 'SUPERADMIN' : (selectedHotelId || hotels[0]?.id || 'hotel-1');
      fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': existingToken,
          'x-user-role': currentRole,
          'x-hotel-id': targetHotel,
          'x-user-name': loggedInUser || currentRole
        },
        body: JSON.stringify({
          username: loggedInUser || currentRole,
          role: currentRole,
          hotelId: targetHotel,
          recordAuditLog: false
        })
      })
        .then(r => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
        .then(res => {
          if (res?.token) {
            sessionStorage.setItem('pms_session_token', res.token);
            sessionStorage.setItem('pms_auth_token', res.token);
          }
          return fetchAllFromSupabase();
        })
        .then(cloudData => {
          if (cloudData && Object.keys(cloudData).length > 0) {
            savePmsData(cloudData, true);
            applyAllPmsData(cloudData, false, true);
          }
        })
        .catch(() => {});
    }

    if (currentRole === 'SuperAdmin') {
      setActiveTab('superAdminHub');
      setSuperAdminSubTab('dashboard');
    } else if (currentRole === 'Owner') {
      setActiveTab('hotelOwnerHub');
      setOwnerSubTab('dashboard');
    } else if (currentRole === 'Housekeeping') {
      setActiveTab('housekeeping');
    } else if (currentRole === 'Reception' || currentRole === 'Receptionist') {
      setActiveTab('frontDesk');
    } else {
      setActiveTab('dashboard');
    }
  }, [currentRole, isAuthenticated]);

  useEffect(() => {
    const onExpired = () => {
      setIsAuthenticated(false);
      setLoggedInUser('');
      if (typeof window !== 'undefined') {
        const seg = (window.location.pathname || '/').split('/').filter(Boolean)[0]?.toLowerCase();
        if (seg === 'admin') {
          setPortalLoginMode('admin');
        } else if (seg === 'superadmin') {
          setPortalLoginMode('superadmin');
        } else if (seg === 'hotelowner') {
          setPortalLoginMode('hotelowner');
        } else {
          setUnauthView('login');
          if (!window.location.pathname.startsWith('/login')) {
            window.history.replaceState({}, '', '/login');
          }
        }
      }
    };
    window.addEventListener('pms-session-expired', onExpired);
    return () => window.removeEventListener('pms-session-expired', onExpired);
  }, []);

  // Honor SuperAdmin-configured 301/302 SEO Redirects on client-side navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const match = findMatchingSeoRedirect(
      window.location.pathname,
      systemWebsite?.seoSettings?.redirects
    );
    if (match && match.toPath && match.toPath !== window.location.pathname) {
      if (/^https?:\/\//i.test(match.toPath)) {
        window.location.replace(match.toPath);
      } else {
        window.history.replaceState({}, '', match.toPath);
        syncStateFromLocation(match.toPath, isAuthenticated, currentRole);
      }
    }
  }, [systemWebsite?.seoSettings?.redirects]);

  const handleLoginSuccess = (role: UserRole, username: string, hotelId?: string, issuedToken?: string) => {
    prevRoleRef.current = role;
    setCurrentRole(role);
    setIsAuthenticated(true);
    setLoggedInUser(username);
    setIsNotFoundRoute(false);
    setIsPublicWebsiteForced(false);
    setPortalLoginMode(null);
    sessionStorage.setItem('pms_authenticated', 'true');
    sessionStorage.setItem('pms_user', username);
    sessionStorage.setItem('pms_role', role);
    localStorage.setItem('pms_authenticated', 'true');
    localStorage.setItem('pms_user', username);
    localStorage.setItem('pms_role', role);

    const targetHotelId = role === 'SuperAdmin' ? 'SUPERADMIN' : (hotelId || selectedHotelId || 'hotel-1');
    if (hotelId) {
      setSelectedHotelId(hotelId);
      sessionStorage.setItem('pms_hotel_id', hotelId);
      localStorage.setItem('pms_hotel_id', hotelId);
    } else if (role === 'SuperAdmin') {
      sessionStorage.removeItem('pms_hotel_id');
      localStorage.removeItem('pms_hotel_id');
    }

    if (issuedToken) {
      sessionStorage.setItem('pms_session_token', issuedToken);
      sessionStorage.setItem('pms_auth_token', issuedToken);
      localStorage.setItem('pms_session_token', issuedToken);
      localStorage.setItem('pms_auth_token', issuedToken);
      void prefetchPosHandoffCode(targetHotelId === 'SUPERADMIN' ? undefined : targetHotelId);
    }

    // Immediately hydrate authenticated state from backend using the verified session token (gate initial paint so 0s never flash)
    if (isBackendServerActive()) {
      setIsInitialHydrating(true);
      const patchSeqAtStart = getAuthoritativePatchSeq();
      fetchAllFromSupabase()
        .then(cloudData => {
          if (getAuthoritativePatchSeq() !== patchSeqAtStart) return;
          if (cloudData && Object.keys(cloudData).length > 0) {
            savePmsData(cloudData, true);
            applyAllPmsData(cloudData, false, true);
            if (hotelId) {
              setSelectedHotelId(hotelId);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          setIsInitialHydrating(false);
        });
    }

    handleAddAuditLogDirectly(
      'User Login',
      `User "${username}" (${role}) logged into ${targetHotelId === 'SUPERADMIN' ? 'SuperAdmin Console' : `Hotel ${targetHotelId}`}.`,
      targetHotelId,
      { username, role }
    );

    const currentPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const firstSeg = currentPath.split('/').filter(Boolean)[0]?.toLowerCase();

    if (role === 'SuperAdmin') {
      if (firstSeg === 'superadmin') {
        syncStateFromLocation(currentPath, true, 'SuperAdmin');
      } else {
        setActiveTab('superAdminHub');
        setSuperAdminSubTab('dashboard');
        window.history.pushState({}, '', '/superadmin');
      }
    } else if (role === 'Owner') {
      if (firstSeg === 'hotelowner') {
        syncStateFromLocation(currentPath, true, 'Owner');
      } else {
        setActiveTab('hotelOwnerHub');
        setOwnerSubTab('dashboard');
        window.history.pushState({}, '', '/hotelowner');
      }
    } else {
      if (firstSeg === 'admin' || firstSeg === 'pos') {
        syncStateFromLocation(currentPath, true, role);
      } else {
        setActiveTab(role === 'Housekeeping' ? 'housekeeping' : (role === 'Reception' || role === 'Receptionist') ? 'frontDesk' : 'dashboard');
        window.history.pushState({}, '', '/admin');
      }
    }
  };

  const handleLogout = () => {
    unregisterBrowserPush().catch(() => {});
    const activeUser = loggedInUser || sessionStorage.getItem('pms_user') || currentRole;
    const activeRole = currentRole;
    const activeHotel = activeRole === 'SuperAdmin' ? 'SUPERADMIN' : selectedHotelId;

    handleAddAuditLogDirectly(
      'User Logout',
      `User "${activeUser}" (${activeRole}) logged out of ${activeHotel === 'SUPERADMIN' ? 'SuperAdmin Console' : `Hotel ${activeHotel}`}.`,
      activeHotel,
      { username: activeUser, role: activeRole }
    );

    const token = sessionStorage.getItem('pms_session_token') || sessionStorage.getItem('pms_auth_token') || '';
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-Session-Token': token }
    }).catch(() => {});

    const currentPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const firstSeg = currentPath.split('/').filter(Boolean)[0]?.toLowerCase();

    setIsAuthenticated(false);
    setLoggedInUser('');
    setIsNotFoundRoute(false);
    setIsPublicWebsiteForced(false);
    for (const k of [
      'pms_authenticated',
      'pms_user',
      'pms_role',
      'pms_hotel_id',
      'pms_session_token',
      'pms_auth_token',
      'pms_auth_session',
      'pms_staff_username',
    ]) {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    }
    clearFastSessionSnapshots();

    // Wipe all DB-fetched data from memory so the next user starts clean
    setIsInitialHydrating(false);
    markDbHydrated(false);
    clearPmsMemoryCache();
    applyAllPmsData({
      hotels: [], customPages: [], rooms: [], bookings: [], checkins: [], invoices: [], expenses: [],
      handovers: [], policies: [], waterBottles: [], staff: [], auditLogs: [], roomVerifications: [],
      inventoryProducts: [], inventorySuppliers: [], inventoryPurchases: [], inventoryStockMovements: [],
      posItems: [], posOrders: [], pettyCash: [], cashBankAccounts: [], vouchers: [], vendors: [],
      ownerPayments: [], reimbursements: [], dailyClosings: [], laundryOrders: [], lostAndFoundItems: [],
      cleaningLogs: [], notifications: [], travelAgents: [], agentCommissionPayments: [], posAdvanceBookings: []
    }, true, false);
    setSelectedHotelId('');
    if (firstSeg === 'superadmin') {
      setPortalLoginMode('superadmin');
      window.history.pushState({}, '', '/superadmin');
    } else if (firstSeg === 'hotelowner') {
      setPortalLoginMode('hotelowner');
      window.history.pushState({}, '', '/hotelowner');
    } else if (firstSeg === 'admin') {
      setPortalLoginMode('admin');
      window.history.pushState({}, '', '/admin');
    } else {
      setPortalLoginMode(null);
      setUnauthView('login');
      window.history.pushState({}, '', '/login');
    }
  };

  const handleOnboardComplete = async (newHotel: Hotel, _generatedRooms: Room[]): Promise<{ success: boolean; error?: string }> => {
    const incomingPhone = String(newHotel.phoneNumber || '').replace(/\D/g, '').slice(-10);
    const incomingEmail = String(newHotel.emailAddress || '').trim().toLowerCase();
    if (incomingPhone.length === 10) {
      const dupPhoneHotel = hotels.find(
        h => h.id !== newHotel.id && String(h.phoneNumber || '').replace(/\D/g, '').slice(-10) === incomingPhone
      );
      if (dupPhoneHotel) {
        const msg = `Mobile number ${incomingPhone} is already registered with another hotel property ("${dupPhoneHotel.name}"). Duplicate mobile numbers are not allowed.`;
        showToast(msg, 'error', 'Duplicate Mobile Number');
        return { success: false, error: msg };
      }
    }
    if (incomingEmail) {
      const dupEmailHotel = hotels.find(
        h => h.id !== newHotel.id && String(h.emailAddress || '').trim().toLowerCase() === incomingEmail
      );
      if (dupEmailHotel) {
        const msg = `Email ID "${incomingEmail}" is already registered with another hotel property ("${dupEmailHotel.name}"). Duplicate email addresses are not allowed.`;
        showToast(msg, 'error', 'Duplicate Email ID');
        return { success: false, error: msg };
      }
    }

    // Start newly onboarded hotel completely clean with zero static rooms, staff, or policies
    const seedRooms: Room[] = [];
    const seedStaffList: Staff[] = [];
    const seedPolicies: HotelPolicy[] = [];

    // Seed initial Audit Log
    const seedLog: AuditLog = {
      id: `AUD-${Date.now()}`,
      hotelId: newHotel.id,
      action: 'Property Onboarded',
      performedBy: 'SaaS Onboarding Wizard',
      details: `Self-onboarded property "${newHotel.name}" on ${newHotel.subscriptionPlan} package with ${newHotel.roomTierLimit} room tier limit.`,
      dateTime: new Date().toISOString()
    };

    const regNotification: AppNotification = {
      id: `NTF-${Date.now()}`,
      hotelId: 'SUPERADMIN',
      recipientRole: 'SuperAdmin',
      title: `New Property Registration: ${newHotel.name}`,
      message: `${newHotel.name} (${newHotel.subscriptionPlan} Plan, ${newHotel.roomTierLimit} rooms) registered via self-onboarding and awaits Super Admin approval.`,
      type: 'registration',
      severity: 'info',
      isRead: false,
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      linkPath: '/superadmin/hotels',
      entityId: newHotel.id,
    };

    // Confirm creation with backend onboarding API first
    const apiResult = await onboardHotelApi({
      hotel: newHotel,
      rooms: seedRooms,
      staff: seedStaffList,
      policies: seedPolicies,
      auditLog: seedLog,
      notification: regNotification,
    });

    if (!apiResult.success) {
      showToast(`Onboarding Failed: ${apiResult.error || 'Could not register property with the server.'}`, 'error', 'Onboarding Failed');
      return { success: false, error: apiResult.error };
    }

    // Track verified conversion event ONLY after successful account creation
    trackSeoConversionEvent(
      newHotel.subscriptionPlan === 'Trial' ? 'trial_registration' : 'subscription_purchase',
      {
        plan: newHotel.subscriptionPlan,
        roomTier: newHotel.roomTierLimit,
        value: Number(newHotel.subscriptionPrice || 0),
        currency: 'INR'
      }
    );

    const updatedHotels = [...hotels, newHotel];
    setHotels(updatedHotels);

    const updatedRooms = [...rawRooms, ...seedRooms];
    setRawRooms(updatedRooms);

    const updatedStaff = [...rawStaff, ...seedStaffList];
    setRawStaff(updatedStaff);

    const updatedPolicies = [...rawPolicies, ...seedPolicies];
    setRawPolicies(updatedPolicies);

    const updatedLogs = [seedLog, ...rawAuditLogs];
    setRawAuditLogs(updatedLogs);

    const updatedNotifications = [regNotification, ...rawNotifications];
    setRawNotifications(updatedNotifications);

    // Save locally without calling authenticated /api/db/sync (since /api/public/onboard already persisted on server)
    savePmsData({
      hotels: updatedHotels,
      rooms: updatedRooms,
      staff: updatedStaff,
      policies: updatedPolicies,
      auditLogs: updatedLogs,
      notifications: updatedNotifications,
    }, true);

    showToast(`Registration Submitted & Confirmed!\n\n"${newHotel.name}" has been registered in the cloud database. Your status is currently "PENDING".\n\nOnce the Super Admin approves your property, you can log in using:\n• Admin Portal (/admin): ${newHotel.username || 'admin'} (with your registered password)\n• Owner Portal (/hotelowner): ${newHotel.ownerUsername || `${newHotel.username || 'admin'}_owner`} (with your registered password)`, 'success', 'Registration Confirmed', 10000);
    setUnauthView('login');
    window.history.pushState({}, '', '/login');
    return { success: true };
  };


  return {
    handleUpdatePettyCash,
    handleUpdateCashBankAccounts,
    handleUpdateVouchers,
    handleUpdateVendors,
    handleUpdateOwnerPayments,
    handleUpdateReimbursements,
    handleUpdateDailyClosings,
    handleLoginSuccess,
    handleLogout,
    handleOnboardComplete,
  };
}
