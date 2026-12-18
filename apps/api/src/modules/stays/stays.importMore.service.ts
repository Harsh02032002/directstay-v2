/**
 * Bulk import from Excel for POS menu, POS orders, rooms, expenses, inventory items and vendors.
 * Same flow as reservations: every row is checked on the server; with dryRun nothing is saved; only rows
 * without errors are saved, and one activity-log entry records the import.
 *
 * POS orders are saved one by one through the normal POS order service, so totals, GST, payments and
 * room-bill posting work exactly as orders taken on the POS screen.
 */
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { computeAuthoritativePosBill } from '../billing/billing.pos.service';
import { resolveHotelRecord } from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import { AnyRec, OpHttpResult, ServerCallerCtx, StayOperationDeps } from './stays.repository';
import { MAX_IMPORT_ROWS, normalizeImportDate } from './stays.import.service';
import { executeAuthoritativePosOrder } from './stays.pos.service';

export type ImportKind = 'menu' | 'posOrders' | 'rooms' | 'expenses' | 'inventory' | 'vendors';
export const IMPORT_KINDS: ImportKind[] = ['menu', 'posOrders', 'rooms', 'expenses', 'inventory', 'vendors'];

interface RowResult {
  row: number;
  ok: boolean;
  errors: string[];
  label: string;
  extra?: string;
  id?: string;
}

const str = (v: unknown) => String(v ?? '').trim();
const num = (v: unknown): number | undefined => {
  const s = str(v).replace(/[₹,\s%]/g, '');
  if (!s) return undefined;
  const x = Number(s);
  return Number.isFinite(x) ? x : NaN;
};
const yes = (v: unknown, dflt: boolean) => {
  const s = str(v).toLowerCase();
  if (!s) return dflt;
  return ['yes', 'y', 'true', '1', 'veg', 'available', 'paid'].includes(s);
};
const lc = (v: unknown) => str(v).toLowerCase();
const inHotel = (hid: string) => (x: AnyRec) => x && String(x.hotelId || 'hotel-1') === hid;
const rowNoOf = (raw: AnyRec, idx: number) => Number(raw?.__row) || idx + 2;
const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const ORDER_TYPES: Record<string, string> = {
  'dine in': 'Dine In', dinein: 'Dine In', 'dine-in': 'Dine In', table: 'Dine In',
  'room service': 'Room Service', room: 'Room Service', roomservice: 'Room Service',
  takeaway: 'Takeaway', 'take away': 'Takeaway', parcel: 'Takeaway',
  delivery: 'Delivery', 'home delivery': 'Delivery', online: 'Delivery',
};
const PAY_MODES: Record<string, string> = {
  cash: 'Cash', upi: 'UPI', gpay: 'UPI', phonepe: 'UPI', paytm: 'UPI', card: 'Card', credit: 'Credit',
  'room charge': 'Room Charge', room: 'Room Charge', 'room bill': 'Room Charge', 'bank transfer': 'Bank Transfer', bank: 'Bank Transfer',
};

function activeStayForRoom(stateData: AnyRec, hid: string, room: string): AnyRec | null {
  const checkins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
  return (
    checkins.find(
      (c) =>
        inHotel(hid)(c) &&
        !c.checkedOutDateTime &&
        !c.isCheckedOut &&
        !/checked\s*out/i.test(String(c.status || '')) &&
        (str(c.roomNumber).split(',').map((s) => s.trim()).includes(room) ||
          (Array.isArray(c.bookedRooms) && c.bookedRooms.some((br: AnyRec) => str(br?.roomNumber) === room)))
    ) || null
  );
}

/** Validates simple one-row-one-record sheets and builds the records to save. */
function buildSimpleRecords(kind: Exclude<ImportKind, 'posOrders'>, stateData: AnyRec, hid: string, rows: AnyRec[], actor: string, nowIso: string) {
  const results: RowResult[] = [];
  const records: AnyRec[] = [];
  const today = getTodayIst();
  const stamp = Date.now().toString(36);
  const seen = new Set<string>();
  const existing = (key: string) => (Array.isArray(stateData[key]) ? stateData[key] : []).filter(inHotel(hid));

  if (kind === 'menu') {
    const names = new Set(existing('posItems').map((x: AnyRec) => lc(x.name)));
    const codes = new Set(existing('posItems').map((x: AnyRec) => lc(x.code)).filter(Boolean));
    rows.forEach((raw, idx) => {
      const row = rowNoOf(raw, idx);
      const errors: string[] = [];
      const name = str(raw.name).slice(0, 120);
      const category = str(raw.category).slice(0, 80);
      const price = num(raw.price);
      const tax = num(raw.taxRate);
      const code = str(raw.code).slice(0, 40);
      if (!name) errors.push('Item name is missing');
      if (!category) errors.push('Category is missing');
      if (price === undefined || Number.isNaN(price) || price < 0) errors.push('Price must be a number (0 or more)');
      if (tax !== undefined && (Number.isNaN(tax) || tax < 0 || tax > 28)) errors.push('GST % must be between 0 and 28');
      if (name && names.has(lc(name))) errors.push('An item with this name already exists in the menu');
      if (name && seen.has(lc(name))) errors.push('Same item name appears twice in this sheet');
      if (code && codes.has(lc(code))) errors.push(`Item code ${code} is already used`);
      if (name) seen.add(lc(name));
      const ok = errors.length === 0;
      const id = `pos-item-imp-${stamp}-${idx + 1}`;
      if (ok) {
        records.push({
          id,
          hotelId: hid,
          code: code || `IMP-${idx + 1}`,
          name,
          category,
          subCategory: str(raw.subCategory) || undefined,
          price: r2(price as number),
          taxRate: tax === undefined ? 5 : r2(tax),
          isVeg: yes(raw.isVeg, true),
          available: yes(raw.available, true),
          isActive: true,
          kitchenStation: str(raw.kitchenStation) || 'Main Kitchen',
          description: str(raw.description) || undefined,
          mealWindows: ['All Day'],
          stockTracking: false,
          importedAt: nowIso,
          importedBy: actor,
        });
      }
      results.push({ row, ok, errors, id: ok ? id : undefined, label: `${name || '—'} · ${category || '—'}`, extra: ok ? inr(price as number) : undefined });
    });
    return { results, records, key: 'posItems' };
  }

  if (kind === 'rooms') {
    const numbers = new Set(existing('rooms').map((x: AnyRec) => str(x.number ?? x.roomNumber)));
    rows.forEach((raw, idx) => {
      const row = rowNoOf(raw, idx);
      const errors: string[] = [];
      const number = str(raw.number).slice(0, 20);
      const category = str(raw.category).slice(0, 60);
      const rate = num(raw.rate);
      const base = num(raw.baseOccupancy);
      const max = num(raw.maxOccupancy);
      const extra = num(raw.extraPersonCharge);
      if (!number) errors.push('Room number is missing');
      if (!category) errors.push('Room category is missing');
      if (rate === undefined || Number.isNaN(rate) || rate <= 0) errors.push('Room rate must be more than 0');
      for (const [v, label] of [[base, 'Base occupancy'], [max, 'Max occupancy']] as const) {
        if (v !== undefined && (Number.isNaN(v) || v < 1 || v > 20)) errors.push(`${label} must be between 1 and 20`);
      }
      if (extra !== undefined && (Number.isNaN(extra) || extra < 0)) errors.push('Extra person charge must be 0 or more');
      if (number && numbers.has(number)) errors.push(`Room ${number} already exists`);
      if (number && seen.has(number)) errors.push('Same room number appears twice in this sheet');
      if (number) seen.add(number);
      const ok = errors.length === 0;
      const id = `${hid}-${number}`;
      if (ok) {
        records.push({
          id,
          hotelId: hid,
          number,
          category,
          rate: r2(rate as number),
          status: 'Available',
          cleaningStatus: 'Clean',
          floor: str(raw.floor) || undefined,
          bedType: str(raw.bedType) || undefined,
          baseOccupancy: base ?? 2,
          maxOccupancy: max ?? Math.max(base ?? 2, 3),
          extraPersonCharge: extra ?? 0,
          allowExtraBed: yes(raw.allowExtraBed, true),
          amenities: [],
          images: [],
          importedAt: nowIso,
          importedBy: actor,
        });
      }
      results.push({ row, ok, errors, id: ok ? id : undefined, label: `Room ${number || '—'} · ${category || '—'}`, extra: ok ? `${inr(rate as number)}/night` : undefined });
    });
    return { results, records, key: 'rooms' };
  }

  if (kind === 'expenses') {
    const count = existing('expenses').length;
    rows.forEach((raw, idx) => {
      const row = rowNoOf(raw, idx);
      const errors: string[] = [];
      const date = normalizeImportDate(raw.date);
      const category = str(raw.category).slice(0, 80);
      const description = str(raw.description).slice(0, 300) || category;
      const amount = num(raw.amount);
      const gst = num(raw.gstAmount);
      const paid = yes(raw.paid, true);
      if (!date) errors.push('Date is missing or not valid (use DD-MM-YYYY)');
      else if (date > today) errors.push('Date is in the future');
      if (!category) errors.push('Category is missing');
      if (amount === undefined || Number.isNaN(amount) || amount <= 0) errors.push('Amount must be more than 0');
      if (gst !== undefined && (Number.isNaN(gst) || gst < 0 || (amount !== undefined && gst > amount))) errors.push('GST amount is not valid');
      const ok = errors.length === 0;
      const id = `EXP-IMP-${stamp}-${idx + 1}`;
      if (ok) {
        const total = r2(amount as number);
        records.push({
          id,
          hotelId: hid,
          expenseNo: `EXP-${1000 + count + records.length + 1}`,
          department: str(raw.department) || 'General Operations',
          category,
          vendorName: str(raw.vendorName) || undefined,
          invoiceReference: str(raw.invoiceReference) || undefined,
          date,
          dueDate: date,
          description,
          baseAmount: r2(total - (gst || 0)),
          taxAmount: r2(gst || 0),
          gstAmount: r2(gst || 0),
          amount: total,
          amountPaid: paid ? total : 0,
          outstandingAmount: paid ? 0 : total,
          paymentMethod: PAY_MODES[lc(raw.paymentMethod)] || str(raw.paymentMethod) || 'Cash',
          paymentStatus: paid ? 'Paid' : 'Unpaid',
          paidDate: paid ? date : undefined,
          approvalStatus: 'Approved',
          status: 'Approved',
          approvedBy: actor,
          approvedDate: today,
          createdBy: actor,
          notes: 'Imported from Excel',
          importedAt: nowIso,
          importedBy: actor,
        });
      }
      results.push({ row, ok, errors, id: ok ? id : undefined, label: `${date || '?'} · ${category || '—'} · ${description || ''}`.slice(0, 120), extra: ok ? `${inr(amount as number)} · ${paid ? 'Paid' : 'Unpaid'}` : undefined });
    });
    return { results, records, key: 'expenses' };
  }

  if (kind === 'inventory') {
    const names = new Set(existing('inventoryProducts').map((x: AnyRec) => lc(x.name)));
    rows.forEach((raw, idx) => {
      const row = rowNoOf(raw, idx);
      const errors: string[] = [];
      const name = str(raw.name).slice(0, 120);
      const unit = str(raw.unit).slice(0, 20) || 'Pcs';
      const price = num(raw.purchasePrice);
      const stock = num(raw.currentStock);
      const min = num(raw.minimumStock);
      if (!name) errors.push('Item name is missing');
      for (const [v, label] of [[price, 'Purchase price'], [stock, 'Current stock'], [min, 'Minimum stock']] as const) {
        if (v !== undefined && (Number.isNaN(v) || v < 0)) errors.push(`${label} must be 0 or more`);
      }
      if (name && names.has(lc(name))) errors.push('An item with this name already exists in inventory');
      if (name && seen.has(lc(name))) errors.push('Same item name appears twice in this sheet');
      if (name) seen.add(lc(name));
      const ok = errors.length === 0;
      const id = `inv-imp-${stamp}-${idx + 1}`;
      const cur = stock ?? 0;
      const minS = min ?? 0;
      if (ok) {
        records.push({
          id,
          hotelId: hid,
          code: str(raw.code) || `SKU-IMP-${idx + 1}`,
          name,
          category: str(raw.category) || 'General',
          unit,
          purchasePrice: r2(price ?? 0),
          currentStock: cur,
          minimumStock: minS,
          status: cur <= 0 ? 'Out of Stock' : cur <= minS ? 'Low Stock' : 'In Stock',
          lastUpdated: today,
          supplierName: str(raw.supplierName) || undefined,
          importedAt: nowIso,
          importedBy: actor,
        });
      }
      results.push({ row, ok, errors, id: ok ? id : undefined, label: `${name || '—'} · ${unit}`, extra: ok ? `Stock ${cur}` : undefined });
    });
    return { results, records, key: 'inventoryProducts' };
  }

  // vendors
  const names = new Set([...existing('vendors'), ...existing('inventorySuppliers')].map((x: AnyRec) => lc(x.name)));
  rows.forEach((raw, idx) => {
    const row = rowNoOf(raw, idx);
    const errors: string[] = [];
    const name = str(raw.name).slice(0, 120);
    const mobile = str(raw.mobile).replace(/[^\d+]/g, '');
    const gst = str(raw.gstNumber).toUpperCase();
    const opening = num(raw.openingBalance);
    if (!name) errors.push('Vendor name is missing');
    if (mobile && mobile.replace(/\D/g, '').length < 10) errors.push('Mobile number must have at least 10 digits');
    if (gst && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gst)) errors.push('GSTIN must be 15 characters');
    if (opening !== undefined && Number.isNaN(opening)) errors.push('Opening balance must be a number');
    if (name && names.has(lc(name))) errors.push('A vendor with this name already exists');
    if (name && seen.has(lc(name))) errors.push('Same vendor appears twice in this sheet');
    if (name) seen.add(lc(name));
    const ok = errors.length === 0;
    const id = `VND-IMP-${stamp}-${idx + 1}`;
    if (ok) {
      records.push({
        id,
        hotelId: hid,
        name,
        companyName: str(raw.companyName) || undefined,
        category: str(raw.category) || 'General',
        mobile,
        email: str(raw.email) || undefined,
        gstNumber: gst || undefined,
        address: str(raw.address) || undefined,
        openingBalance: r2(opening ?? 0),
        status: 'Active',
        importedAt: nowIso,
        importedBy: actor,
      });
    }
    results.push({ row, ok, errors, id: ok ? id : undefined, label: `${name || '—'}${mobile ? ` · ${mobile}` : ''}` });
  });
  return { results, records, key: 'vendors' };
}

const KIND_LABEL: Record<ImportKind, string> = {
  menu: 'POS Menu Items',
  posOrders: 'POS Orders',
  rooms: 'Rooms',
  expenses: 'Expenses',
  inventory: 'Inventory Items',
  vendors: 'Vendors',
};

export async function executeBulkImport(
  deps: StayOperationDeps,
  params: { kind: ImportKind; hotelId: string; rows: AnyRec[]; dryRun: boolean; caller: ServerCallerCtx; actorName: string; actorRole: string }
) {
  const rows = Array.isArray(params.rows) ? params.rows : [];
  if (!rows.length) return { status: 400, body: { success: false, error: 'The sheet has no rows.' } };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { status: 400, body: { success: false, error: `At most ${MAX_IMPORT_ROWS} rows per upload. Please split the sheet.` } };
  }
  if (params.kind === 'posOrders') return executePosOrderImport(deps, params);

  const kind = params.kind;
  const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set([kind === 'menu' ? 'posItems' : kind === 'inventory' ? 'inventoryProducts' : kind, ...(kind === 'vendors' ? ['inventorySuppliers'] : []), 'auditLogs']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData, ctx) => {
      const hotel = resolveHotelRecord(stateData, params.hotelId);
      if (!hotel) return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Hotel not found.' } } };
      const hid = String(hotel.id);
      const { results, records, key } = buildSimpleRecords(kind, stateData, hid, rows, params.actorName, ctx.nowIso);
      const summary = { total: results.length, ok: records.length, failed: results.length - records.length };
      const body = { success: true, dryRun: params.dryRun, kind, summary, results };
      if (params.dryRun || records.length === 0) return { abortPersist: true, result: { status: 200, body } };

      const stamped = records.map((r) => stampEntityVersion(r, null, ctx.nowIso, params.actorName));
      stateData[key] = [...stamped, ...(Array.isArray(stateData[key]) ? stateData[key] : [])];
      if (kind === 'vendors') {
        // The supplier directory people see (Inventory -> Suppliers, purchase orders) reads inventorySuppliers.
        const suppliers = records.map((v) =>
          stampEntityVersion(
            { id: `SUP-${String(v.id).replace(/^VND-/, '')}`, hotelId: hid, name: v.name, mobile: v.mobile || '', gst: v.gstNumber || '', address: v.address || '' },
            null,
            ctx.nowIso,
            params.actorName
          )
        );
        stateData.inventorySuppliers = [...suppliers, ...(Array.isArray(stateData.inventorySuppliers) ? stateData.inventorySuppliers : [])];
      }
      const audit = {
        id: deps.generateAuditId('AUD'),
        hotelId: hid,
        timestamp: ctx.nowIso,
        actorName: params.actorName,
        actorRole: params.actorRole,
        module: 'Data Import',
        action: `${KIND_LABEL[kind]} Imported from Excel`,
        details: `${records.length} ${KIND_LABEL[kind].toLowerCase()} imported. ${summary.failed} row(s) skipped with errors.`,
        severity: 'info',
      };
      stateData.auditLogs = [audit, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];
      return { result: { status: 200, body } };
    },
  });
  return committed.result;
}

interface PlannedOrder {
  rows: number[];
  order: AnyRec;
  label: string;
  total: number;
}

/** One sheet row per item; rows with the same Order No make one order. */
async function executePosOrderImport(
  deps: StayOperationDeps,
  params: { hotelId: string; rows: AnyRec[]; dryRun: boolean; caller: ServerCallerCtx; actorName: string; actorRole: string }
) {
  const planned: PlannedOrder[] = [];
  const results: RowResult[] = [];

  // Pass 1: validate and price every order against current data (nothing saved).
  const check = await commitAuthoritativeStateMutation<OpHttpResult>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set(['posOrders']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData) => {
      const hotel = resolveHotelRecord(stateData, params.hotelId);
      if (!hotel) return { abortPersist: true, result: { status: 404, body: { success: false, error: 'Hotel not found.' } } };
      const hid = String(hotel.id);
      const today = getTodayIst();
      const menu: AnyRec[] = (Array.isArray(stateData.posItems) ? stateData.posItems : []).filter(inHotel(hid));
      const existingNos = new Set(
        (Array.isArray(stateData.posOrders) ? stateData.posOrders : []).filter(inHotel(hid)).map((o: AnyRec) => lc(o.orderNumber))
      );
      const groups = new Map<string, { idx: number; raw: AnyRec }[]>();
      params.rows.forEach((raw, idx) => {
        const key = str(raw.orderNumber) || `__row${idx}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push({ idx, raw });
      });
      const stamp = Date.now().toString(36);
      let n = 0;
      for (const [orderNo, list] of groups) {
        n++;
        const head = list[0].raw;
        const rowNos = list.map((x) => rowNoOf(x.raw, x.idx));
        const errors: string[] = [];
        const date = normalizeImportDate(head.date);
        const typeKey = lc(head.orderType).replace(/\s+/g, ' ');
        const orderType = ORDER_TYPES[typeKey] || ORDER_TYPES[typeKey.replace(/\s/g, '')] || '';
        const modeRaw = lc(head.paymentMethod);
        const paymentMethod = modeRaw ? PAY_MODES[modeRaw] || '' : orderType === 'Room Service' ? 'Room Charge' : 'Cash';
        const room = str(head.roomNumber);
        const table = str(head.tableNo);
        const gstRaw = num(head.gstRate);
        const discount = num(head.discount);
        const time = /^\d{1,2}:\d{2}/.test(str(head.time)) ? str(head.time).slice(0, 5).padStart(5, '0') : '12:00';
        if (orderNo.startsWith('__row')) errors.push('Order No is missing');
        else if (existingNos.has(lc(orderNo))) errors.push(`Order ${orderNo} already exists in POS`);
        if (!date) errors.push('Date is missing or not valid (use DD-MM-YYYY)');
        else if (date > today) errors.push('Date is in the future');
        if (!orderType) errors.push('Order type must be Dine In, Room Service, Takeaway or Delivery');
        if (!paymentMethod) errors.push('Payment mode must be Cash, UPI, Card, Credit or Room Charge');
        if (gstRaw !== undefined && (Number.isNaN(gstRaw) || gstRaw < 0 || gstRaw > 28)) errors.push('GST % must be between 0 and 28');
        if (discount !== undefined && (Number.isNaN(discount) || discount < 0)) errors.push('Discount must be 0 or more');
        let stay: AnyRec | null = null;
        if (orderType === 'Room Service' && !room) errors.push('Room number is needed for Room Service');
        if (paymentMethod === 'Room Charge') {
          if (!room) errors.push('Room number is needed to add the order to a room bill');
          else {
            stay = activeStayForRoom(stateData, hid, room);
            if (!stay) errors.push(`No guest is checked in to room ${room}, so it cannot go on a room bill. Use Cash/UPI/Card instead.`);
          }
        }
        if (orderType === 'Room Service' && paymentMethod === 'Credit') errors.push('Room Service on credit is not allowed; use Room Charge or a payment mode');
        const items: AnyRec[] = [];
        list.forEach(({ raw, idx }) => {
          const r = rowNoOf(raw, idx);
          const name = str(raw.itemName).slice(0, 120);
          const qty = num(raw.quantity);
          const rate = num(raw.rate);
          const m = menu.find((x) => lc(x.name) === lc(name));
          const price = rate === undefined && m ? Number(m.price) : rate;
          if (!name) errors.push(`Row ${r}: item name is missing`);
          if (qty === undefined || Number.isNaN(qty) || qty <= 0) errors.push(`Row ${r}: quantity must be more than 0`);
          if (price === undefined || Number.isNaN(price as number) || (price as number) < 0) errors.push(`Row ${r}: rate is missing (item not found in menu)`);
          if (name && qty && qty > 0 && price !== undefined && !Number.isNaN(price) && price >= 0) {
            items.push({
              itemId: m ? m.id : `IMP-ITEM-${idx + 1}`,
              itemName: m ? m.name : name,
              itemCode: m ? String(m.code || '') : 'IMPORT',
              quantity: qty,
              price: r2(price),
              unitPrice: r2(price),
              menuPrice: m ? Number(m.price) : r2(price),
              kitchenStation: m?.kitchenStation || 'Main Kitchen',
            });
          }
        });
        if (!items.length && !errors.length) errors.push('Order has no items');

        let total = 0;
        let order: AnyRec | null = null;
        if (!errors.length) {
          const applyGst = gstRaw === 0 ? false : hotel?.isGstEnabled !== false;
          const incl = str(head.pricesIncludeGst) ? yes(head.pricesIncludeGst, false) : undefined;
          const priced = computeAuthoritativePosBill({
            stateData,
            hotelId: hid,
            allowManualPriceOverride: true,
            payload: {
              items,
              discountType: 'flat',
              orderDiscountValue: discount || 0,
              applyGst,
              gstRate: gstRaw === undefined || gstRaw === 0 ? undefined : gstRaw,
              pricesIncludeGst: incl,
              date,
            },
          });
          total = priced.bill.grandTotal;
          const isRoom = paymentMethod === 'Room Charge';
          const paidNow = !isRoom && paymentMethod !== 'Credit';
          const id = `pos-imp-${stamp}-${n}`;
          order = {
            id,
            orderNumber: orderNo,
            orderType,
            tableNo: table || undefined,
            roomNumber: room || undefined,
            guestName: str(head.guestName) || (orderType === 'Dine In' ? 'Walk-In Diner' : 'Guest'),
            customerPhone: str(head.mobile).replace(/[^\d+]/g, ''),
            items,
            discountMeta: discount ? { type: 'flat', value: discount, amount: discount, reason: 'Imported', by: params.actorName, at: new Date().toISOString() } : undefined,
            gstRate: gstRaw === undefined || gstRaw === 0 ? undefined : gstRaw,
            isWithoutGst: !applyGst,
            pricesIncludeGst: incl,
            paymentMethod,
            postToRoomBill: isRoom,
            bookingId: isRoom ? stay?.bookingId || stay?.id : undefined,
            checkInId: isRoom ? stay?.id : undefined,
            payments: paidNow ? [{ id: `PAY-${id}-1`, method: paymentMethod, amount: total, time: `${date}T${time}:00+05:30`, staff: params.actorName }] : [],
            status: 'Completed',
            kitchenStatus: 'Served',
            kotSent: true,
            isSettled: paidNow,
            settledAt: paidNow ? `${date} ${time}` : undefined,
            isClosed: paidNow,
            date,
            time,
            createdAt: `${date} ${time}`,
            notes: str(head.notes) || 'Imported from Excel',
            importedAt: new Date().toISOString(),
            importedBy: params.actorName,
          };
        }
        const label = `${orderNo.startsWith('__row') ? '—' : orderNo} · ${orderType || '?'}${room ? ` · Room ${room}` : table ? ` · Table ${table}` : ''} · ${date || '?'}`;
        if (order) planned.push({ rows: rowNos, order, label, total });
        results.push({
          row: rowNos[0],
          ok: errors.length === 0,
          errors,
          label: `${label} · ${list.length} item row(s)`,
          extra: errors.length === 0 ? `${inr(total)} · ${paymentMethod}` : undefined,
          id: order?.id,
        });
        if (!orderNo.startsWith('__row')) existingNos.add(lc(orderNo));
      }
      return { abortPersist: true, result: { status: 200, body: { success: true } } };
    },
  });
  if (check.result?.status !== 200) return check.result;

  const okCount = results.filter((r) => r.ok).length;
  const summary = { total: results.length, ok: okCount, failed: results.length - okCount };
  if (params.dryRun || okCount === 0) {
    return { status: 200, body: { success: true, dryRun: params.dryRun, kind: 'posOrders', summary, results, rowsAreOrders: true } };
  }

  // Pass 2: save each order through the normal POS order service.
  let saved = 0;
  for (const p of planned) {
    const out = await executeAuthoritativePosOrder(deps, {
      hotelId: params.hotelId,
      caller: params.caller,
      payload: { order: p.order },
      idempotencyKey: `import-${p.order.id}`,
    });
    const res = results.find((r) => r.id === p.order.id);
    if (out.status >= 200 && out.status < 300) saved++;
    else if (res) {
      res.ok = false;
      res.errors = [String((out.body as AnyRec)?.error || 'Could not save this order')];
    }
  }

  await commitAuthoritativeStateMutation<OpHttpResult>({
    db: deps.db,
    rawDb: deps.rawDb,
    mongoClient: deps.mongoClient,
    isSandbox: deps.isSandbox,
    withLock: deps.withLock,
    changedKeys: new Set(['auditLogs']),
    syncMemState: deps.syncMemState,
    syncDomains: deps.syncDomains,
    mutate: async (stateData, ctx) => {
      const audit = {
        id: deps.generateAuditId('AUD'),
        hotelId: params.hotelId,
        timestamp: ctx.nowIso,
        actorName: params.actorName,
        actorRole: params.actorRole,
        module: 'Data Import',
        action: 'POS Orders Imported from Excel',
        details: `${saved} POS order(s) imported. ${results.length - saved} order(s) skipped with errors.`,
        severity: 'info',
      };
      stateData.auditLogs = [audit, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];
      return { result: { status: 200, body: { success: true } } };
    },
  });
  return {
    status: 200,
    body: { success: true, dryRun: false, kind: 'posOrders', summary: { total: results.length, ok: saved, failed: results.length - saved }, results, rowsAreOrders: true },
  };
}
