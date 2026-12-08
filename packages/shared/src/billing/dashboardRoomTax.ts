/**
 * DirectStay — Dashboard ADR / RevPAR room-only GST resolver.
 *
 * Rules:
 *  1. Use explicit room-only GST (`roomTaxAmount` / `roomTax` / `roomGst`) whenever present,
 *     including a valid `0` for non-GST rooms.
 *  2. For legacy records missing explicit room-only GST, derive room GST ONLY from reliable
 *     stored charge-level evidence (explicit non-GST flag, provably pure room stay with zero
 *     non-room charges, or unambiguous `taxRows` + charge-level breakdown).
 *  3. NEVER substitute total folio GST on a mixed-charge stay.
 *  4. NEVER infer room GST from a headline rate (`gstRate` / `taxRate` / `headlineGstRate`),
 *     which can be food-only on non-GST rooms or single-rate on mixed-rate stays.
 *  5. When a legacy record cannot be resolved reliably, return `resolved: false`, `roomTax: 0`,
 *     and exact `missingFields` instead of guessing or substituting total tax.
 */
import { BillChargeKind, r2 } from './billCalculator';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from './stayBilling';

type AnyRec = Record<string, any>;

const ROOM_CHARGE_KINDS = new Set<BillChargeKind | string>([
  'room',
  'extra_bed',
  'extra_person',
  'early_checkin',
  'late_checkout',
]);

export interface DashboardRoomTaxResolution {
  roomTax: number;
  resolved: boolean;
  source:
    | 'explicit_room_tax'
    | 'invoice_room_tax'
    | 'zero_total_tax'
    | 'non_gst_room'
    | 'pure_room_stay'
    | 'tax_rows_non_gst_room'
    | 'tax_rows_unique_slab'
    | 'unresolved';
  /** Coherent net room pre-tax base when resolved from an immutable finalized primary invoice. */
  roomNetSubtotalOverride?: number;
  /** Exact missing fields when `resolved === false`. */
  missingFields?: string[];
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Extracts a finite, non-negative explicit room-only GST value.
 * Preserves valid `0` (for non-GST rooms) and returns `undefined` when absent.
 */
export function extractExplicitRoomTax(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const n = Number(val);
  if (!Number.isFinite(n)) return undefined;
  return r2(Math.max(0, n));
}

function isCancelledOrCounterPaidPos(po: AnyRec): boolean {
  if (!po) return true;
  const st = String(po.status || '').toLowerCase();
  const kotSt = String(po.kotStatus || po.kitchenStatus || '').toLowerCase();
  if (
    st === 'cancelled' ||
    st === 'voided' ||
    st === 'held' ||
    kotSt === 'cancelled' ||
    Boolean(po.voidedAt) ||
    Boolean(po.isHeld)
  ) {
    return true;
  }
  const method = String(po.paymentMethod || '').toLowerCase();
  const paid = String(po.paymentStatus || '').toLowerCase() === 'paid';
  const toRoom = po.postToRoomBill === true || method.includes('room');
  return paid && !toRoom;
}

function buildKnownNonRoomByRate(linkedPosOrders?: AnyRec[]): Map<number, number> {
  const byRate = new Map<number, number>();
  if (!Array.isArray(linkedPosOrders) || linkedPosOrders.length === 0) return byRate;
  for (const po of linkedPosOrders) {
    if (isCancelledOrCounterPaidPos(po)) continue;
    if (po.isWithoutGst === true) continue;
    const rate = r2(Math.max(0, num(po.gstRate ?? po.taxRate)));
    const tax = r2(Math.max(0, num(po.taxAmount ?? po.gstAmount)));
    if (rate <= 0 || tax <= 0) continue;
    const sub = num(po.subtotal);
    const disc = num(po.discount);
    const gross = num(po.grandTotal ?? po.totalAmount);
    const preTax =
      sub > 0
        ? r2(Math.max(0, sub - disc))
        : gross > 0
        ? r2(Math.max(0, gross - tax))
        : 0;
    if (preTax <= 0) continue;
    const expectedTax = r2((preTax * rate) / 100);
    if (Math.abs(expectedTax - tax) > 0.05) continue;
    byRate.set(rate, r2((byRate.get(rate) || 0) + preTax));
  }
  return byRate;
}

export function resolveRoomTaxFromTaxRows(params: {
  taxRows: unknown;
  roomNet: number;
  nonRoomTaxableCap: number;
  knownNonRoomByRate?: Map<number, number>;
}): Pick<DashboardRoomTaxResolution, 'roomTax' | 'resolved' | 'source'> | null {
  const { taxRows, roomNet, nonRoomTaxableCap, knownNonRoomByRate } = params;
  if (!Array.isArray(taxRows) || taxRows.length === 0) return null;

  const merged = new Map<number, { rate: number; taxable: number; tax: number }>();
  for (const raw of taxRows) {
    if (!raw || typeof raw !== 'object') continue;
    const rate = r2(Math.max(0, num((raw as AnyRec).rate)));
    const taxable = r2(Math.max(0, num((raw as AnyRec).taxable)));
    const rawTax = (raw as AnyRec).tax;
    const tax = r2(
      Math.max(
        0,
        rawTax !== undefined && rawTax !== null && rawTax !== '' && Number.isFinite(Number(rawTax))
          ? Number(rawTax)
          : num((raw as AnyRec).cgst) + num((raw as AnyRec).sgst)
      )
    );
    if (rate <= 0 || (taxable <= 0 && tax <= 0)) continue;
    const prev = merged.get(rate);
    if (prev) {
      prev.taxable = r2(prev.taxable + taxable);
      prev.tax = r2(prev.tax + tax);
    } else {
      merged.set(rate, { rate, taxable, tax });
    }
  }

  const rows = Array.from(merged.values());
  if (rows.length === 0) return null;

  const safeRoomNet = r2(Math.max(0, roomNet));
  const safeNonRoomCap = r2(Math.max(0, nonRoomTaxableCap));
  const totalTaxRowsTaxable = r2(rows.reduce((s, r) => s + r.taxable, 0));

  if (safeRoomNet <= 0) {
    return { roomTax: 0, resolved: true, source: 'tax_rows_non_gst_room' };
  }

  // Proof A1: All taxRows slabs are fully accounted for by provably stored non-room POS rates
  if (
    knownNonRoomByRate &&
    knownNonRoomByRate.size > 0 &&
    rows.every((tr) => tr.taxable - (knownNonRoomByRate.get(tr.rate) || 0) <= 0.02)
  ) {
    return { roomTax: 0, resolved: true, source: 'tax_rows_non_gst_room' };
  }

  // Proof A2: Room net tariff exceeds the ENTIRE taxable base across all taxRows, while non-room charges cover it
  if (totalTaxRowsTaxable <= safeNonRoomCap + 0.02 && safeRoomNet > totalTaxRowsTaxable + 0.02) {
    return { roomTax: 0, resolved: true, source: 'tax_rows_non_gst_room' };
  }

  // Proof B: Non-room charges alone cannot explain totalTaxRowsTaxable -> room MUST be inside taxRows
  if (totalTaxRowsTaxable <= safeNonRoomCap + 0.02) {
    return null;
  }

  let candidates = rows.filter((tr) => tr.taxable + 0.02 >= safeRoomNet);
  if (candidates.length > 1 && knownNonRoomByRate && knownNonRoomByRate.size > 0) {
    const narrowed = candidates.filter(
      (tr) => tr.taxable - (knownNonRoomByRate.get(tr.rate) || 0) + 0.02 >= safeRoomNet
    );
    if (narrowed.length === 1) {
      candidates = narrowed;
    }
  }

  if (candidates.length !== 1) return null;

  const roomSlab = candidates[0];
  const otherSlabsTaxable = r2(Math.max(0, totalTaxRowsTaxable - roomSlab.taxable));
  const nonRoomInRoomSlab = r2(Math.max(0, roomSlab.taxable - safeRoomNet));

  // Consistency check: every non-room taxable rupee across all slabs must be backed by stored non-room charges
  if (r2(otherSlabsTaxable + nonRoomInRoomSlab) > safeNonRoomCap + 0.02) {
    return null;
  }

  const roomTax =
    nonRoomInRoomSlab <= 0.01
      ? r2(roomSlab.tax)
      : r2(
          Math.min(
            roomSlab.tax,
            Math.max(0, roomSlab.tax - r2((nonRoomInRoomSlab * roomSlab.rate) / 100))
          )
        );

  return { roomTax, resolved: true, source: 'tax_rows_unique_slab' };
}

function extractInvoiceRoomAndNonRoom(inv: AnyRec): {
  roomGross: number;
  roomNet: number;
  nonRoomTaxableCap: number;
  nonRoomAll: number;
  totalTax: number;
  finalTotal: number;
} {
  let roomGross = r2(
    num(inv.roomCharges) +
      num(inv.extraBedCharges) +
      num(inv.extraPersonCharges) +
      num(inv.earlyCheckInCharges) +
      num(inv.lateCheckOutCharges)
  );
  if (roomGross <= 0 && Array.isArray(inv.ledgerLines)) {
    roomGross = r2(
      inv.ledgerLines
        .filter((l: AnyRec) => l && l.type === 'charge' && ROOM_CHARGE_KINDS.has(String(l.kind || '')))
        .reduce((s: number, l: AnyRec) => s + Math.max(0, num(l.charges)), 0)
    );
  }

  const discount = r2(Math.max(0, num(inv.discount)));
  const roomDisc = Math.min(roomGross, discount);
  const roomNet = r2(Math.max(0, roomGross - roomDisc));
  const extraDisc = r2(Math.max(0, discount - roomDisc));

  const rawFood = r2(Math.max(0, num(inv.foodCharges)));
  const rawWater = r2(Math.max(0, num(inv.waterCharges)));
  const rawLaundry = r2(Math.max(0, num(inv.laundryCharges)));
  const rawService = r2(Math.max(0, num(inv.serviceCharges)));
  const rawOther = r2(Math.max(0, num(inv.otherCharges)));
  const rawFine = r2(Math.max(0, num(inv.fineCharges)));

  // buildInvoiceRecord (billEngine === 'v2') stores otherCharges = legacy.otherCharges + legacy.fineCharges
  const nonFineOther =
    inv.billEngine === 'v2' && rawFine > 0 && rawOther >= rawFine
      ? r2(rawOther - rawFine)
      : rawOther;

  let nonRoomPreTaxExclFine = r2(rawFood + rawWater + rawLaundry + rawService + nonFineOther);
  let nonRoomAll = r2(nonRoomPreTaxExclFine + rawFine);

  if (nonRoomAll <= 0 && num(inv.otherServicesCharges) > 0) {
    nonRoomPreTaxExclFine = r2(num(inv.otherServicesCharges));
    nonRoomAll = nonRoomPreTaxExclFine;
  }

  const nonRoomTaxableCap = r2(Math.max(0, nonRoomPreTaxExclFine - extraDisc));
  const rawTaxRowsTotal = Array.isArray(inv.taxRows)
    ? r2(
        inv.taxRows.reduce(
          (s: number, r: AnyRec) =>
            s + Math.max(0, num(r?.tax ?? (num(r?.cgst) + num(r?.sgst)))),
          0
        )
      )
    : 0;
  const totalTax = r2(
    Math.max(
      0,
      rawTaxRowsTotal > 0
        ? rawTaxRowsTotal
        : num(inv.totalTax ?? inv.taxAmount ?? inv.gst ?? (num(inv.cgst) + num(inv.sgst) + num(inv.igst)))
    )
  );
  const finalTotal = r2(Math.max(0, num(inv.totalAmount ?? inv.finalAmount ?? inv.grandTotal)));

  return { roomGross, roomNet, nonRoomTaxableCap, nonRoomAll, totalTax, finalTotal };
}

/**
 * Finds the stay's active, non-superseded, finalized primary room invoice (excluding provisional
 * FOLIO-* rows, Draft invoices, Credit Notes, and separate food-only -F invoices).
 */
export function findPrimaryFinalizedInvoiceForStay(
  invoices: AnyRec[] | undefined,
  stayKeys: Array<unknown>
): AnyRec | null {
  if (!Array.isArray(invoices) || invoices.length === 0) return null;
  const keySet = new Set(stayKeys.filter(Boolean).map((k) => String(k)));
  if (keySet.size === 0) return null;

  let matched: AnyRec | null = null;
  for (const inv of invoices) {
    if (!inv || String(inv.id || '').startsWith('FOLIO-')) continue;
    if (!isActiveInvoice(inv) || isSeparateFoodOnlyInvoiceRecord(inv)) continue;
    if (inv.isSuperseded === true || inv.isCreditNote === true) continue;
    const isFinalized =
      inv.isFinalInvoice === true ||
      String(inv.invoiceStatus || '').trim().toLowerCase() === 'finalized';
    if (!isFinalized) continue;

    const invKeys = [inv.bookingId, inv.checkInId, inv.bookingNo].filter(Boolean).map(String);
    if (!invKeys.some((k) => keySet.has(k))) continue;

    const { roomGross } = extractInvoiceRoomAndNonRoom(inv);
    if (roomGross <= 0 && inv.isNc !== true) continue;
    matched = inv;
  }
  return matched;
}

export function resolveRoomTaxFromInvoice(
  inv: AnyRec,
  linkedPosOrders?: AnyRec[]
): DashboardRoomTaxResolution {
  const { roomNet, nonRoomTaxableCap, nonRoomAll, totalTax, finalTotal } =
    extractInvoiceRoomAndNonRoom(inv);

  const explicitInvRoomTax = extractExplicitRoomTax(inv.roomTax ?? inv.roomGst);
  if (explicitInvRoomTax !== undefined) {
    return {
      roomTax: explicitInvRoomTax,
      resolved: true,
      source: 'invoice_room_tax',
      roomNetSubtotalOverride: roomNet,
    };
  }

  if (totalTax <= 0) {
    return {
      roomTax: 0,
      resolved: true,
      source: 'zero_total_tax',
      roomNetSubtotalOverride: roomNet,
    };
  }

  if (inv.isWithoutGst === true) {
    return {
      roomTax: 0,
      resolved: true,
      source: 'non_gst_room',
      roomNetSubtotalOverride: roomNet,
    };
  }

  // Pure room invoice (zero non-room charges anywhere on this invoice)
  if (roomNet > 0 && nonRoomAll <= 0) {
    const totalMatches =
      finalTotal <= 0 || Math.abs(r2(roomNet + totalTax) - finalTotal) <= 0.05;
    if (totalMatches) {
      return {
        roomTax: totalTax,
        resolved: true,
        source: 'pure_room_stay',
        roomNetSubtotalOverride: roomNet,
      };
    }
  }

  // Charge-level taxRows proof (never uses headline inv.gstRate!)
  const hasFoodOnInvoice = num(inv.foodCharges) > 0;
  const knownNonRoomByRate = hasFoodOnInvoice ? buildKnownNonRoomByRate(linkedPosOrders) : undefined;
  const fromTaxRows = resolveRoomTaxFromTaxRows({
    taxRows: inv.taxRows,
    roomNet,
    nonRoomTaxableCap,
    knownNonRoomByRate,
  });
  if (fromTaxRows) {
    return {
      ...fromTaxRows,
      roomNetSubtotalOverride: roomNet,
    };
  }

  const missingFields = ['invoice.roomTax (or invoice.roomGst)'];
  if (!Array.isArray(inv.taxRows) || inv.taxRows.length === 0) {
    missingFields.push('invoice.taxRows (per-slab { rate, taxable, tax })');
  } else {
    missingFields.push('unambiguous room slab in invoice.taxRows or per-charge gstRate / gstExempt');
  }
  missingFields.push('per-charge tax breakdown (foodGst / otherGst / chargeLines[].gstRate)');

  return {
    roomTax: 0,
    resolved: false,
    source: 'unresolved',
    roomNetSubtotalOverride: roomNet,
    missingFields,
  };
}

function isFineOtherService(srv: AnyRec): boolean {
  const st = String(srv?.serviceType || '').toUpperCase();
  const desc = String(srv?.description || '').toLowerCase();
  return st.includes('FINE') || st.includes('DAMAGE') || desc.includes('fine') || desc.includes('damage');
}

export function resolveDashboardRoomTax(params: {
  booking: AnyRec;
  linkedInvoice?: AnyRec | null;
  linkedPosOrders?: AnyRec[];
}): DashboardRoomTaxResolution {
  const { booking, linkedInvoice, linkedPosOrders } = params;

  // 0. Immutable finalized primary invoice takes precedence when present (preserves historical mixed-rate stays)
  if (linkedInvoice) {
    return resolveRoomTaxFromInvoice(linkedInvoice, linkedPosOrders);
  }

  // 1. Explicit room-only GST on booking (including valid 0 for non-GST rooms)
  const explicitRoomTax = extractExplicitRoomTax(
    booking.roomTaxAmount ?? booking.roomTax ?? booking.roomGst
  );
  if (explicitRoomTax !== undefined) {
    return {
      roomTax: explicitRoomTax,
      resolved: true,
      source: 'explicit_room_tax',
    };
  }

  const totalTaxAmt = r2(
    Math.max(
      0,
      num(booking.taxAmount) ||
        num(booking.cgst) + num(booking.sgst) + num(booking.igst)
    )
  );

  // 2. Zero total tax or explicit non-GST room stay
  if (totalTaxAmt <= 0) {
    return {
      roomTax: 0,
      resolved: true,
      source: 'zero_total_tax',
    };
  }
  if (
    booking.isWithoutGst === true ||
    booking.gstInvoice === false ||
    booking.withGst === false
  ) {
    return {
      roomTax: 0,
      resolved: true,
      source: 'non_gst_room',
    };
  }

  const roomSubtotalAmt = r2(Math.max(0, num(booking.roomSubtotal)));
  const totalDiscAmt = r2(Math.max(0, num(booking.discountAmount ?? booking.discount)));
  const roomDiscAmt = Math.min(roomSubtotalAmt, totalDiscAmt);
  const roomNet = r2(Math.max(0, roomSubtotalAmt - roomDiscAmt));
  const extraDisc = r2(Math.max(0, totalDiscAmt - roomDiscAmt));

  const otherServices: AnyRec[] = Array.isArray(booking.otherServices) ? booking.otherServices : [];
  const otherServicesSum = r2(
    otherServices.reduce((s, srv) => s + Math.max(0, num(srv?.amount)), 0)
  );
  const declaredOtherTotal = r2(Math.max(0, num(booking.otherServicesTotal)));
  const activeRoomPos = (Array.isArray(linkedPosOrders) ? linkedPosOrders : []).filter(
    (po) => !isCancelledOrCounterPaidPos(po) && Math.max(0, num(po.subtotal || po.grandTotal || po.totalAmount)) > 0
  );

  // 3. Pure room stay (provably zero non-room charges anywhere on the stay)
  if (
    roomNet > 0 &&
    declaredOtherTotal <= 0 &&
    otherServicesSum <= 0 &&
    activeRoomPos.length === 0
  ) {
    const totalPayable = r2(Math.max(0, num(booking.totalPayable)));
    const totalMatches =
      totalPayable <= 0 ||
      Math.abs(r2(roomSubtotalAmt - totalDiscAmt + totalTaxAmt) - totalPayable) <= 0.05;
    if (totalMatches) {
      return {
        roomTax: totalTaxAmt,
        resolved: true,
        source: 'pure_room_stay',
      };
    }
  }

  // 4. Stored charge-level taxRows on the booking record itself (never uses headline booking.taxRate!)
  if (Array.isArray(booking.taxRows) && booking.taxRows.length > 0) {
    let nonRoomExclFine = 0;
    const chargeLines: AnyRec[] = Array.isArray(booking.chargeLines)
      ? booking.chargeLines
      : Array.isArray(booking.ledgerLines)
      ? booking.ledgerLines.filter((l: AnyRec) => l && l.type === 'charge')
      : [];
    if (chargeLines.length > 0) {
      nonRoomExclFine = r2(
        chargeLines
          .filter(
            (cl) =>
              !ROOM_CHARGE_KINDS.has(String(cl?.kind || '')) &&
              String(cl?.kind || '') !== 'fine'
          )
          .reduce((s, cl) => s + Math.max(0, num(cl?.charges ?? cl?.amount)), 0)
      );
    } else if (otherServices.length > 0) {
      nonRoomExclFine = r2(
        otherServices
          .filter((srv) => !isFineOtherService(srv))
          .reduce((s, srv) => s + Math.max(0, num(srv?.amount)), 0)
      );
    } else {
      nonRoomExclFine = r2(Math.max(0, declaredOtherTotal - num(booking.fineCharges)));
    }

    const nonRoomTaxableCap = r2(Math.max(0, nonRoomExclFine - extraDisc));
    const knownNonRoomByRate = buildKnownNonRoomByRate(activeRoomPos);
    const fromTaxRows = resolveRoomTaxFromTaxRows({
      taxRows: booking.taxRows,
      roomNet,
      nonRoomTaxableCap,
      knownNonRoomByRate,
    });
    if (fromTaxRows) {
      return fromTaxRows;
    }
  }

  // 5. Unresolvable legacy mixed-charge record: NEVER substitute totalTaxAmt or infer from headline taxRate!
  const missingFields = ['booking.roomTaxAmount (or bill.roomTax / invoice.roomTax)'];
  if (!Array.isArray(booking.taxRows) || booking.taxRows.length === 0) {
    missingFields.push('taxRows (per-slab { rate, taxable, tax })');
  } else {
    missingFields.push('unambiguous room slab in taxRows or per-charge gstRate / gstExempt');
  }
  missingFields.push(
    'reliable charge-level GST breakdown (otherServices[].taxAmount is hardcoded 0 by legacy mappers)'
  );

  return {
    roomTax: 0,
    resolved: false,
    source: 'unresolved',
    missingFields,
  };
}
