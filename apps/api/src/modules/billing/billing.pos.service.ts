import {
  BillCharge,
  BillPayment,
  BillSettings,
  fromPaise,
  r2,
  toPaise,
} from '@directstay/shared/billing/billCalculator';
import {
  cleanOrderItemBaseName,
  computePosBill,
  getConfiguredMenuUnitPrice,
} from '@directstay/shared/billing/posBilling';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  AnyRec,
  n,
  resolveAuthoritativeBillSettings,
  resolveHotelRecord,
  solveNegotiatedTargetDiscount,
} from './billing.helpers';

/**
 * Authoritative POS Order bill computation from DB `posItems` menu prices, hotel food GST rate,
 * item-level discounts + %/flat order discount (preserving item discounts!), packagingCharge & settlement target.
 */
export function computeAuthoritativePosBill(params: {
  stateData: AnyRec;
  hotelId: string;
  payload: AnyRec;
  allowManualPriceOverride?: boolean;
}) {
  const hotel = resolveHotelRecord(params.stateData, params.hotelId);
  const posItems: AnyRec[] = (Array.isArray(params.stateData?.posItems) ? params.stateData.posItems : []).filter(
    (it) => it && String(it.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const baseSettings = resolveAuthoritativeBillSettings(hotel, params.stateData, params.hotelId);
  const p = params.payload || {};

  const gstEnabled =
    p.applyGst === false || p.isWithoutGst === true || hotel?.isGstEnabled === false
      ? false
      : p.gstRate !== undefined && p.gstRate !== null
      ? n(p.gstRate) > 0
      : baseSettings.foodGstRate > 0;

  const foodGstRate = gstEnabled
    ? p.gstRate !== undefined && p.gstRate !== null && Number.isFinite(Number(p.gstRate))
      ? Math.max(0, r2(p.gstRate))
      : baseSettings.foodGstRate
    : 0;

  // "Menu prices include GST": entered prices/discounts/packaging are GST-inclusive; GST is carved out of them.
  const pricesIncludeGst =
    gstEnabled &&
    (p.pricesIncludeGst !== undefined && p.pricesIncludeGst !== null
      ? Boolean(p.pricesIncludeGst)
      : Boolean(hotel?.posPricesIncludeGst));
  const exGst = (amount: number, rate: number) => (pricesIncludeGst && rate > 0 ? r2(amount / (1 + rate / 100)) : amount);
  let inclusiveSubtotal = 0;
  let inclusiveDiscount = 0;

  const rawItems: AnyRec[] = Array.isArray(p.items) ? p.items : [];
  const lineDetails: Array<{
    itemId?: string;
    itemName: string;
    variantName?: string;
    quantity: number;
    catalogUnitPrice: number;
    unitPrice: number;
    itemDiscount: number;
    lineNetPreDisc: number;
    taxRate: number;
  }> = [];

  const charges: BillCharge[] = [];
  let itemLevelDiscountPaise = 0;

  rawItems.forEach((rawLine, idx) => {
    if (!rawLine) return;
    const qty = Math.max(0, n(rawLine.quantity, 1));
    if (qty <= 0) return;

    const menuItem =
      posItems.find((m) => String(m.id) === String(rawLine.itemId || rawLine.menuItemId || '')) ||
      posItems.find(
        (m) =>
          String(m.name || '').trim().toLowerCase() ===
          cleanOrderItemBaseName(String(rawLine.itemName || rawLine.name || '')).toLowerCase()
      );

    let catalogUnitPrice = 0;
    const rawVariantName =
      rawLine.variantName !== undefined && rawLine.variantName !== null && String(rawLine.variantName).trim() !== ''
        ? String(rawLine.variantName)
        : rawLine.variant !== undefined && rawLine.variant !== null && String(rawLine.variant).trim() !== ''
        ? String(rawLine.variant)
        : rawLine.selectedVariant !== undefined && rawLine.selectedVariant !== null && String(rawLine.selectedVariant).trim() !== ''
        ? String(rawLine.selectedVariant)
        : undefined;
    if (menuItem) {
      const variants: AnyRec[] = Array.isArray(menuItem.variants) ? menuItem.variants : [];
      const matchedVariant = rawVariantName
        ? variants.find((v) => String(v?.name || '').trim().toLowerCase() === rawVariantName.trim().toLowerCase())
        : null;
      if (matchedVariant && matchedVariant.price !== undefined && matchedVariant.price !== null && Number(matchedVariant.price) === 0) {
        const addonExtra = getConfiguredMenuUnitPrice(
          { price: 0, addons: menuItem.addons },
          undefined,
          Array.isArray(rawLine.addons) ? rawLine.addons : undefined
        ).addonTotal;
        catalogUnitPrice = r2(addonExtra);
      } else {
        catalogUnitPrice = getConfiguredMenuUnitPrice(
          menuItem as any,
          rawVariantName,
          Array.isArray(rawLine.addons) ? rawLine.addons : undefined
        ).configuredUnitPrice;
      }
    }

    const rawClientPrice =
      rawLine.unitPrice !== undefined && rawLine.unitPrice !== null && rawLine.unitPrice !== ''
        ? rawLine.unitPrice
        : rawLine.price !== undefined && rawLine.price !== null && rawLine.price !== ''
        ? rawLine.price
        : undefined;
    const hasValidClientPrice = rawClientPrice !== undefined && Number.isFinite(Number(rawClientPrice));
    const clientUnitPrice = hasValidClientPrice ? r2(rawClientPrice) : catalogUnitPrice;
    const effectiveUnitPrice =
      menuItem && !params.allowManualPriceOverride
        ? catalogUnitPrice
        : hasValidClientPrice
        ? Math.max(0, clientUnitPrice)
        : catalogUnitPrice;

    const lineGross = r2(effectiveUnitPrice * qty);
    const lineItemDisc = Math.min(lineGross, Math.max(0, r2(rawLine.itemDiscount ?? rawLine.discount ?? 0)));
    const itemTaxRate = !gstEnabled
      ? 0
      : rawLine.taxRate !== undefined && Number.isFinite(Number(rawLine.taxRate)) && params.allowManualPriceOverride
      ? Math.max(0, r2(rawLine.taxRate))
      : menuItem?.taxRate !== undefined && Number.isFinite(Number(menuItem.taxRate))
      ? Math.max(0, r2(menuItem.taxRate))
      : foodGstRate;
    inclusiveSubtotal = r2(inclusiveSubtotal + lineGross);
    inclusiveDiscount = r2(inclusiveDiscount + lineItemDisc);
    itemLevelDiscountPaise += toPaise(exGst(lineItemDisc, itemTaxRate));

    lineDetails.push({
      itemId: menuItem?.id || rawLine.itemId,
      itemName: String(menuItem?.name || rawLine.itemName || rawLine.name || `Item #${idx + 1}`),
      variantName: rawVariantName,
      quantity: qty,
      catalogUnitPrice,
      unitPrice: effectiveUnitPrice,
      itemDiscount: lineItemDisc,
      lineNetPreDisc: lineGross,
      taxRate: itemTaxRate,
    });

    if (lineGross > 0) {
      charges.push({
        id: String(rawLine.id || `pos-line-${idx}`),
        kind: 'food',
        description: `${String(menuItem?.name || rawLine.itemName || 'Food Item')}`,
        itemName: String(menuItem?.name || rawLine.itemName || 'Food Item'),
        amount: exGst(lineGross, itemTaxRate),
        quantity: qty,
        rate: exGst(effectiveUnitPrice, itemTaxRate),
        gstExempt: !gstEnabled || itemTaxRate <= 0,
        explicitGstRate: itemTaxRate,
        date: String(p.date || getTodayIst()).slice(0, 10),
      });
    }
  });

  const packagingCharge = Math.max(0, r2(p.packagingCharge ?? 0));
  inclusiveSubtotal = r2(inclusiveSubtotal + packagingCharge);
  if (packagingCharge > 0) {
    charges.push({
      id: 'pos-packaging',
      kind: 'service',
      description: 'Packaging Charges',
      amount: exGst(packagingCharge, gstEnabled ? foodGstRate : 0),
      gstExempt: !gstEnabled || foodGstRate <= 0,
      explicitGstRate: gstEnabled ? foodGstRate : 0,
      date: String(p.date || getTodayIst()).slice(0, 10),
    });
  }

  const posSettings: BillSettings = {
    ...baseSettings,
    roomGstRate: foodGstRate,
    foodGstRate,
    taxOnAncillary: gstEnabled,
    roomRateIncludesGst: false,
  };

  const subtotalBeforeDisc = fromPaise(charges.reduce((s, c) => s + toPaise(c.amount), 0));
  const itemLevelDiscount = fromPaise(itemLevelDiscountPaise);
  const netAfterItemDisc = Math.max(0, r2(subtotalBeforeDisc - itemLevelDiscount));
  const orderDiscInput = Math.max(0, n(p.orderDiscountValue ?? p.discountValue ?? p.discount ?? 0));
  const orderDiscountAmt =
    p.discountType === 'percent' || p.discountType === 'percentage'
      ? r2((netAfterItemDisc * Math.min(100, orderDiscInput)) / 100)
      : Math.min(netAfterItemDisc, r2(orderDiscInput));

  // Order discount is entered on the (inclusive) amounts the guest sees; convert it the same way.
  const orderDiscountInclAmt = pricesIncludeGst
    ? p.discountType === 'percent' || p.discountType === 'percentage'
      ? r2(((inclusiveSubtotal - inclusiveDiscount) * Math.min(100, orderDiscInput)) / 100)
      : Math.min(Math.max(0, r2(inclusiveSubtotal - inclusiveDiscount)), r2(orderDiscInput))
    : orderDiscountAmt;
  const combinedDiscount = Math.min(
    subtotalBeforeDisc,
    pricesIncludeGst ? r2(itemLevelDiscount + exGst(orderDiscountInclAmt, foodGstRate)) : r2(itemLevelDiscount + orderDiscountAmt)
  );
  // Inclusive: the guest pays exactly (items - discounts); the solver absorbs paisa rounding.
  const inclusivePayable = pricesIncludeGst
    ? r2(Math.max(0, inclusiveSubtotal - inclusiveDiscount - orderDiscountInclAmt))
    : null;
  const settlementTarget = p.settlementEnabled ? p.settlementFinalAmount ?? p.negotiatedTargetGrandTotal : p.negotiatedTargetGrandTotal;
  const settlementTargetNum =
    settlementTarget !== undefined && settlementTarget !== null && settlementTarget !== '' && Number.isFinite(Number(settlementTarget))
      ? Number(settlementTarget)
      : null;

  const payments: BillPayment[] = (Array.isArray(p.payments) ? p.payments : [])
    .filter((pay) => pay && n(pay.amount) !== 0)
    .map((pay, i) => ({
      id: String(pay.id || `pos-pay-${i}`),
      amount: r2(pay.amount),
      method: String(pay.paymentMethod || pay.method || 'Cash'),
      date: String(pay.date || getTodayIst()).slice(0, 10),
    }));

  // Use solveNegotiatedTargetDiscount so both normal discounts & reverse GST negotiated settlement agree identically
  const solved = solveNegotiatedTargetDiscount({
    charges,
    payments,
    gstEnabled,
    settings: posSettings,
    baseDiscount: combinedDiscount,
    targetGrandTotal:
      inclusivePayable !== null
        ? settlementTargetNum !== null
          ? Math.min(settlementTargetNum, inclusivePayable)
          : inclusivePayable
        : settlementTarget,
  });

  // Inclusive pricing: a paisa or two of "discount" from converting each line to pre-tax is only rounding.
  // Fold it into the subtotal so the bill never shows a ₹0.01 discount the guest didn't get.
  if (pricesIncludeGst) {
    const roundingDisc = r2(solved.bill.discount - combinedDiscount);
    if (roundingDisc !== 0 && Math.abs(roundingDisc) <= 0.05 && settlementTargetNum === null) {
      solved.bill.subtotal = r2(solved.bill.subtotal - roundingDisc);
      solved.bill.discount = r2(solved.bill.discount - roundingDisc);
    }
  }

  // Also compute computePosBill metrics cleanly when single-rate order matches
  const posSummary = computePosBill({
    lines: lineDetails.map((l) => ({ unitPrice: l.unitPrice, qty: l.quantity })),
    discountEnabled: combinedDiscount > 0,
    discountType: 'fixed',
    discountValue: pricesIncludeGst ? r2(inclusiveDiscount + orderDiscountInclAmt) : combinedDiscount,
    gstPct: foodGstRate,
    pricesIncludeGst,
    settlementEnabled: Boolean(p.settlementEnabled),
    settlementFinal:
      p.settlementFinalAmount !== undefined && p.settlementFinalAmount !== '' && Number.isFinite(Number(p.settlementFinalAmount))
        ? Number(p.settlementFinalAmount)
        : '',
  });

  return {
    lineDetails,
    packagingCharge,
    itemLevelDiscount,
    orderDiscount: pricesIncludeGst ? orderDiscountInclAmt : orderDiscountAmt,
    pricesIncludeGst,
    gstEnabled,
    foodGstRate,
    resolvedSettings: posSettings,
    bill: solved.bill,
    posSummary,
  };
}
