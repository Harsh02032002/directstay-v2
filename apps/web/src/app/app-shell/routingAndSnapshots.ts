import { UserRole } from '@directstay/shared/types/pms';
import { type HotelOwnerSubTab } from '../../features/owner/HotelOwnerView';

export type SuperAdminSubTabType = 'dashboard' | 'hotels' | 'packages' | 'users' | 'leads' | 'website' | 'blogs' | 'pages' | 'banners' | 'support' | 'push' | 'hotelWebsites' | 'coupons';

export const VALID_SUPERADMIN_SUBTABS = new Set<SuperAdminSubTabType>(['dashboard', 'hotels', 'packages', 'users', 'leads', 'website', 'blogs', 'pages', 'banners', 'support', 'push', 'hotelWebsites', 'coupons']);
export const VALID_OWNER_SUBTABS = new Set<HotelOwnerSubTab>(['dashboard', 'property', 'bookings', 'financials', 'occupancy', 'staff', 'subscription', 'auditLogs']);
export const VALID_ADMIN_TABS = new Set<string>([
  'dashboard', 'frontDesk', 'todayBookings', 'rooms', 'housekeeping',
  'calendar', 'bookings', 'checkin', 'invoice', 'pos', 'inventory',
  'otaManager', 'bookingEngine', 'websiteBuilder', 'finance', 'expenses', 'handover', 'staff', 'userList', 'policies',
  'reports', 'dailyReport', 'auditLogs', 'notifications', 'profile'
]);

export const SUPERADMIN_ROUTE_ALIASES: Record<string, SuperAdminSubTabType | 'profile' | 'notifications'> = {
  dashboard: 'dashboard',
  hotels: 'hotels',
  packages: 'packages',
  subscriptions: 'packages',
  users: 'users',
  leads: 'leads',
  crm: 'leads',
  website: 'website',
  'website-cms': 'website',
  blogs: 'blogs',
  blog: 'blogs',
  pages: 'pages',
  banners: 'banners',
  hotelWebsites: 'hotelWebsites',
  // The path is lower-cased before the lookup, so the tab's own URL (/superadmin/hotelWebsites) needs this on refresh.
  hotelwebsites: 'hotelWebsites',
  'hotel-websites': 'hotelWebsites',
  support: 'support',
  push: 'push',
  coupons: 'coupons',
  notifications: 'notifications',
  profile: 'profile'
};

export const OWNER_ROUTE_ALIASES: Record<string, HotelOwnerSubTab | 'profile' | 'notifications'> = {
  dashboard: 'dashboard',
  property: 'property',
  bookings: 'bookings',
  financials: 'financials',
  finances: 'financials',
  occupancy: 'occupancy',
  reports: 'occupancy',
  staff: 'staff',
  subscription: 'subscription',
  auditLogs: 'auditLogs',
  notifications: 'notifications',
  profile: 'profile'
};

export const ADMIN_ROUTE_ALIASES: Record<string, { tab: string; subTab?: string }> = {
  dashboard: { tab: 'dashboard' },
  reservations: { tab: 'frontDesk', subTab: 'reservations' },
  bookings: { tab: 'frontDesk', subTab: 'reservations' },
  prearrival: { tab: 'frontDesk', subTab: 'prearrival' },
  'pre-arrival': { tab: 'frontDesk', subTab: 'prearrival' },
  'check-in': { tab: 'frontDesk', subTab: 'checkin' },
  checkin: { tab: 'frontDesk', subTab: 'checkin' },
  walkin: { tab: 'frontDesk', subTab: 'walkin' },
  inhouse: { tab: 'frontDesk', subTab: 'inhouse' },
  'check-out': { tab: 'frontDesk', subTab: 'checkout' },
  checkout: { tab: 'frontDesk', subTab: 'checkout' },
  rooms: { tab: 'rooms' },
  'building-floor': { tab: 'rooms', subTab: 'buildingFloor' },
  buildingFloor: { tab: 'rooms', subTab: 'buildingFloor' },
  staff: { tab: 'staff' },
  hrm: { tab: 'staff' },
  attendance: { tab: 'staff', subTab: 'attendance' },
  payroll: { tab: 'staff', subTab: 'payroll' },
  roster: { tab: 'staff', subTab: 'roster' },
  leaves: { tab: 'staff', subTab: 'leaves' },
  users: { tab: 'staff', subTab: 'allUsers' },
  'all-users': { tab: 'staff', subTab: 'allUsers' },
  'user-roles': { tab: 'staff', subTab: 'roles' },
  roles: { tab: 'staff', subTab: 'roles' },
  userlist: { tab: 'userList' },
  'user-list': { tab: 'userList' },
  userList: { tab: 'userList' },
  guests: { tab: 'userList' },
  documents: { tab: 'userList', subTab: 'documents' },
  'guest-documents': { tab: 'userList', subTab: 'documents' },
  guestDocuments: { tab: 'userList', subTab: 'documents' },
  billing: { tab: 'invoice' },
  invoice: { tab: 'invoice' },
  invoices: { tab: 'invoice' },
  services: { tab: 'frontDesk', subTab: 'services' },
  agents: { tab: 'frontDesk', subTab: 'agents' },
  'travel-agents': { tab: 'frontDesk', subTab: 'agents' },
  deleted: { tab: 'frontDesk', subTab: 'deleted' },
  'deleted-folder': { tab: 'frontDesk', subTab: 'deleted' },
  trash: { tab: 'frontDesk', subTab: 'deleted' },
  reports: { tab: 'reports' },
  notifications: { tab: 'notifications' },
  profile: { tab: 'profile' },
  properties: { tab: 'profile', subTab: 'properties' },
  'profile-setup': { tab: 'profile', subTab: 'master' },
  renewal: { tab: 'profile', subTab: 'renewal' },
  'saas-renewal': { tab: 'profile', subTab: 'renewal' },
  'tax-setup': { tab: 'profile', subTab: 'tax' },
  tax: { tab: 'profile', subTab: 'tax' },
  'payment-mode': { tab: 'profile', subTab: 'payment_mode' },
  payment: { tab: 'profile', subTab: 'payment_mode' },
  whatsapp: { tab: 'profile', subTab: 'whatsapp' },
  'shift-setup': { tab: 'profile', subTab: 'shift' },
  shift: { tab: 'profile', subTab: 'shift' },
  'laundry-settings': { tab: 'profile', subTab: 'laundry' },
  'banquet-halls': { tab: 'profile', subTab: 'banquet' },
  banquet: { tab: 'profile', subTab: 'banquet' },
  'bill-header': { tab: 'profile', subTab: 'invoice_header' },
  'attendance-salary-rules': { tab: 'profile', subTab: 'hrm_rules' },
  coupons: { tab: 'profile', subTab: 'coupons' },
  coupon: { tab: 'profile', subTab: 'coupons' },
  'master-setup': { tab: 'profile', subTab: 'master' },
  master: { tab: 'profile', subTab: 'master' },
  frontDesk: { tab: 'frontDesk' },
  frontdesk: { tab: 'frontDesk' },
  todayBookings: { tab: 'todayBookings' },
  todaybookings: { tab: 'todayBookings' },
  housekeeping: { tab: 'housekeeping' },
  calendar: { tab: 'calendar' },
  'stay-overview': { tab: 'calendar' },
  stayoverview: { tab: 'calendar' },
  stayOverview: { tab: 'calendar' },
  pos: { tab: 'pos' },
  inventory: { tab: 'inventory' },
  finance: { tab: 'finance' },
  expenses: { tab: 'expenses' },
  handover: { tab: 'handover' },
  policies: { tab: 'policies' },
  otaManager: { tab: 'otaManager' },
  otamanager: { tab: 'otaManager' },
  'channel-manager': { tab: 'otaManager' },
  bookingEngine: { tab: 'bookingEngine' },
  bookingengine: { tab: 'bookingEngine' },
  'booking-engine': { tab: 'bookingEngine' },
  website: { tab: 'websiteBuilder' },
  websiteBuilder: { tab: 'websiteBuilder' },
  'website-builder': { tab: 'websiteBuilder' },
  dailyReport: { tab: 'dailyReport' },
  dailyreport: { tab: 'dailyReport' },
  auditLogs: { tab: 'auditLogs' },
  auditlogs: { tab: 'auditLogs' }
};

/** Admin tabs rendered inside IntegratedAdminPmsHub (see AppTabContentPrimary). */
export const INTEGRATED_PMS_TABS = new Set<string>([
  'dashboard',
  'todayBookings',
  'calendar',
  'invoice',
  'rooms',
  'housekeeping',
  'pos',
  'inventory',
  'otaManager',
  'bookingEngine',
  'websiteBuilder',
  'finance',
  'expenses',
  'reports',
  'auditLogs',
]);

export function getRoleBasePath(role: UserRole): string {
  if (role === 'SuperAdmin') return '/superadmin';
  if (role === 'Owner') return '/hotelowner';
  return '/admin';
}

export const FAST_SNAPSHOT_KEY = 'pms_fast_snapshot_v2';

export function stripHeavyInlineBlobs(val: any, depth = 0): any {
  if (depth > 12 || val == null) return val;
  if (typeof val === 'string') {
    return val.length > 2048 && val.startsWith('data:') ? '' : val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => stripHeavyInlineBlobs(item, depth + 1));
  }
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = stripHeavyInlineBlobs(v, depth + 1);
    }
    return out;
  }
  return val;
}

/**
 * A SuperAdmin tab opened with "View" (/admin/...?hotelId=X) loads only hotel X's state, so it must not share the
 * snapshot of the SuperAdmin portal (all hotels): otherwise the next portal reload starts from one hotel's data.
 */
function superAdminViewHotelId(): string {
  if (typeof window === 'undefined') return '';
  if (window.location.pathname.toLowerCase().includes('superadmin')) return '';
  const fromQuery = new URLSearchParams(window.location.search || '').get('hotelId')?.trim() || '';
  const id = fromQuery || sessionStorage.getItem('pms_hotel_id') || '';
  return id && id.toUpperCase() !== 'SUPERADMIN' ? id : '';
}

export function getScopedSnapshotKey(): string {
  const savedRole = sessionStorage.getItem('pms_role') || localStorage.getItem('pms_role') || '';
  if (savedRole === 'SuperAdmin') {
    const viewHotelId = superAdminViewHotelId();
    return `${FAST_SNAPSHOT_KEY}:SuperAdmin:${viewHotelId ? `VIEW:${viewHotelId}` : 'SUPERADMIN'}`;
  }
  const savedHotel = sessionStorage.getItem('pms_hotel_id') || localStorage.getItem('pms_hotel_id') || '';
  return savedRole ? `${FAST_SNAPSHOT_KEY}:${savedRole}:${savedHotel}` : '';
}

export function readFastSessionSnapshot(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    const tok =
      sessionStorage.getItem('pms_session_token') ||
      sessionStorage.getItem('pms_auth_token') ||
      localStorage.getItem('pms_session_token') ||
      localStorage.getItem('pms_auth_token') ||
      '';
    if (!tok) return null;
    const scopedKey = getScopedSnapshotKey();
    if (!scopedKey) return null;
    const raw = sessionStorage.getItem(scopedKey) || localStorage.getItem(scopedKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data) {
      return parsed.data;
    }
  } catch {}
  return null;
}

/** What the first paint needs when the full snapshot does not fit in browser storage (e.g. SuperAdmin, all hotels). */
const MINIMAL_SNAPSHOT_KEYS = ['hotels', 'packages', 'customPages', 'systemWebsite'] as const;

function storeSnapshot(store: Storage, key: string, serialized: string, minimal: () => string): void {
  try {
    store.setItem(key, serialized);
    return;
  } catch {
    // Usually the storage quota: fall through to the minimal snapshot
  }
  try {
    // Drop the older full snapshot first so it does not keep the quota (and stale data) for this key
    store.removeItem(key);
    store.setItem(key, minimal());
  } catch {}
}

export function writeFastSessionSnapshot(data: Record<string, any>): void {
  if (typeof window === 'undefined' || !data) return;
  try {
    const scopedKey = getScopedSnapshotKey();
    if (!scopedKey) return;
    const slim = stripHeavyInlineBlobs(data);
    const serialized = JSON.stringify({ ts: Date.now(), data: slim });
    let minimalCache = '';
    const minimal = () => {
      if (!minimalCache) {
        // No _stateRevision: this partial snapshot must never count as a loaded state revision
        const part: Record<string, any> = {};
        for (const k of MINIMAL_SNAPSHOT_KEYS) {
          if (slim[k] !== undefined) part[k] = slim[k];
        }
        minimalCache = JSON.stringify({ ts: Date.now(), data: part, minimal: true });
      }
      return minimalCache;
    };
    storeSnapshot(sessionStorage, scopedKey, serialized, minimal);
    // View tabs keep their one-hotel snapshot in this tab only, so they never use up the shared localStorage quota
    if (!scopedKey.includes(':VIEW:')) storeSnapshot(localStorage, scopedKey, serialized, minimal);
  } catch {}
}

export function clearFastSessionSnapshots(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const store of [sessionStorage, localStorage]) {
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (k && k.startsWith('pms_fast_snapshot')) {
          store.removeItem(k);
        }
      }
    }
  } catch {}
}

/** /delete-account and /account-deletion (with or without a trailing slash). */
export function isAccountDeletionPath(pathname: string): boolean {
  const seg = String(pathname || '').replace(/\/+$/, '').toLowerCase();
  return seg === '/delete-account' || seg === '/account-deletion';
}
