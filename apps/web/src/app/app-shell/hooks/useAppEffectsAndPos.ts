/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react';
import { getPmsData, savePmsData, INITIAL_SYSTEM_WEBSITE } from '../../../data/dummyData';
import { fetchAllFromSupabase, fetchPublicWebsiteConfig, hasPendingSync, isBackendServerActive } from '../../../data/supabaseClient';
import { Booking, UserRole, SaaSPackage, CustomPage, InventoryProduct, InventoryCategory, InventorySupplier, InventoryPurchase, InventoryStockMovement, PosItem, PosOrder } from '@directstay/shared/types/pms';
import { mapPosSubTabToPath, prefetchPosHandoffCode } from '../../../features/pos/posConfigHelpers';
import { resolvePublicSeoPageFromPath } from '../../../features/public-site/seoManager';
import { subscribeAuthoritativeStatePatch, hasAuthSessionToken, getAuthoritativePatchSeq, getClientKnownStateRevision } from '../../../data/billingApi';
import { VALID_ADMIN_TABS, writeFastSessionSnapshot, isAccountDeletionPath } from '../routingAndSnapshots';

export function useAppEffectsAndPos(ctx: any): any {
  const [publicWebsiteConfigReady, setPublicWebsiteConfigReady] = useState(false);
  const {
    hotels,
    setPackages,
    setCustomPages,
    selectedHotelId,
    setSelectedHotelId,
    isStandalonePosMode,
    setSystemWebsite,
    superAdminSubTab,
    ownerSubTab,
    setRawNotifications,
    isNotFoundRoute,
    publicHotelBookingId,
    getStoredAuthToken,
    hasStoredValidAuth,
    isPublicWebsiteForced,
    portalLoginMode,
    setPortalLoginMode,
    isAuthenticated,
    setIsAuthenticated,
    setIsRedeemingPosHandoff,
    setLoggedInUser,
    unauthView,
    setIsInitialHydrating,
    setRawRooms,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    setRawInvoices,
    setRawExpenses,
    setRawWaterBottles,
    setRawAuditLogs,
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
    setRawLaundryOrders,
    rawPosItems,
    setRawPosItems,
    rawPosOrders,
    setRawPosOrders,
    setRawPettyCash,
    setRawFinanceVouchers,
    setRawDailyClosings,
    financeSubTab,
    frontDeskSubTab,
    roomSubTab,
    posSubTab,
    staffSubTab,
    profileSection,
    activeTab,
    currentRole,
    setCurrentRole,
    prevRoleRef,
    hasSyncedInitialLocationRef,
    applyAllPmsData,
    syncStateFromLocation,
  } = ctx;
  // Values produced by later hooks: read them at call time from the live context (see index.tsx).
  const live = ctx.__live;
  const handleAddAuditLogDirectly = (...args: any[]) => live.handleAddAuditLogDirectly(...args);

  useEffect(() => {
    const data = getPmsData();
    applyAllPmsData(data, false, false);

    const validSession = hasStoredValidAuth();
    const token = getStoredAuthToken();
    if (validSession && token) {
      setIsAuthenticated(true);
      sessionStorage.setItem('pms_session_token', token);
      sessionStorage.setItem('pms_auth_token', token);
      sessionStorage.setItem('pms_authenticated', 'true');
      const u = sessionStorage.getItem('pms_user') || localStorage.getItem('pms_user');
      if (u) setLoggedInUser(u);
    } else {
      setIsAuthenticated(false);
    }

    const searchParams = new URLSearchParams(window.location.search);
    const queryHotelId = searchParams.get('hotelId');
    const posHandoffParam = searchParams.get('posHandoff');
    if (queryHotelId) {
      setSelectedHotelId(queryHotelId);
      sessionStorage.setItem('pms_hotel_id', queryHotelId);
    }

    const savedRole = (sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role')) as UserRole;
    if (validSession && savedRole === 'SuperAdmin' && queryHotelId) {
      prevRoleRef.current = 'Admin';
      setCurrentRole('Admin');
    } else if (validSession && savedRole) {
      prevRoleRef.current = savedRole;
      setCurrentRole(savedRole);
    }

    syncStateFromLocation(undefined, validSession || Boolean(posHandoffParam), savedRole);
    hasSyncedInitialLocationRef.current = true;

    // Fetch remote data depending on whether an authenticated session token exists
    if (isBackendServerActive()) {
      if (validSession && token) {
        if (posHandoffParam) {
          searchParams.delete('posHandoff');
          const cleanQs = searchParams.toString();
          window.history.replaceState({}, '', `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ''}`);
        }
        void prefetchPosHandoffCode(queryHotelId || selectedHotelId);
        const patchSeqAtStart = getAuthoritativePatchSeq();
        fetchAllFromSupabase()
          .then(cloudData => {
            if (getAuthoritativePatchSeq() !== patchSeqAtStart) return;
            if (cloudData && Object.keys(cloudData).length > 0) {
              savePmsData(cloudData, true);
              applyAllPmsData(cloudData, false, true);
            }
          })
          .catch(() => {})
          .finally(() => {
            setIsInitialHydrating(false);
          });
      } else if (posHandoffParam) {
        searchParams.delete('posHandoff');
        const cleanQs = searchParams.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ''}`);
        fetch('/api/auth/pos-handoff/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ handoffCode: posHandoffParam }),
        })
          .then(r => (r.ok ? r.json() : null))
          .then(redeemed => {
            if (redeemed?.success && redeemed?.token) {
              const rRole = (redeemed.role === 'SuperAdmin' && queryHotelId ? 'Admin' : redeemed.role || 'Admin') as UserRole;
              const rHotel = queryHotelId || redeemed.hotelId || 'hotel-1';
              const rUser = redeemed.username || 'Admin';
              for (const store of [sessionStorage, localStorage]) {
                store.setItem('pms_authenticated', 'true');
                store.setItem('pms_session_token', redeemed.token);
                store.setItem('pms_auth_token', redeemed.token);
                store.setItem('pms_role', rRole);
                store.setItem('pms_user', rUser);
                store.setItem('pms_hotel_id', rHotel);
              }
              prevRoleRef.current = rRole;
              setCurrentRole(rRole);
              setLoggedInUser(rUser);
              setSelectedHotelId(rHotel);
              setIsAuthenticated(true);
              setPortalLoginMode(null);
              setIsInitialHydrating(true);
              void prefetchPosHandoffCode(rHotel);
              const patchSeqAtStart = getAuthoritativePatchSeq();
              return fetchAllFromSupabase().then(cloudData => {
                if (getAuthoritativePatchSeq() !== patchSeqAtStart) return;
                if (cloudData && Object.keys(cloudData).length > 0) {
                  savePmsData(cloudData, true);
                  applyAllPmsData(cloudData, false, true);
                }
              });
            } else {
              setPortalLoginMode('admin');
            }
          })
          .catch(() => {
            setPortalLoginMode('admin');
          })
          .finally(() => {
            setIsRedeemingPosHandoff(false);
            setIsInitialHydrating(false);
          });
      } else {
        fetchPublicWebsiteConfig().then(pubConfig => {
          if (pubConfig) {
            if (pubConfig.systemWebsite) {
              setSystemWebsite({ ...INITIAL_SYSTEM_WEBSITE, ...pubConfig.systemWebsite });
            }
            if (Array.isArray(pubConfig.customPages)) {
              setCustomPages(pubConfig.customPages);
            }
            if (Array.isArray(pubConfig.packages) && pubConfig.packages.length > 0) {
              setPackages(pubConfig.packages);
            }
          }
        }).catch(() => {}).finally(() => setPublicWebsiteConfigReady(true));
      }
    }

    // Listen to hash, popstate, and cross-tab storage/focus changes so 2 tabs can test simultaneously
    const handleUrlChange = () => {
      syncStateFromLocation();
    };
    let lastCrossTabSyncAt = 0;
    const handleCrossTabSync = () => {
      const now = Date.now();
      if (now - lastCrossTabSyncAt < 15000) return;
      if (hasPendingSync()) return;
      if (isBackendServerActive() && hasStoredValidAuth() && hasAuthSessionToken()) {
        lastCrossTabSyncAt = now;
        const patchSeqAtStart = getAuthoritativePatchSeq();
        fetchAllFromSupabase()
          .then(cloudData => {
            if (!hasStoredValidAuth() || hasPendingSync()) return;
            // Reject stale snapshot if an authoritative Check-In / Payment / Checkout committed while this GET was in flight
            if (getAuthoritativePatchSeq() !== patchSeqAtStart) return;
            if (cloudData && Object.keys(cloudData).length > 0) {
              const incomingRev = Number(cloudData._stateRevision);
              if (Number.isFinite(incomingRev) && incomingRev > 0 && incomingRev < getClientKnownStateRevision()) {
                return;
              }
              savePmsData(cloudData, true);
              applyAllPmsData(cloudData, false, true);
            }
          })
          .catch(() => {});
      }
    };
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('storage', handleCrossTabSync);
    window.addEventListener('focus', handleCrossTabSync);
    return () => {
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('storage', handleCrossTabSync);
      window.removeEventListener('focus', handleCrossTabSync);
    };
  }, []);

  // Merge authoritative backend billing patches into App root state + memory cache + fast snapshot synchronously
  useEffect(() => {
    const mergeHotelScoped = <T extends { hotelId?: string; id?: string }>(
      prev: T[],
      incoming: T[] | undefined,
      hotelId: string,
      mergeMode?: 'replace' | 'upsert'
    ): T[] | null => {
      if (!Array.isArray(incoming)) return null;
      if (mergeMode === 'upsert') {
        const incomingById = new Map<string, T>();
        for (const item of incoming) {
          const id = String(item?.id || '');
          if (!id) continue;
          incomingById.set(id, { ...item, hotelId: item?.hotelId || hotelId });
        }
        const seen = new Set<string>();
        const updatedExisting = prev
          .filter(item => String(item?.id || ''))
          .map(item => {
            const id = String(item?.id || '');
            const patchItem = incomingById.get(id);
            if (!patchItem) return item;
            seen.add(id);
            return { ...item, ...patchItem };
          });
        const inserted: T[] = [];
        for (const item of incoming) {
          const id = String(item?.id || '');
          if (!id || seen.has(id)) continue;
          seen.add(id);
          inserted.push({ ...item, hotelId: item?.hotelId || hotelId });
        }
        return [...inserted, ...updatedExisting];
      }
      const others = prev.filter(item => (item?.hotelId || 'hotel-1') !== hotelId);
      const stamped = incoming.map(item => ({ ...item, hotelId: item?.hotelId || hotelId }));
      return [...others, ...stamped];
    };

    return subscribeAuthoritativeStatePatch(patch => {
      const targetHotelId = patch.hotelId || selectedHotelId || 'hotel-1';
      const currentCache = getPmsData() as Record<string, any>;
      const cachePatch: Record<string, any> = {};
      if (patch.stateRevision !== undefined && Number.isFinite(Number(patch.stateRevision))) {
        cachePatch._stateRevision = Number(patch.stateRevision);
      }

      const applyCollection = <T extends { hotelId?: string; id?: string }>(
        incoming: T[] | undefined,
        setter: React.Dispatch<React.SetStateAction<T[]>>,
        cacheKey: string
      ) => {
        if (!Array.isArray(incoming)) return;
        const baseCacheArr: T[] = Array.isArray(currentCache?.[cacheKey]) ? currentCache[cacheKey] : [];
        const mergedForCache = mergeHotelScoped(baseCacheArr, incoming, targetHotelId, patch.mergeMode);
        if (mergedForCache) {
          cachePatch[cacheKey] = mergedForCache;
        }
        setter(prev => mergeHotelScoped(prev, incoming, targetHotelId, patch.mergeMode) ?? prev);
      };

      applyCollection(patch.bookings, setRawBookings, 'bookings');
      applyCollection(patch.checkins, setRawCheckins, 'checkins');
      applyCollection(patch.invoices, setRawInvoices, 'invoices');
      applyCollection(patch.rooms, setRawRooms, 'rooms');
      applyCollection(patch.posOrders, setRawPosOrders, 'posOrders');
      applyCollection(patch.vouchers, setRawFinanceVouchers, 'vouchers');
      applyCollection(patch.waterBottles, setRawWaterBottles, 'waterBottles');
      applyCollection(patch.auditLogs, setRawAuditLogs, 'auditLogs');
      applyCollection(patch.notifications, setRawNotifications, 'notifications');
      applyCollection(patch.expenses, setRawExpenses, 'expenses');
      applyCollection(patch.pettyCash, setRawPettyCash, 'pettyCash');
      applyCollection(patch.dailyClosings, setRawDailyClosings, 'dailyClosings');
      applyCollection(patch.inventoryProducts, setRawInventoryProducts, 'inventoryProducts');
      applyCollection(patch.inventoryStockMovements, setRawInventoryStockMovements, 'inventoryStockMovements');
      if (typeof setRawLaundryOrders === 'function') applyCollection(patch.laundryOrders, setRawLaundryOrders, 'laundryOrders');

      // Persist synchronously to both pmsMemoryCache and pms_fast_snapshot so reloads never revert to stale state
      if (Object.keys(cachePatch).length > 0) {
        savePmsData(cachePatch, true);
        writeFastSessionSnapshot({ ...currentCache, ...cachePatch });
      }
    });
  }, [selectedHotelId]);

  // Keep browser URL synchronized with active dashboard navigation state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedInitialLocationRef.current) return;
    if (isNotFoundRoute || isPublicWebsiteForced || publicHotelBookingId !== null || portalLoginMode !== null) return;

    const currentCleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const firstSeg = currentCleanPath.split('/').filter(Boolean)[0]?.toLowerCase();

    if (!isAuthenticated) {
      if (
        firstSeg === 'superadmin' ||
        firstSeg === 'superamdin' ||
        firstSeg === 'admin' ||
        firstSeg === 'hotelowner' ||
        firstSeg === 'pos'
      ) {
        return;
      }
      if (unauthView === 'login') {
        if (currentCleanPath !== '/login') {
          window.history.pushState({}, '', '/login');
        }
        return;
      }
      if (
        firstSeg === 'prototype' ||
        firstSeg === 'mobile-prototype' ||
        isAccountDeletionPath(currentCleanPath) ||
        Boolean(resolvePublicSeoPageFromPath(currentCleanPath).pageKey)
      ) {
        return;
      }
      if (currentCleanPath !== '/') {
        window.history.pushState({}, '', '/');
      }
      return;
    }

    let targetPath = '/admin';
    if (isStandalonePosMode && activeTab === 'pos') {
      targetPath = mapPosSubTabToPath(posSubTab);
    } else if (currentRole === 'SuperAdmin') {
      if (activeTab === 'profile') {
        targetPath = '/superadmin/profile';
      } else if (activeTab === 'notifications') {
        targetPath = '/superadmin/notifications';
      } else {
        if (superAdminSubTab === 'packages' && currentCleanPath === '/superadmin/subscriptions') {
          targetPath = '/superadmin/subscriptions';
        } else if (superAdminSubTab === 'website' && currentCleanPath === '/superadmin/website-cms') {
          targetPath = '/superadmin/website-cms';
        } else if (superAdminSubTab === 'dashboard' && currentCleanPath === '/superadmin/dashboard') {
          targetPath = '/superadmin/dashboard';
        } else {
          targetPath = superAdminSubTab === 'dashboard' ? '/superadmin' : `/superadmin/${superAdminSubTab}`;
        }
      }
    } else if (currentRole === 'Owner') {
      if (activeTab === 'profile') {
        targetPath = '/hotelowner/profile';
      } else if (activeTab === 'notifications') {
        targetPath = '/hotelowner/notifications';
      } else {
        if (ownerSubTab === 'financials' && currentCleanPath === '/hotelowner/finances') {
          targetPath = '/hotelowner/finances';
        } else if (ownerSubTab === 'occupancy' && currentCleanPath === '/hotelowner/reports') {
          targetPath = '/hotelowner/reports';
        } else if (ownerSubTab === 'dashboard' && currentCleanPath === '/hotelowner/dashboard') {
          targetPath = '/hotelowner/dashboard';
        } else {
          targetPath = ownerSubTab === 'dashboard' ? '/hotelowner' : `/hotelowner/${ownerSubTab}`;
        }
      }
    } else {
      if (activeTab === 'dashboard') {
        targetPath = currentCleanPath === '/admin/dashboard' ? '/admin/dashboard' : '/admin';
      } else if (activeTab === 'bookings' && currentCleanPath === '/admin/reservations') {
        targetPath = '/admin/reservations';
      } else if (activeTab === 'checkin' && currentCleanPath === '/admin/check-in') {
        targetPath = '/admin/check-in';
      } else if (activeTab === 'invoice' && currentCleanPath === '/admin/billing') {
        targetPath = '/admin/billing';
      } else if (activeTab === 'frontDesk') {
        if (frontDeskSubTab === 'checkout' && (currentCleanPath === '/admin/check-out' || currentCleanPath === '/admin/checkout')) {
          targetPath = currentCleanPath;
        } else {
          targetPath = frontDeskSubTab && frontDeskSubTab !== 'dashboard'
            ? `/admin/frontDesk/${frontDeskSubTab}`
            : '/admin/frontDesk';
        }
      } else if (activeTab === 'finance') {
        targetPath = financeSubTab && financeSubTab !== 'dashboard'
          ? `/admin/finance/${financeSubTab}`
          : '/admin/finance';
      } else if (activeTab === 'rooms') {
        targetPath = roomSubTab && roomSubTab !== 'dashboard'
          ? `/admin/rooms/${roomSubTab}`
          : '/admin/rooms';
      } else if (activeTab === 'staff') {
        targetPath = staffSubTab && staffSubTab !== 'directory'
          ? `/admin/staff/${staffSubTab}`
          : '/admin/staff';
      } else if (activeTab === 'profile') {
        targetPath = profileSection && profileSection !== 'general'
          ? `/admin/profile/${profileSection}`
          : '/admin/profile';
      } else if (VALID_ADMIN_TABS.has(activeTab)) {
        targetPath = `/admin/${activeTab}`;
      } else {
        targetPath = '/admin';
      }
    }

    if (currentCleanPath !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, [isAuthenticated, unauthView, currentRole, activeTab, superAdminSubTab, ownerSubTab, frontDeskSubTab, financeSubTab, roomSubTab, staffSubTab, posSubTab, profileSection, isStandalonePosMode, isNotFoundRoute, isPublicWebsiteForced, publicHotelBookingId, portalLoginMode]);

  const handleUpdatePackages = (updatedPackages: SaaSPackage[]) => {
    setPackages(updatedPackages);
    savePmsData({ packages: updatedPackages });
    handleAddAuditLogDirectly(
      'SaaS Packages Updated',
      `Updated SaaS subscription packages catalog (${updatedPackages.length} active packages).`
    );
  };

  const handleUpdateCustomPages = (updatedPages: CustomPage[]) => {
    setCustomPages(updatedPages);
    savePmsData({ customPages: updatedPages });
    handleAddAuditLogDirectly(
      'CMS Custom Pages Updated',
      `Updated platform CMS custom pages (${updatedPages.length} pages).`
    );
  };

  const handleUpdateInventoryProducts = (updatedProds: InventoryProduct[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherProds = rawInventoryProducts.filter(p => (p.hotelId || 'hotel-1') !== targetHotel);
    const newRaw = [...otherProds, ...updatedProds.map(p => ({ ...p, hotelId: p.hotelId || targetHotel }))];
    setRawInventoryProducts(newRaw);
    savePmsData({ inventoryProducts: newRaw });
  };

  const handleUpdateInventoryCategories = (updatedCats: InventoryCategory[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherCats = rawInventoryCategories.filter(c => (c.hotelId || 'hotel-1') !== targetHotel);
    const newRaw = [...otherCats, ...updatedCats.map(c => ({ ...c, hotelId: c.hotelId || targetHotel }))];
    setRawInventoryCategories(newRaw);
    savePmsData({ inventoryCategories: newRaw });
  };

  const handleUpdateInventorySuppliers = (updatedSups: InventorySupplier[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherSups = rawInventorySuppliers.filter(s => (s.hotelId || 'hotel-1') !== targetHotel);
    const newRaw = [...otherSups, ...updatedSups.map(s => ({ ...s, hotelId: s.hotelId || targetHotel }))];
    setRawInventorySuppliers(newRaw);
    savePmsData({ inventorySuppliers: newRaw });
  };

  const handleUpdateInventoryPurchases = (updatedPurs: InventoryPurchase[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherPurs = rawInventoryPurchases.filter(p => (p.hotelId || 'hotel-1') !== targetHotel);
    const newRaw = [...otherPurs, ...updatedPurs.map(p => ({ ...p, hotelId: p.hotelId || targetHotel }))];
    setRawInventoryPurchases(newRaw);
    savePmsData({ inventoryPurchases: newRaw });
  };

  const handleUpdateInventoryMovements = (updatedMovs: InventoryStockMovement[]) => {
    const targetHotel = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherMovs = rawInventoryStockMovements.filter(m => (m.hotelId || 'hotel-1') !== targetHotel);
    const newRaw = [...otherMovs, ...updatedMovs.map(m => ({ ...m, hotelId: m.hotelId || targetHotel }))];
    setRawInventoryStockMovements(newRaw);
    savePmsData({ inventoryStockMovements: newRaw });
  };

  const handleUpdatePosItems = (updatedItems: PosItem[]) => {
    const targetHotelId = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherItems = rawPosItems.filter(i => (i.hotelId || 'hotel-1') !== targetHotelId);
    const newRaw = [...otherItems, ...updatedItems.map(i => ({ ...i, hotelId: i.hotelId || targetHotelId }))];
    setRawPosItems(newRaw);
    savePmsData({ posItems: newRaw });
  };

  const handleUpdatePosOrders = (updatedOrders: PosOrder[]) => {
    const targetHotelId = live.effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const otherOrders = rawPosOrders.filter(o => (o.hotelId || 'hotel-1') !== targetHotelId);
    const newRaw = [...otherOrders, ...updatedOrders.map(o => ({ ...o, hotelId: o.hotelId || targetHotelId }))];

    // When a food order is DELETED or CANCELLED / VOIDED, its Room Charge must also leave the room folio
    // (check-in extraCharges EC-POS-x + booking otherServices copy), otherwise the guest stays billed for it.
    const isDeadPos = (o: any): boolean =>
      ['cancelled', 'voided'].includes(String(o?.status || '').toLowerCase()) ||
      String(o?.kotStatus || '').toLowerCase() === 'cancelled' ||
      String(o?.kitchenStatus || '').toLowerCase() === 'cancelled';
    const prevHotelOrders = rawPosOrders.filter(o => (o.hotelId || 'hotel-1') === targetHotelId);
    const nextById = new Map<string, any>(updatedOrders.map(o => [String(o.id), o]));
    const deadOrders: any[] = [];
    prevHotelOrders.forEach(prevOrd => {
      const nextOrd = nextById.get(String(prevOrd.id));
      if (!nextOrd) deadOrders.push(prevOrd); // deleted
      else if (isDeadPos(nextOrd) && !isDeadPos(prevOrd)) deadOrders.push(nextOrd); // newly cancelled / voided
    });

    if (deadOrders.length > 0) {
      const matchesDeadOrder = (rec: any): boolean => {
        const recId = String(rec?.id || '');
        const recSrc = String(rec?.sourceId || '');
        const desc = String(rec?.description || rec?.itemsSummary || '');
        return deadOrders.some(d => {
          const did = String(d.id || '');
          const dno = String(d.orderNumber || '');
          if (did && (recId === `EC-POS-${did}` || recId === did || recSrc === did)) return true;
          if (d.folioChargeId && recId === String(d.folioChargeId)) return true;
          if (dno && String(rec?.orderNumber || '') === dno) return true;
          if (dno) {
            const esc = dno.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            if (new RegExp(`#${esc}(?![\\w-])`, 'i').test(desc)) return true;
          }
          return false;
        });
      };

      let checkinsChanged = false;
      const purgedCheckins = rawCheckins.map(c => {
        if ((c.hotelId || 'hotel-1') !== targetHotelId) return c;
        const charges = Array.isArray(c.extraCharges) ? c.extraCharges : [];
        const removed = charges.filter(ec => matchesDeadOrder(ec));
        if (removed.length === 0) return c;
        checkinsChanged = true;
        const removedAmt = removed.reduce((s, ec) => s + (Number(ec.amount) || 0), 0);
        return {
          ...c,
          extraCharges: charges.filter(ec => !matchesDeadOrder(ec)),
          pendingAmount: Math.max(0, (Number(c.pendingAmount) || 0) - removedAmt),
        };
      });

      let bookingsChanged = false;
      const purgedBookings = rawBookings.map(b => {
        if ((b.hotelId || 'hotel-1') !== targetHotelId) return b;
        const svcs: any[] = Array.isArray((b as any).otherServices) ? (b as any).otherServices : [];
        if (!svcs.some(sv => matchesDeadOrder(sv))) return b;
        bookingsChanged = true;
        return { ...b, otherServices: svcs.filter(sv => !matchesDeadOrder(sv)) } as Booking;
      });

      setRawPosOrders(newRaw);
      const patch: Record<string, any> = { posOrders: newRaw };
      if (checkinsChanged) {
        setRawCheckins(purgedCheckins);
        patch.checkins = purgedCheckins;
      }
      if (bookingsChanged) {
        setRawBookings(purgedBookings);
        patch.bookings = purgedBookings;
      }
      savePmsData(patch);
      return;
    }

    setRawPosOrders(newRaw);
    savePmsData({ posOrders: newRaw });
  };

  return {
    publicWebsiteConfigReady,
    handleUpdatePackages,
    handleUpdateCustomPages,
    handleUpdateInventoryProducts,
    handleUpdateInventoryCategories,
    handleUpdateInventorySuppliers,
    handleUpdateInventoryPurchases,
    handleUpdateInventoryMovements,
    handleUpdatePosItems,
    handleUpdatePosOrders,
  };
}
