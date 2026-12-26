/**
 * Reads an InvoicePrintData once and works out what kind of document it is (tax invoice / bill of supply / credit
 * note / separate food bill), plus the display values every invoice design shares. Pure: no HTML, no DOM.
 * The classic layout and the alternative designs both use this, so they always agree on titles, nights and totals.
 */
import type { InvoicePrintData } from './printTypes';

export function analysePrintInvoice(d: InvoicePrintData) {
  const b = d.bill;
  const isCreditNote = Boolean(
    d.isCreditNote ||
      String(d.invoiceNumber || '').toUpperCase().startsWith('CN/') ||
      String(d.documentTitle || '').toUpperCase().includes('CREDIT NOTE')
  );
  const isTax = Boolean(
    (b.isGstInvoice && Math.abs(Number(b.totalTax || 0)) > 0) ||
      (isCreditNote && Math.abs(Number(b.totalTax || 0)) > 0)
  );
  const h = d.hotel;
  const hotelEmail = String(h.email || (h as { emailAddress?: string }).emailAddress || '').trim();

  const origInvoiceRef =
    d.originalInvoiceNumber ||
    (isCreditNote && String(d.invoiceNumber || '').toUpperCase().startsWith('CN/')
      ? String(d.invoiceNumber).slice(3)
      : '');

  const addressLines = String(h.address || '')
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const hotelGstin = String(h.gstNumber || (h as { gstin?: string }).gstin || '').trim();
  // Address prints on one line: "Durg, CG, India" (not one part per line).
  const guestAddrLine = String(d.guestAddress || '')
    .split(/\n|,/)
    .map((x) => x.trim())
    .filter(Boolean)
    .join(', ');
  const guestAddrParts = guestAddrLine ? [guestAddrLine] : [];
  if (guestAddrParts.length === 0) {
    const cityState = [d.guestCity, d.guestState].filter(Boolean).join(', ');
    if (cityState) guestAddrParts.push(cityState);
  }
  // Place of Supply is always the hotel's own (Tax Setup), never the guest's state or city.
  const placeOfSupply = d.placeOfSupply || '';

  const extractDateToken = (s?: string) => {
    const m = String(s || '').trim().match(/^(\d{1,2}[\s-][A-Za-z]{3}[\s-]\d{4}|\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : String(s || '').trim().slice(0, 11);
  };
  const sameDateCheckInOut = Boolean(
    d.checkIn && d.checkOut && extractDateToken(d.checkIn) === extractDateToken(d.checkOut)
  );
  const billableNightsCount = Math.max(1, Number(d.nights) || 1);
  const nightsDisplay =
    d.durationLabel ||
    (d.isHourlyStay && !d.isEarlyCheckOut && billableNightsCount <= 1
      ? d.stayHours
        ? `${d.stayHours} Hours`
        : '1'
      : sameDateCheckInOut && billableNightsCount > 1
      ? `Same-Day Early Check-Out • ${billableNightsCount} Nights`
      : String(billableNightsCount));

  const paxDisplay =
    d.pax !== undefined && d.pax !== null && String(d.pax).trim() !== ''
      ? String(d.pax)
      : d.adults !== undefined || d.children !== undefined
      ? String(Math.max(1, Number(d.adults || 1) + Number(d.children || 0)))
      : '1';

  const primaryRoomShort = String(d.roomNumber || d.roomLabel || '').replace(/\s*\(.*\)$/, '').trim();

  // Detect Separate Food Invoice (strictly keeps dish-wise columns + Unit Rate for Separate Food Bills)
  const chargeLines = b.lines.filter((l) => l.type === 'charge');
  const allChargeLinesAreFood =
    chargeLines.length > 0 &&
    chargeLines.every(
      (l) =>
        l.kind === 'food' ||
        /Food & Beverage|Food & Restaurant|POS Room Charge|Food Bill|Order #POS/i.test(String(l.description || ''))
    );
  const scopeLower = String(d.invoiceScope || '').toLowerCase();
  const isExplicitCombinedInv = Boolean(
    scopeLower === 'all' ||
      scopeLower === 'booking + other services' ||
      String(d.invoiceNumber || '').includes(' + ') ||
      Number(b.legacy?.roomCharges || 0) > 0
  );
  const isSeparateFoodInvoice = Boolean(
    !isExplicitCombinedInv &&
      (/RESTAURANT\s*&\s*FOOD/i.test(String(d.documentTitle || '')) ||
        String(d.invoiceNumber || '').toUpperCase().endsWith('-F') ||
        scopeLower === 'food_only' ||
        (allChargeLinesAreFood && Number(b.legacy?.roomCharges || 0) <= 0 && Number(b.legacy?.foodCharges || 0) > 0))
  );

  // Title in center of title bar (exact HOTEL M M PRESTIGE: TAX INVOICE / BILL OF SUPPLY)
  const resolvedDocTitle = isCreditNote
    ? 'CREDIT NOTE / CHECKOUT REVERSAL'
    : isSeparateFoodInvoice
    ? d.documentTitle || (isTax ? 'RESTAURANT & FOOD TAX INVOICE' : 'RESTAURANT & FOOD BILL OF SUPPLY')
    : d.documentTitle && /ROOM TARIFF/i.test(d.documentTitle)
    ? d.documentTitle
    : isTax
    ? 'TAX INVOICE'
    : 'BILL OF SUPPLY';

  const isSupersededInv = Boolean(!isCreditNote && d.isSuperseded);

  // Parses actual POS dish name, quantity, unit rate, and order reference for Separate Food Invoices
  const parseFoodLine = (l: (typeof chargeLines)[number]) => {
    const raw = String(l.description || '').trim();
    const orderMatch = raw.match(/\[Order\s*#([^\]]+)\]/i) || raw.match(/Order\s*#([A-Za-z0-9_-]+)/i);
    const orderRef = String(l.orderNo || (orderMatch ? orderMatch[1].trim() : '') || '').trim();
    const withoutOrder = raw.replace(/\s*\[Order\s*#[^\]]+\]/i, '').trim();
    const qtyRateMatch = withoutOrder.match(/\((\d+)\s*[×x]\s*(?:₹|Rs\.?\s*)?([0-9,]+(?:\.\d+)?)\)\s*$/i);
    const qtyOnlyMatch = !qtyRateMatch ? withoutOrder.match(/\((\d+)\s*[×x]/i) : null;

    const qty = Math.max(
      1,
      Number(l.qty) > 0
        ? Number(l.qty)
        : qtyRateMatch
        ? Number(qtyRateMatch[1])
        : qtyOnlyMatch
        ? Number(qtyOnlyMatch[1])
        : 1
    );
    const lineAmt = Math.abs(Number(l.charges || 0));
    const parsedRate = qtyRateMatch ? Number(qtyRateMatch[2].replace(/,/g, '')) : NaN;
    const unitRate =
      l.unitRate !== undefined && Number.isFinite(Number(l.unitRate))
        ? Number(l.unitRate)
        : Number.isFinite(parsedRate) && parsedRate > 0
        ? parsedRate
        : qty > 0
        ? Math.round((lineAmt / qty) * 100) / 100
        : lineAmt;

    const dishName =
      String(l.itemName || '').trim() ||
      (qtyRateMatch ? withoutOrder.slice(0, qtyRateMatch.index).trim() : withoutOrder) ||
      'Food Item';

    return { dishName, qty, unitRate, orderRef };
  };


  // Separate food invoices carry the restaurant's own name, logo and FSSAI number when set in POS settings.
  const hotelDisplayName = (isSeparateFoodInvoice && String(h.restaurantName || '').trim()) || h.name || 'Hotel';
  const headerLogoUrl = (isSeparateFoodInvoice && String(h.restaurantLogoUrl || '').trim()) || h.logoUrl || '';
  const foodFssai = isSeparateFoodInvoice ? String(h.fssaiNumber || '').trim() : '';

  return {
    b,
    isCreditNote,
    isTax,
    h,
    hotelEmail,
    origInvoiceRef,
    addressLines,
    hotelGstin,
    guestAddrLine,
    guestAddrParts,
    placeOfSupply,
    billableNightsCount,
    nightsDisplay,
    paxDisplay,
    primaryRoomShort,
    chargeLines,
    scopeLower,
    isSeparateFoodInvoice,
    resolvedDocTitle,
    isSupersededInv,
    parseFoodLine,
    hotelDisplayName,
    headerLogoUrl,
    foodFssai,
  };
}

export type InvoiceAnalysis = ReturnType<typeof analysePrintInvoice>;
