/**
 * Registry of the per-entity collections that replace the single FULL_PMS_BACKUP document.
 *
 * Every array in the v1 state (`data.<key>`) gets its own collection, one MongoDB document per record. Everything
 * else in the state (objects, numbers, keys this registry does not know yet) is kept whole in `pms_state_kv`, so the
 * conversion never drops data. `pms_state_meta` holds the state revision and the storage marker.
 *
 * Why the `pms_` prefix and not the plain names (`rooms`, `bookings`): v1 keeps lossy "mirror" copies in the plain
 * names and, on a full sync, deletes every document there that it does not know. If v1 were ever started against a
 * migrated database it would wipe records stored in those collections. The prefixed collections are never touched by
 * v1. The mirrors keep being written as before (some screens read them) until Batch 6 moves those reads.
 *
 * Collections that are already the source of truth outside the state document (invoice_registry, payment_ledger,
 * audit_logs, custom_guests, media_blobs, ...) are listed in AUTHORITATIVE_COLLECTIONS; migrations never write them.
 */

export interface IndexDef {
  name: string;
  key: Record<string, 1 | -1>;
  unique?: boolean;
  partialFilterExpression?: Record<string, unknown>;
}

export type MigrationDomain =
  | '002-hotels-users'
  | '003-rooms'
  | '004-bookings-stays'
  | '005-guest-services'
  | '006-pos'
  | '007-billing'
  | '008-finance'
  | '009-operations';

export interface StateCollectionDef {
  /** Key in the v1 state document (`data.<key>`). */
  key: string;
  /** Collection holding one document per record. */
  collection: string;
  /** The v1 mirror collection with the same records (lossy copy, still written). */
  mirror: string;
  /** Name in the restructuring spec's proposed schema, when it differs. */
  specName?: string;
  /** "hotel": records carry `hotelId`. "platform": records shared by all hotels (packages, website pages). */
  scope: 'hotel' | 'platform';
  domain: MigrationDomain;
  /** Extra indexes for lookups the server runs today (list-screen indexes come with the v2 list endpoints). */
  indexes?: IndexDef[];
}

/** Storage fields added to every record document. Records that already use one of these names are stored nested. */
export const STORAGE_FIELDS = {
  /** Hotel the record belongs to ('' for platform records and records without hotelId). */
  hotel: '__h',
  /** Position in the v1 array (keeps the order the app relies on, e.g. newest booking first). */
  order: '__o',
  /** Original record when it has a field that clashes with a storage field. */
  raw: '__raw',
} as const;

export const STATE_META_COLLECTION = 'pms_state_meta';
export const STATE_KV_COLLECTION = 'pms_state_kv';
export const MIGRATION_HISTORY_COLLECTION = 'migration_history';
/** Document ids inside pms_state_meta. */
export const STATE_META_ID = 'state';
export const STORAGE_MARKER_ID = 'storage';

/** State keys that are bookkeeping of the document format and are not data. */
export const DOCUMENT_ONLY_KEYS = new Set(['_stateRevision', '_pendingPatchRev']);

const d = (
  key: string,
  mirror: string,
  domain: MigrationDomain,
  extra: Partial<Pick<StateCollectionDef, 'specName' | 'scope' | 'indexes'>> = {}
): StateCollectionDef => ({
  key,
  collection: `pms_${mirror}`,
  mirror,
  domain,
  scope: extra.scope ?? 'hotel',
  ...(extra.specName ? { specName: extra.specName } : {}),
  ...(extra.indexes ? { indexes: extra.indexes } : {}),
});

const byHotel = (field: string, dir: 1 | -1 = 1): IndexDef => ({
  name: `hotel_${field}`,
  key: { hotelId: 1, [field]: dir },
});

/** Every v1 state array (the 55 keys of v1's DATA_KEY_TO_COLLECTION), grouped by migration. */
export const STATE_COLLECTIONS: StateCollectionDef[] = [
  // 002 — hotels, platform content, staff and access
  d('hotels', 'hotels', '002-hotels-users', { scope: 'platform', indexes: [{ name: 'id', key: { id: 1 } }] }),
  d('packages', 'packages', '002-hotels-users', { scope: 'platform', specName: 'subscriptions (plans)' }),
  d('customPages', 'custom_pages', '002-hotels-users', { scope: 'platform' }),
  d('staff', 'staff', '002-hotels-users', { specName: 'employees / users', indexes: [byHotel('username')] }),
  d('rolePermissions', 'role_permissions', '002-hotels-users', { specName: 'roles / permissions' }),
  d('leaveRequests', 'staff_leaves', '002-hotels-users'),
  d('policies', 'policies', '002-hotels-users', { specName: 'hotel_settings (policies)' }),
  // 003 — rooms and housekeeping
  d('rooms', 'rooms', '003-rooms', { indexes: [byHotel('roomNumber')] }),
  d('roomBlocks', 'room_blocks', '003-rooms'),
  d('priceHistory', 'price_history', '003-rooms'),
  d('roomVerifications', 'room_verifications', '003-rooms'),
  d('cleaningLogs', 'cleaning_logs', '003-rooms', { specName: 'housekeeping_tasks' }),
  // 004 — reservations and stays
  d('bookings', 'bookings', '004-bookings-stays', { indexes: [byHotel('checkInDate', -1), byHotel('status')] }),
  d('checkins', 'checkins', '004-bookings-stays', { specName: 'stays / grc_records', indexes: [byHotel('bookingId')] }),
  d('handovers', 'handovers', '004-bookings-stays'),
  d('travelAgents', 'travel_agents', '004-bookings-stays'),
  d('agentCommissionPayments', 'agent_commission_payments', '004-bookings-stays'),
  // 005 — guest services
  d('lostAndFoundItems', 'lost_and_found', '005-guest-services'),
  d('laundryItems', 'laundry_items', '005-guest-services'),
  d('laundryOrders', 'laundry_orders', '005-guest-services'),
  d('waterBottles', 'water_bottles', '005-guest-services'),
  d('notifications', 'notifications', '005-guest-services'),
  // 006 — restaurant / POS
  d('posItems', 'pos_items', '006-pos', { specName: 'pos_menu_items' }),
  d('posCategories', 'pos_categories', '006-pos'),
  d('posTables', 'pos_tables', '006-pos'),
  d('posCoupons', 'pos_coupons', '006-pos'),
  d('posOrders', 'pos_orders', '006-pos', { specName: 'pos_orders / kot_records', indexes: [byHotel('status')] }),
  d('posAdvanceBookings', 'pos_advance_bookings', '006-pos'),
  // 007 — billing
  d('invoices', 'invoices', '007-billing', {
    specName: 'invoices / credit_notes',
    indexes: [byHotel('bookingId'), byHotel('invoiceNumber')],
  }),
  // 008 — finance
  d('expenses', 'expenses', '008-finance', { indexes: [byHotel('date', -1)] }),
  d('vouchers', 'finance_vouchers', '008-finance'),
  d('vendors', 'vendors', '008-finance'),
  d('vendorBills', 'vendor_bills', '008-finance', { specName: 'vendor_payments' }),
  d('ownerPayments', 'owner_payments', '008-finance', { specName: 'owner_drawings' }),
  d('reimbursements', 'reimbursements', '008-finance'),
  d('dailyClosings', 'daily_closings', '008-finance'),
  d('pettyCash', 'petty_cash', '008-finance'),
  d('cashBankAccounts', 'cash_bank_accounts', '008-finance'),
  d('recurringExpenses', 'recurring_expenses', '008-finance'),
  d('expenseCategories', 'expense_categories', '008-finance'),
  d('miscIncome', 'misc_income', '008-finance'),
  // 009 — inventory, assets, OTA, logs
  d('inventoryProducts', 'inventory_products', '009-operations', { specName: 'inventory_items' }),
  d('inventoryCategories', 'inventory_categories', '009-operations'),
  d('inventorySuppliers', 'inventory_suppliers', '009-operations'),
  d('inventoryPurchases', 'inventory_purchases', '009-operations'),
  d('inventoryStockMovements', 'inventory_stock_movements', '009-operations', { specName: 'stock_movements' }),
  d('assetGroups', 'asset_groups', '009-operations'),
  d('otaChannels', 'ota_channels', '009-operations'),
  d('otaRoomMappings', 'ota_room_mappings', '009-operations'),
  d('otaRateRules', 'ota_rate_rules', '009-operations'),
  d('otaInventoryAllocations', 'ota_inventory_allocations', '009-operations'),
  d('otaSettlements', 'ota_settlements', '009-operations'),
  d('otaSyncLogs', 'ota_sync_logs', '009-operations'),
  d('overrideLogs', 'override_logs', '009-operations'),
  // auditLogs in the state is only a queue: entries move to the audit_logs collection on the next write
  d('auditLogs', 'audit_logs', '009-operations'),
];

const BY_KEY = new Map(STATE_COLLECTIONS.map((c) => [c.key, c]));

export function collectionDefForKey(key: string): StateCollectionDef | undefined {
  return BY_KEY.get(key);
}

/** Indexes every record collection gets: v1 array order, per hotel and overall, and record lookup by id. */
export const RECORD_COLLECTION_INDEXES: IndexDef[] = [
  { name: 'hotel_order', key: { [STORAGE_FIELDS.hotel]: 1, [STORAGE_FIELDS.order]: 1 } },
  { name: 'order', key: { [STORAGE_FIELDS.order]: 1 } },
  { name: 'hotel_id', key: { [STORAGE_FIELDS.hotel]: 1, id: 1 } },
];

/** Collections that are already authoritative outside the state document. Migrations never write them. */
export const AUTHORITATIVE_COLLECTIONS: Array<{ name: string; holds: string; specName?: string }> = [
  { name: 'invoice_registry', holds: 'Official invoice numbers per invoice (immutable once issued)' },
  { name: 'invoice_counters', holds: 'Atomic invoice number counters per hotel / series / financial year' },
  { name: 'grc_registry', holds: 'GRC numbers per stay', specName: 'grc_records' },
  { name: 'grc_counters', holds: 'Atomic GRC counters per hotel' },
  { name: 'payment_ledger', holds: 'Append-only payments and refunds' },
  { name: 'audit_logs', holds: 'Append-only audit trail' },
  { name: 'custom_guests', holds: 'Guest profiles (moved out of hotels[].customGuests)', specName: 'guests' },
  { name: 'media_blobs', holds: 'ID photos and other images, served by hash', specName: 'media_blobs / guest_documents' },
  { name: 'notifications', holds: 'Notification feed (mirror of state + read flags)' },
  { name: 'daily_closings', holds: 'Day-close records (also in state; finance merges both)' },
  { name: 'idempotency_keys', holds: 'Idempotency-Key results (TTL 30 days)' },
  { name: 'pms_sessions', holds: 'Login sessions' },
  { name: 'pms_state_snapshots', holds: 'Full copies of the state taken before every migration' },
];
