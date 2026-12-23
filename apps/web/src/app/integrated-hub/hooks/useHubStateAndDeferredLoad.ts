import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { saveRbacMatrix } from '../../rbacPermissions';
import { AssetGroup, AuditLogEntry, BookingRecord, CashBankAccountRecord, DailyClosingEntry, FinanceExpenseRecord, FinanceVoucherRecord, HousekeepingTask, InventoryItemRecord, InventoryPurchaseRecord, InventorySupplierRecord, InvoiceRecord, LaundryOrderRecord, LostFoundRecord, OtaChannelRecord, OwnerPaymentRecord, PettyCashRecord, PosMenuItem, PosOrderRecord, PriceHistoryRecord, RoomAsset, RoomBlockRecord, StaffMemberRecord, StaffReimbursementRecord, StockMovementRecord, WaterBottleLogEntry, VendorBillRecord, MiscellaneousIncomeRecord, OtaSettlementRecord } from '@directstay/shared/types/hub';
import { getHotelTaxSettings, useHotelTaxSettings } from '../../../shared/lib/taxSettings';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { type InventoryProduct, type InventoryStockMovement } from '@directstay/shared/types/pms';
import { preloadScreens } from '../../../shared/lib/lazyScreen';
import { deferredModuleCollections, deferredModuleSession, deferredCollectionKey, setDeferredModuleSession, DeferredCollection } from '../mappers/roomAndDocMappers';
import { hydrateBookingsRoomsInvoices } from '../mappers/hydrateBookingsRoomsInvoices';
import { hydrateOpsFinanceStaff } from '../mappers/hydrateOpsFinanceStaff';
import type { IntegratedAdminPmsHubProps } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { applyLinenStockInOut, isLinenTracked, linenStockOf } from '@directstay/shared/laundry/linenStock';
import { showToast } from '@directstay/shared/lib/toast';

export function useHubStateAndDeferredLoad({
  activeTab,
  setActiveTab,
  frontDeskSubTab,
  setFrontDeskSubTab,
  financeSubTab,
  setFinanceSubTab,
  roomSubTab: propRoomSubTab,
  setRoomSubTab: propSetRoomSubTab,
  housekeepingSubTab: propHousekeepingSubTab,
  setHousekeepingSubTab: propSetHousekeepingSubTab,
  posSubTab: propPosSubTab,
  setPosSubTab: propSetPosSubTab,
  inventorySubTab: propInventorySubTab,
  setInventorySubTab: propSetInventorySubTab,
  otaSubTab: propOtaSubTab,
  setOtaSubTab: propSetOtaSubTab,
  reportsSubTab: propReportsSubTab,
  setReportsSubTab: propSetReportsSubTab,
  staffSubTab: propStaffSubTab,
  setStaffSubTab: propSetStaffSubTab,
  invoiceSubTab: propInvoiceSubTab,
  setInvoiceSubTab: propSetInvoiceSubTab,
  selectedHotelId = 'hotel-1',
  hotelName,
  hotelAddress,
  hotelGst,
  hotelPhone,
  hotelEmail,
  hotelSettings,
  onUpdateHotelSettings,
  currentRole = 'Admin',
  loggedInUser,
  onAddAuditLog,
  setSelectedBookingForCheckin,
  appRooms = [],
  appBookings = [],
  appCheckins = [],
  appInvoices = [],
  appExpenses = [],
  appStaff = [],
  appAuditLogs = [],
  appWaterBottles = [],
  appPosItems = [],
  appPosOrders = [],
  appInventoryProducts = [],
  appInventoryCategories = [],
  appInventorySuppliers = [],
  appInventoryPurchases = [],
  appInventoryStockMovements = [],
  appPettyCash = [],
  appCashBankAccounts = [],
  appVouchers = [],
  appOwnerPayments = [],
  appHandovers = [],
  appReimbursements = [],
  appDailyClosings = [],
  appLaundryOrders = [],
  appLostAndFoundItems = [],
  appCleaningLogs = [],
  appTravelAgents = [],
  appAgentCommissionPayments = [],
  appPosAdvanceBookings = [],
  appPosCategories = [],
  appPosTables = [],
  appRolePermissions = [],
  onUpdateRooms,
  onUpdateBookings,
  onUpdateCheckins,
  onUpdateInvoices,
  onUpdateExpenses,
  onUpdateStaff,
  onUpdateWaterBottles,
  onUpdatePosItems,
  onUpdatePosOrders,
  onUpdateInventoryProducts,
  onUpdateInventoryCategories,
  onUpdateInventorySuppliers,
  onUpdateInventoryPurchases,
  onUpdateInventoryMovements,
  onUpdatePettyCash,
  onUpdateCashBankAccounts,
  onUpdateVouchers,
  onUpdateOwnerPayments,
  onUpdateReimbursements,
  onUpdateDailyClosings,
  onUpdateLaundryOrders,
  onUpdateLostAndFoundItems,
  onUpdateCleaningLogs,
  onUpdateTravelAgents,
  onUpdateAgentCommissionPayments,
  onUpdatePosAdvanceBookings,
  onUpdatePosCategories,
  onUpdatePosTables,
  onCascadeDeleteGuest,
}: IntegratedAdminPmsHubProps): any {
  const [hubTaxSettings] = useHotelTaxSettings();
  const billSettings = React.useMemo(
    () => normalizeBillSettings(getHotelTaxSettings(), hubTaxSettings, hotelSettings),
    [hubTaxSettings, hotelSettings]
  );

  // Wipe any legacy dummy localStorage keys on mount
  // [v2] Once the admin panel is open, download the other modules in the background (instant tab switches).
  useEffect(() => {
    preloadScreens();
  }, []);

  useEffect(() => {
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('directstay_integrated_pms_v2_')) {
          localStorage.removeItem(k);
        }
      });
    } catch {
      // ignore
    }
  }, []);

  // Sub-Tab States for internal modules (synced with Sidebar props when provided)
  const [localInvoiceSubTab, setLocalInvoiceSubTab] = useState<string>('all');
  const [localRoomSubTab, setLocalRoomSubTab] = useState<string>('dashboard');
  const [localHousekeepingSubTab, setLocalHousekeepingSubTab] = useState<string>('dashboard');
  const [localPosSubTab, setLocalPosSubTab] = useState<string>('terminal');
  const [localInventorySubTab, setLocalInventorySubTab] = useState<string>('dashboard');
  const [localOtaSubTab, setLocalOtaSubTab] = useState<string>('channels');
  const [localReportsSubTab, setLocalReportsSubTab] = useState<string>('dashboard');
  const [localStaffSubTab, setLocalStaffSubTab] = useState<string>('directory');
  const [inventoryViewMode, setInventoryViewMode] = useState<'modern' | 'catalog'>('modern');

  const invoiceSubTab = propInvoiceSubTab ?? localInvoiceSubTab;
  const setInvoiceSubTab = propSetInvoiceSubTab ?? setLocalInvoiceSubTab;
  const roomSubTab = propRoomSubTab ?? localRoomSubTab;
  const setRoomSubTab = propSetRoomSubTab ?? setLocalRoomSubTab;
  const housekeepingSubTab = propHousekeepingSubTab ?? localHousekeepingSubTab;
  const setHousekeepingSubTab = propSetHousekeepingSubTab ?? setLocalHousekeepingSubTab;
  const posSubTab = propPosSubTab ?? localPosSubTab;
  const setPosSubTab = propSetPosSubTab ?? setLocalPosSubTab;
  const inventorySubTab = propInventorySubTab ?? localInventorySubTab;
  const setInventorySubTab = propSetInventorySubTab ?? setLocalInventorySubTab;
  const otaSubTab = propOtaSubTab ?? localOtaSubTab;
  const setOtaSubTab = propSetOtaSubTab ?? setLocalOtaSubTab;
  const reportsSubTab = propReportsSubTab ?? localReportsSubTab;
  const setReportsSubTab = propSetReportsSubTab ?? setLocalReportsSubTab;
  const staffSubTab = propStaffSubTab ?? localStaffSubTab;
  const setStaffSubTab = propSetStaffSubTab ?? setLocalStaffSubTab;

  // Helper to persist any module collection directly to MongoDB Atlas via /api/pms/modules/:collection
  const persistModuleCollectionToApi = async (collectionKey: string, items: any[]) => {
    try {
      const token = sessionStorage.getItem('pms_session_token') || localStorage.getItem('pms_session_token') || '';
      const role = sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role') || currentRole || 'Admin';
      const user = sessionStorage.getItem('pms_user') || localStorage.getItem('pms_user') || loggedInUser || 'Admin';
      const response = await fetch(`/api/pms/modules/${collectionKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': token,
          'x-user-role': role,
          'x-hotel-id': selectedHotelId,
          'x-target-hotel-id': selectedHotelId,
          'x-user-name': user,
        },
        body: JSON.stringify({
          hotelId: selectedHotelId,
          items: items.map((item) => ({ ...item, hotelId: selectedHotelId })),
        }),
      });
      if (response.ok && deferredModuleSession === token) {
        deferredModuleCollections.set(deferredCollectionKey(role, selectedHotelId, collectionKey), Promise.resolve(items));
      }
    } catch {
      // Non-blocking fallback
    }
  };

  // Master Dynamic State (Synced with App.tsx MongoDB Atlas State)
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [rooms, setRooms] = useState<RoomAsset[]>([]);
  const [assetGroups, setAssetGroups] = useState<AssetGroup[]>([]);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlockRecord[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [laundryOrders, setLaundryOrders] = useState<LaundryOrderRecord[]>([]);
  const [lostFound, setLostFound] = useState<LostFoundRecord[]>([]);
  const [posMenu, setPosMenu] = useState<PosMenuItem[]>([]);
  const [posOrders, setPosOrders] = useState<PosOrderRecord[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemRecord[]>([]);
  const [suppliers, setSuppliers] = useState<InventorySupplierRecord[]>([]);
  const [purchases, setPurchases] = useState<InventoryPurchaseRecord[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>([]);

  const latestInvItemsRef = useRef<InventoryItemRecord[]>([]);
  const latestAppInvProductsRef = useRef<InventoryProduct[]>(appInventoryProducts);
  const latestAppInvMovementsRef = useRef<InventoryStockMovement[]>(appInventoryStockMovements);
  const stockMovSeqRef = useRef<number>(0);

  useEffect(() => {
    latestInvItemsRef.current = inventoryItems;
  }, [inventoryItems]);
  useEffect(() => {
    latestAppInvProductsRef.current = appInventoryProducts;
  }, [appInventoryProducts]);
  useEffect(() => {
    latestAppInvMovementsRef.current = appInventoryStockMovements;
  }, [appInventoryStockMovements]);

  const recordWarehouseStockMovement = (
    itemId: string,
    type: 'IN' | 'OUT',
    qty: number,
    department: string,
    reason: string
  ) => {
    const r4 = (v: number) => Math.round(v * 10000) / 10000;
    const cleanQty = r4(Math.max(0, Number(qty) || 0));
    if (cleanQty <= 0) return;

    const currentItems = latestInvItemsRef.current;
    const target = currentItems.find((i) => i.id === itemId);
    if (!target) return;
    // Linen items: new pieces go to Clean Stock and only clean pieces can be issued (server keeps the same rule).
    const linenProduct = latestAppInvProductsRef.current.find((ip) => ip.id === itemId && isLinenTracked(ip));
    if (linenProduct && type === 'OUT' && linenStockOf(linenProduct).clean < cleanQty) {
      showToast(
        `Only ${linenStockOf(linenProduct).clean} of "${linenProduct.name}" are in Clean Stock; the rest are in rooms, dirty or at the laundry.`,
        'error'
      );
      return;
    }

    const nextItems = currentItems.map((i) => {
      if (i.id !== itemId) return i;
      const nextStock =
        type === 'IN' ? r4((Number(i.currentStock) || 0) + cleanQty) : r4(Math.max(0, (Number(i.currentStock) || 0) - cleanQty));
      return { ...i, currentStock: nextStock };
    });
    latestInvItemsRef.current = nextItems;
    setInventoryItems(nextItems);

    if (onUpdateInventoryProducts) {
      const nextProducts = latestAppInvProductsRef.current.map((ip) => {
        if (ip.id !== itemId) return ip;
        if (isLinenTracked(ip)) return { ...(applyLinenStockInOut(ip, type, cleanQty) || ip), lastUpdated: getTodayIst() } as InventoryProduct;
        const nextStock =
          type === 'IN'
            ? r4((Number(ip.currentStock) || 0) + cleanQty)
            : r4(Math.max(0, (Number(ip.currentStock) || 0) - cleanQty));
        const minSt = Number(ip.minimumStock ?? target.minStock) || 0;
        return {
          ...ip,
          currentStock: nextStock,
          status: nextStock <= minSt ? 'Low Stock' : 'In Stock',
          lastUpdated: getTodayIst(),
        } as InventoryProduct;
      });
      latestAppInvProductsRef.current = nextProducts;
      onUpdateInventoryProducts(nextProducts);
    }

    stockMovSeqRef.current += 1;
    const newMovId = `SM-${Date.now()}-${stockMovSeqRef.current}`;
    const todayIso = getTodayIst();
    const localMov: StockMovementRecord = {
      id: newMovId,
      date: todayIso,
      productName: target.name,
      type,
      qty: cleanQty,
      department,
      reason,
      handledBy: loggedInUser || 'Restaurant Staff',
    };
    setStockMovements((prev) => [localMov, ...prev]);

    if (onUpdateInventoryMovements) {
      const dbMov: InventoryStockMovement = {
        id: newMovId,
        hotelId: selectedHotelId,
        productId: target.id,
        productName: target.name,
        productCode: target.code,
        type,
        quantity: cleanQty,
        date: todayIso,
        reason: `${department}: ${reason}`,
        notes: reason,
      };
      const nextDbMovs = [dbMov, ...latestAppInvMovementsRef.current];
      latestAppInvMovementsRef.current = nextDbMovs;
      onUpdateInventoryMovements(nextDbMovs);
    }
  };
  const [otaChannels, setOtaChannels] = useState<OtaChannelRecord[]>([
    {
      id: 'ota-mmt',
      name: 'MakeMyTrip',
      logoBadge: 'MMT',
      connected: false,
      hotelCode: '',
      commissionPercent: 15,
      markupPercent: 15,
      lastSync: 'Not Synced',
      bookingsCount: 0,
      revenueGenerated: 0,
      status: 'Disconnected',
    },
    {
      id: 'ota-goi',
      name: 'Goibibo',
      logoBadge: 'GOI',
      connected: false,
      hotelCode: '',
      commissionPercent: 15,
      markupPercent: 15,
      lastSync: 'Not Synced',
      bookingsCount: 0,
      revenueGenerated: 0,
      status: 'Disconnected',
    },
    {
      id: 'ota-bdc',
      name: 'Booking.com',
      logoBadge: 'BDC',
      connected: false,
      hotelCode: '',
      commissionPercent: 18,
      markupPercent: 18,
      lastSync: 'Not Synced',
      bookingsCount: 0,
      revenueGenerated: 0,
      status: 'Disconnected',
    },
    {
      id: 'ota-agd',
      name: 'Agoda',
      logoBadge: 'AGD',
      connected: false,
      hotelCode: '',
      commissionPercent: 16,
      markupPercent: 16,
      lastSync: 'Not Synced',
      bookingsCount: 0,
      revenueGenerated: 0,
      status: 'Disconnected',
    },
  ]);
  const [expenses, setExpenses] = useState<FinanceExpenseRecord[]>([]);
  const [vouchers, setVouchers] = useState<FinanceVoucherRecord[]>([]);
  const [accounts, setAccounts] = useState<CashBankAccountRecord[]>([]);
  const [pettyCash, setPettyCash] = useState<PettyCashRecord[]>([]);
  const [ownerPayments, setOwnerPayments] = useState<OwnerPaymentRecord[]>([]);
  const [reimbursements, setReimbursements] = useState<StaffReimbursementRecord[]>([]);
  const [dailyClosings, setDailyClosings] = useState<DailyClosingEntry[]>([]);
  const [vendorBills, setVendorBills] = useState<VendorBillRecord[]>([]);
  const [miscIncome, setMiscIncome] = useState<MiscellaneousIncomeRecord[]>([]);
  const [otaSettlements, setOtaSettlements] = useState<OtaSettlementRecord[]>([]);
  const [staff, setStaff] = useState<StaffMemberRecord[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterBottleLogEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const originalOtaChannels = useRef(otaChannels);
  const appliedModuleData = useRef({ scope: '', collections: new Set<DeferredCollection>() });

  useEffect(() => {
    const token = sessionStorage.getItem('pms_session_token') || localStorage.getItem('pms_session_token') || '';
    const role = sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role') || currentRole || 'Admin';
    const storedHotelId = sessionStorage.getItem('pms_hotel_id') || localStorage.getItem('pms_hotel_id') || '';
    if (!token || !selectedHotelId || (role !== 'SuperAdmin' && storedHotelId && selectedHotelId !== storedHotelId)) return;

    if (deferredModuleSession !== token) {
      setDeferredModuleSession(token);
      deferredModuleCollections.clear();
    }
    const scope = JSON.stringify([token, role, selectedHotelId]);
    if (appliedModuleData.current.scope !== scope) {
      appliedModuleData.current = { scope, collections: new Set() };
      setAssetGroups([]);
      setRoomBlocks([]);
      setPriceHistory([]);
      setOtaChannels(originalOtaChannels.current);
      setVendorBills([]);
      setMiscIncome([]);
      setOtaSettlements([]);
    }

    let cancelled = false;
    const headers = {
      'x-session-token': token,
      'x-user-role': role,
      'x-hotel-id': selectedHotelId,
      'x-target-hotel-id': selectedHotelId,
    };
    const apply: Record<DeferredCollection, (rows: any[]) => void> = {
      assetGroups: (rows) => setAssetGroups((current) =>
        [...rows, ...current.filter((item) => !rows.some((row) => row.id === item.id))]
      ),
      roomBlocks: setRoomBlocks,
      priceHistory: setPriceHistory,
      otaChannels: (rows) => setOtaChannels(rows.length ? rows : originalOtaChannels.current),
      vendorBills: setVendorBills,
      miscIncome: setMiscIncome,
      otaSettlements: setOtaSettlements,
      rbacMatrix: (rows) => { if (rows[0]?.matrix) saveRbacMatrix(rows[0].matrix); },
    };
    const load = (collection: DeferredCollection) => {
      if (appliedModuleData.current.collections.has(collection)) return;
      const key = deferredCollectionKey(role, selectedHotelId, collection);
      let request = deferredModuleCollections.get(key);
      if (!request) {
        request = fetch(`/api/pms/modules/${collection}?hotelId=${encodeURIComponent(selectedHotelId)}`, { headers })
          .then(async (response) => {
            if (!response.ok) throw new Error(`Could not load ${collection}`);
            const { items } = await response.json();
            if (!Array.isArray(items)) throw new Error(`Unexpected ${collection} response`);
            return items;
          });
        deferredModuleCollections.set(key, request);
      }
      const pending = request;
      void pending.then((rows) => {
        if (cancelled || appliedModuleData.current.scope !== scope || appliedModuleData.current.collections.has(collection)) return;
        if (deferredModuleCollections.get(key) !== pending) return;
        appliedModuleData.current.collections.add(collection);
        apply[collection](rows);
      }).catch(() => {
        if (deferredModuleCollections.get(key) === pending) deferredModuleCollections.delete(key);
      });
    };

    if (quickAddOpen || ['rooms', 'frontDesk', 'bookings', 'checkin', 'bookingEngine', 'otaManager'].includes(activeTab)) load('assetGroups');
    if (['dashboard', 'todayBookings', 'calendar', 'rooms', 'frontDesk'].includes(activeTab)) load('roomBlocks');
    if (activeTab === 'rooms') load('priceHistory');
    if (activeTab === 'otaManager' || activeTab === 'reports') load('otaChannels');
    if (activeTab === 'finance' || activeTab === 'expenses') {
      load('vendorBills');
      load('miscIncome');
      load('otaSettlements');
    }

    const runIdle = () => load('rbacMatrix');
    const stopIdle = typeof window.requestIdleCallback === 'function'
      ? (() => {
          const id = window.requestIdleCallback(runIdle, { timeout: 2500 });
          return () => window.cancelIdleCallback(id);
        })()
      : (() => {
          const id = window.setTimeout(runIdle, 800);
          return () => window.clearTimeout(id);
        })();

    return () => {
      cancelled = true;
      stopIdle();
    };
  }, [selectedHotelId, currentRole, activeTab, quickAddOpen]);


  // Hydrate & sync from App.tsx MongoDB Atlas props whenever hotel or DB arrays update.
  // useLayoutEffect (not useEffect): the hub state is filled BEFORE the browser paints, so the dashboard never
  // flashes 0 rooms / 0 bookings for one frame when the data is already in memory.
  useLayoutEffect(() => {
    const { mappedRooms } = hydrateBookingsRoomsInvoices({ appRooms, appBookings, appCheckins, appInvoices, appWaterBottles, appPosOrders, appLaundryOrders, billSettings, setBookings, setRooms, setAssetGroups, setInvoices });
    hydrateOpsFinanceStaff({ mappedRooms, appCheckins, appBookings, appInvoices, currentRole, appExpenses, appStaff, appAuditLogs, appWaterBottles, appPosItems, appPosOrders, appInventoryProducts, appInventorySuppliers, appInventoryPurchases, appInventoryStockMovements, appPettyCash, appCashBankAccounts, appVouchers, appOwnerPayments, appReimbursements, appDailyClosings, appLaundryOrders, appLostAndFoundItems, appCleaningLogs, billSettings, setTasks, setLaundryOrders, setLostFound, setPosMenu, setPosOrders, setInventoryItems, setSuppliers, setPurchases, setStockMovements, setExpenses, setVouchers, setAccounts, setPettyCash, setOwnerPayments, setReimbursements, setDailyClosings, setStaff, setWaterLogs, setAuditLogs });
  }, [
    selectedHotelId,
    billSettings,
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
    appInventoryProducts,
    appInventorySuppliers,
    appInventoryPurchases,
    appInventoryStockMovements,
    appPettyCash,
    appCashBankAccounts,
    appVouchers,
    appOwnerPayments,
    appReimbursements,
    appDailyClosings,
    appLaundryOrders,
    appLostAndFoundItems,
    appCleaningLogs,
    currentRole,
  ]);

  return {
    activeTab,
    setActiveTab,
    frontDeskSubTab,
    setFrontDeskSubTab,
    financeSubTab,
    setFinanceSubTab,
    propRoomSubTab,
    propSetRoomSubTab,
    propHousekeepingSubTab,
    propSetHousekeepingSubTab,
    propPosSubTab,
    propSetPosSubTab,
    propInventorySubTab,
    propSetInventorySubTab,
    propOtaSubTab,
    propSetOtaSubTab,
    propReportsSubTab,
    propSetReportsSubTab,
    propStaffSubTab,
    propSetStaffSubTab,
    propInvoiceSubTab,
    propSetInvoiceSubTab,
    selectedHotelId,
    hotelName,
    hotelAddress,
    hotelGst,
    hotelPhone,
    hotelEmail,
    hotelSettings,
    onUpdateHotelSettings,
    currentRole,
    loggedInUser,
    onAddAuditLog,
    setSelectedBookingForCheckin,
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
    appInventoryProducts,
    appInventoryCategories,
    appInventorySuppliers,
    appInventoryPurchases,
    appInventoryStockMovements,
    appPettyCash,
    appCashBankAccounts,
    appVouchers,
    appOwnerPayments,
    appHandovers,
    appReimbursements,
    appDailyClosings,
    appLaundryOrders,
    appLostAndFoundItems,
    appCleaningLogs,
    appTravelAgents,
    appAgentCommissionPayments,
    appPosAdvanceBookings,
    appPosCategories,
    appPosTables,
    appRolePermissions,
    onUpdateRooms,
    onUpdateBookings,
    onUpdateCheckins,
    onUpdateInvoices,
    onUpdateExpenses,
    onUpdateStaff,
    onUpdateWaterBottles,
    onUpdatePosItems,
    onUpdatePosOrders,
    onUpdateInventoryProducts,
    onUpdateInventoryCategories,
    onUpdateInventorySuppliers,
    onUpdateInventoryPurchases,
    onUpdateInventoryMovements,
    onUpdatePettyCash,
    onUpdateCashBankAccounts,
    onUpdateVouchers,
    onUpdateOwnerPayments,
    onUpdateReimbursements,
    onUpdateDailyClosings,
    onUpdateLaundryOrders,
    onUpdateLostAndFoundItems,
    onUpdateCleaningLogs,
    onUpdateTravelAgents,
    onUpdateAgentCommissionPayments,
    onUpdatePosAdvanceBookings,
    onUpdatePosCategories,
    onUpdatePosTables,
    onCascadeDeleteGuest,
    hubTaxSettings,
    billSettings,
    localInvoiceSubTab,
    setLocalInvoiceSubTab,
    localRoomSubTab,
    setLocalRoomSubTab,
    localHousekeepingSubTab,
    setLocalHousekeepingSubTab,
    localPosSubTab,
    setLocalPosSubTab,
    localInventorySubTab,
    setLocalInventorySubTab,
    localOtaSubTab,
    setLocalOtaSubTab,
    localReportsSubTab,
    setLocalReportsSubTab,
    localStaffSubTab,
    setLocalStaffSubTab,
    inventoryViewMode,
    setInventoryViewMode,
    invoiceSubTab,
    setInvoiceSubTab,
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
    persistModuleCollectionToApi,
    bookings,
    setBookings,
    rooms,
    setRooms,
    assetGroups,
    setAssetGroups,
    roomBlocks,
    setRoomBlocks,
    priceHistory,
    setPriceHistory,
    invoices,
    setInvoices,
    tasks,
    setTasks,
    laundryOrders,
    setLaundryOrders,
    lostFound,
    setLostFound,
    posMenu,
    setPosMenu,
    posOrders,
    setPosOrders,
    inventoryItems,
    setInventoryItems,
    suppliers,
    setSuppliers,
    purchases,
    setPurchases,
    stockMovements,
    setStockMovements,
    latestInvItemsRef,
    latestAppInvProductsRef,
    latestAppInvMovementsRef,
    stockMovSeqRef,
    recordWarehouseStockMovement,
    otaChannels,
    setOtaChannels,
    expenses,
    setExpenses,
    vouchers,
    setVouchers,
    accounts,
    setAccounts,
    pettyCash,
    setPettyCash,
    ownerPayments,
    setOwnerPayments,
    reimbursements,
    setReimbursements,
    dailyClosings,
    setDailyClosings,
    vendorBills,
    setVendorBills,
    miscIncome,
    setMiscIncome,
    otaSettlements,
    setOtaSettlements,
    staff,
    setStaff,
    waterLogs,
    setWaterLogs,
    auditLogs,
    setAuditLogs,
    quickAddOpen,
    setQuickAddOpen,
    originalOtaChannels,
    appliedModuleData,
  };
}
