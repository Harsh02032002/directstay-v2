import {
  BillCharge,
  BillPayment,
  BillResult,
  BillSettings,
  calculateBill,
  fromPaise,
  normalizeBillSettings,
  r2,
  toPaise,
} from '@directstay/shared/billing/billCalculator';
import { resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';

export type AnyRec = Record<string, any>;

export type BillingPreviewMode =
  | 'booking_quote'
  | 'checkin'
  | 'pos'
  | 'checkout'
  | 'checkout_revise'
  | 'split_reissue'
  | 'folio';

export type GstModeKey = 'gst_extra' | 'including_gst' | 'non_gst';


export const n = (v: unknown, fallback = 0): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fallback;
};


export const isActiveNonSupersededInvoice = (inv: AnyRec | null | undefined): boolean => {
  if (!inv) return false;
  if (inv.isSuperseded === true) return false;
  const st = String(inv.invoiceStatus || '').toLowerCase().trim();
  if (st === 'superseded' || st === 'cancelled' || st === 'void') return false;
  const typ = String(inv.invoiceType || '').toLowerCase().trim();
  if (inv.isCreditNote === true || typ === 'credit note' || String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/')) {
    return false;
  }
  return true;
};


/** Resolves hotel record from pms_app_state data without unsafe cross-hotel leakage unless hotelId matches. */
export function resolveHotelRecord(stateData: AnyRec, hotelId: string): AnyRec | null {
  const hotels: AnyRec[] = Array.isArray(stateData?.hotels) ? stateData.hotels : [];
  return hotels.find((h) => h && String(h.id) === String(hotelId)) || null;
}

/**
 * Resolves authoritative BillSettings for a hotel from DB hotel record + optional persisted taxSettings
 * while strictly preserving intentional 0% GST rates and request overrides cleanly.
 */
export function resolveAuthoritativeBillSettings(
  hotelRecord: AnyRec | null,
  stateData?: AnyRec,
  hotelId?: string,
  overrides?: {
    roomGstRate?: number | null;
    foodGstRate?: number | null;
    roomRateIncludesGst?: boolean;
    taxOnAncillary?: boolean;
  }
): BillSettings {
  const taxList: AnyRec[] = Array.isArray(stateData?.taxSettings) ? stateData.taxSettings : [];
  const hotelTaxRec =
    taxList.find((t) => t && hotelId && String(t.hotelId || 'hotel-1') === String(hotelId)) || null;

  const base = normalizeBillSettings(hotelTaxRec, hotelRecord);
  const patched: BillSettings = { ...base };

  if (overrides?.roomGstRate !== undefined && overrides?.roomGstRate !== null && Number.isFinite(Number(overrides.roomGstRate))) {
    patched.roomGstRate = Math.max(0, r2(overrides.roomGstRate));
  }
  if (overrides?.foodGstRate !== undefined && overrides?.foodGstRate !== null && Number.isFinite(Number(overrides.foodGstRate))) {
    patched.foodGstRate = Math.max(0, r2(overrides.foodGstRate));
  }
  if (overrides?.roomRateIncludesGst !== undefined) {
    patched.roomRateIncludesGst = Boolean(overrides.roomRateIncludesGst);
  }
  if (overrides?.taxOnAncillary !== undefined) {
    patched.taxOnAncillary = Boolean(overrides.taxOnAncillary);
  }
  return patched;
}

/**
 * Exact paise-accurate multi-slab & inclusive-safe solver for Negotiated Settlement targets.
 * Finds the exact discount value >= baseDiscount so calculateBill(...).grandTotal <= targetGrandTotal
 * and matches targetGrandTotal to the nearest possible paise.
 */
export function solveNegotiatedTargetDiscount(params: {
  charges: BillCharge[];
  payments: BillPayment[];
  gstEnabled: boolean;
  settings: BillSettings;
  baseDiscount?: number;
  targetGrandTotal?: number | null;
}): { discount: number; negotiatedAdjustment: number; bill: BillResult } {
  const baseDisc = Math.max(0, r2(params.baseDiscount || 0));
  const baseBill = calculateBill({
    charges: params.charges,
    payments: params.payments,
    discount: baseDisc,
    gstEnabled: params.gstEnabled,
    settings: params.settings,
  });

  if (
    params.targetGrandTotal === undefined ||
    params.targetGrandTotal === null ||
    !Number.isFinite(Number(params.targetGrandTotal))
  ) {
    return { discount: baseBill.discount, negotiatedAdjustment: 0, bill: baseBill };
  }

  const targetPaise = Math.max(0, toPaise(params.targetGrandTotal));
  const baseGrandPaise = toPaise(baseBill.grandTotal);
  if (targetPaise >= baseGrandPaise) {
    return { discount: baseBill.discount, negotiatedAdjustment: 0, bill: baseBill };
  }

  const maxDiscPaise = toPaise(baseBill.subtotal);
  let lo = toPaise(baseBill.discount);
  let hi = maxDiscPaise;
  let bestDiscPaise = lo;
  let bestBill = baseBill;
  let bestDiff = Math.abs(baseGrandPaise - targetPaise);

  const evalAt = (discPaise: number): BillResult =>
    calculateBill({
      charges: params.charges,
      payments: params.payments,
      discount: fromPaise(discPaise),
      gstEnabled: params.gstEnabled,
      settings: params.settings,
    });

  // Binary search across integer paise space (grandTotal decreases monotonically as discount increases)
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = evalAt(mid);
    const candGrandPaise = toPaise(candidate.grandTotal);
    const diff = Math.abs(candGrandPaise - targetPaise);
    if (diff < bestDiff || (diff === bestDiff && candGrandPaise <= targetPaise && toPaise(bestBill.grandTotal) > targetPaise)) {
      bestDiff = diff;
      bestDiscPaise = mid;
      bestBill = candidate;
    }
    if (candGrandPaise === targetPaise) {
      bestDiscPaise = mid;
      bestBill = candidate;
      break;
    } else if (candGrandPaise > targetPaise) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  // Sweep +/- 5 paise around the binary search optimum to find exact paise hit under half-up tax rounding
  const scanLo = Math.max(toPaise(baseBill.discount), bestDiscPaise - 5);
  const scanHi = Math.min(maxDiscPaise, bestDiscPaise + 5);
  for (let d = scanLo; d <= scanHi; d++) {
    const candidate = evalAt(d);
    const candGrandPaise = toPaise(candidate.grandTotal);
    const diff = Math.abs(candGrandPaise - targetPaise);
    if (diff < bestDiff || (diff === bestDiff && candGrandPaise === targetPaise)) {
      bestDiff = diff;
      bestDiscPaise = d;
      bestBill = candidate;
      if (diff === 0) break;
    }
  }

  return {
    discount: bestBill.discount,
    negotiatedAdjustment: r2(Math.max(0, bestBill.discount - baseBill.discount)),
    bill: bestBill,
  };
}

/** Resolves effective GST mode & rates safely without silently changing 0% -> 5%. */
export function resolveGstModeAndRates(params: {
  gstMode?: GstModeKey | null;
  gstEnabled?: boolean | null;
  roomGstRate?: number | null;
  foodGstRate?: number | null;
  hotelSettings: BillSettings;
  existingInvoice?: AnyRec | null;
  isNc?: boolean;
  allowUnlockedRateChange?: boolean;
}): {
  gstMode: GstModeKey;
  gstEnabled: boolean;
  roomRateIncludesGst: boolean;
  resolvedRoomGstRate: number;
  resolvedFoodGstRate: number;
} {
  if (params.isNc) {
    return {
      gstMode: 'non_gst',
      gstEnabled: false,
      roomRateIncludesGst: false,
      resolvedRoomGstRate: 0,
      resolvedFoodGstRate: 0,
    };
  }

  const inv = params.existingInvoice;
  const invLocked = Boolean(inv && !params.allowUnlockedRateChange);

  let gstMode: GstModeKey = params.gstMode || 'gst_extra';
  if (!params.gstMode) {
    if (invLocked && inv) {
      const invTotals = resolveConsistentInvoiceTotals(inv);
      if (inv.isWithoutGst === true || (invTotals.totalTax === 0 && n(inv.gstRate) <= 0)) {
        gstMode = 'non_gst';
      } else if (inv.roomRateIncludesGst) {
        gstMode = 'including_gst';
      } else {
        gstMode = 'gst_extra';
      }
    } else if (params.gstEnabled === false) {
      gstMode = 'non_gst';
    } else if (params.hotelSettings.roomRateIncludesGst) {
      gstMode = 'including_gst';
    } else if (params.hotelSettings.roomGstRate <= 0 && (params.roomGstRate === undefined || n(params.roomGstRate) <= 0)) {
      gstMode = 'non_gst';
    } else {
      gstMode = 'gst_extra';
    }
  }

  const gstEnabled = gstMode !== 'non_gst';
  const roomRateIncludesGst = gstMode === 'including_gst';

  let resolvedRoomGstRate = gstEnabled ? params.hotelSettings.roomGstRate : 0;
  if (gstEnabled) {
    if (invLocked && inv && n(inv.gstRate) > 0) {
      resolvedRoomGstRate = n(inv.gstRate);
    } else if (params.roomGstRate !== undefined && params.roomGstRate !== null && Number.isFinite(Number(params.roomGstRate))) {
      resolvedRoomGstRate = Math.max(0, r2(params.roomGstRate));
    }
  }

  const resolvedFoodGstRate =
    gstMode === 'non_gst' && params.foodGstRate === undefined
      ? 0
      : params.foodGstRate !== undefined && params.foodGstRate !== null && Number.isFinite(Number(params.foodGstRate))
      ? Math.max(0, r2(params.foodGstRate))
      : params.hotelSettings.foodGstRate;

  return {
    gstMode: resolvedRoomGstRate <= 0 && gstMode !== 'non_gst' && params.roomGstRate === 0 ? 'non_gst' : gstMode,
    gstEnabled: gstEnabled && resolvedRoomGstRate > 0,
    roomRateIncludesGst: roomRateIncludesGst && resolvedRoomGstRate > 0,
    resolvedRoomGstRate,
    resolvedFoodGstRate,
  };
}

