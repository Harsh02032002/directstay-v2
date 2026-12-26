import type { PosOrderRecord } from '@directstay/shared/types/hub';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { amountToIndianWords, r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import {
  type PosA4HotelInfo,
  type PosA4InvoiceOptions,
  fmtInrAscii,
  resolvePosInvoiceCustomerDetails,
  resolveItemCategory,
  computeDisplayTaxBreakdown,
} from './helpers';
import { buildPosA4InvoiceHtml, printPosA4Invoice } from './htmlBuilder';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { resolveInvoiceDesign } from '@directstay/shared/print/invoiceDesigns';
import {
  type EmbeddedPdfJpeg,
  A4PdfWriter,
  measurePdfTextWidth,
  wrapPdfTextByWidth,
  loadLogoAsPdfJpeg,
} from './pdfEngine';
export interface PosA4PdfBuildOptions extends PosA4InvoiceOptions {
  logoJpeg?: EmbeddedPdfJpeg | null;
}

/**
 * The hotel's own food bill header (opt-in): GSTIN top-right, logo left (aspect kept), name + tagline centre,
 * address / phone / website / email bottom-left, State Code / SAC / FSSAI bottom-right, then a title strip.
 * Returns the header height.
 */
function drawSplitFoodHeader(
  pdf: A4PdfWriter,
  hotel: PosA4HotelInfo,
  orderNumber: string,
  isNoGst: boolean,
  isB2b: boolean,
  logo: EmbeddedPdfJpeg | null,
  box: { sheetLeft: number; sheetTop: number; sheetRight: number; innerLeft: number; innerRight: number; innerW: number }
): number {
  const { sheetLeft, sheetTop, sheetRight, innerLeft, innerRight, innerW } = box;
  const black: [number, number, number] = [0, 0, 0];
  let y = sheetTop + 18;
  if (hotel.gstin && !isNoGst) {
    pdf.text(`GSTIN :- ${hotel.gstin}`, innerRight, y, 8.6, true, black, 'right');
  }
  y += 6;

  // Logo row
  const logoMaxW = 120;
  const logoMaxH = 62;
  let logoW = 0;
  let logoH = 0;
  if (logo) {
    const ratio = logo.width > 0 && logo.height > 0 ? logo.width / logo.height : 1;
    logoH = logoMaxH;
    logoW = logoH * ratio;
    if (logoW > logoMaxW) {
      logoW = logoMaxW;
      logoH = logoW / ratio;
    }
    pdf.drawImage(pdf.registerJpeg(logo), innerLeft, y, logoW, logoH);
  }
  const rowH = Math.max(logoH, hotel.tagline ? 34 : 22);
  const centerX = innerLeft + innerW / 2;
  const nameY = y + rowH / 2 + (hotel.tagline ? -2 : 5);
  pdf.text(hotel.name.toUpperCase(), centerX, nameY, 16, true, black, 'center');
  if (hotel.tagline) pdf.text(hotel.tagline, centerX, nameY + 14, 9, false, black, 'center');
  y += rowH + 8;

  // Bottom: address + contacts left, state code / SAC / FSSAI right
  const rightLines = [
    hotel.stateCode ? `State Code :- ${hotel.stateCode}` : '',
    hotel.foodSacCode ? `SAC Code :- ${hotel.foodSacCode}` : '',
    hotel.fssai ? `FSSAI Lic. No. :- ${hotel.fssai}` : '',
  ].filter(Boolean);
  const rightW = rightLines.reduce((m, l) => Math.max(m, measurePdfTextWidth(l, 8, true)), 0);
  const leftMaxW = Math.max(180, innerW - rightW - 20);
  const leftLines = [
    ...(hotel.address ? wrapPdfTextByWidth(hotel.address, leftMaxW, 8, false) : []),
    ...(hotel.phone ? wrapPdfTextByWidth(`Phone No. :- ${hotel.phone}`, leftMaxW, 8, false) : []),
    ...(hotel.website ? [`Website :- ${hotel.website}`] : []),
    ...(hotel.email ? [`Email :- ${hotel.email}`] : []),
  ];
  const lineH = 10.5;
  const blockH = Math.max(leftLines.length, rightLines.length) * lineH;
  leftLines.forEach((ln, i) => pdf.text(ln, innerLeft, y + 8 + i * lineH, 8, false, black));
  const rightStart = y + 8 + blockH - rightLines.length * lineH;
  rightLines.forEach((ln, i) => pdf.text(ln, innerRight, rightStart + i * lineH, 8, true, black, 'right'));
  y += blockH + 6;

  pdf.setStroke(23, 18, 15);
  pdf.setLineWidth(1.2);
  pdf.line(sheetLeft, y, sheetRight, y);

  // Title strip
  const title = isNoGst
    ? 'BILL OF SUPPLY - FOOD & BEVERAGE'
    : isB2b
    ? 'B2B TAX INVOICE - FOOD & BEVERAGE'
    : 'TAX INVOICE - FOOD & BEVERAGE';
  pdf.text(title, innerLeft, y + 14, 8.4, true, [23, 18, 15]);
  pdf.text(orderNumber, innerRight, y + 14, 9.5, true, [23, 18, 15], 'right');
  y += 21;
  pdf.setStroke(229, 217, 195);
  pdf.setLineWidth(0.8);
  pdf.line(sheetLeft, y, sheetRight, y);
  return y - sheetTop;
}

/**
 * Generates raw A4 PDF bytes for a POS food order using the exact stored invoice number & totals.
 */
export function buildPosA4InvoicePdfBytes(
  order: PosOrderRecord,
  hotel: PosA4HotelInfo,
  options: PosA4PdfBuildOptions = {}
): Uint8Array {
  const cust = resolvePosInvoiceCustomerDetails(order, options.linkedBooking);
  const totals = computeDisplayTaxBreakdown(
    order,
    options.configuredFnbGst ?? hotel.foodGstRate ?? 5
  );

  const pdf = new A4PdfWriter();
  const sheetLeft = 28;
  const sheetTop = 28;
  const sheetW = 539.28;
  const sheetRight = sheetLeft + sheetW;

  const padX = 16;
  const innerLeft = sheetLeft + padX;
  const innerW = sheetW - padX * 2;
  const innerRight = innerLeft + innerW;

  let headerH: number;
  if (hotel.headerLayout === 'split') {
    headerH = drawSplitFoodHeader(pdf, hotel, order.orderNumber, totals.isNoGst, !!cust.gstin, options.logoJpeg || null, {
      sheetLeft,
      sheetTop,
      sheetRight,
      innerLeft,
      innerRight,
      innerW,
    });
  } else {
    // --- 1. Header Band (Dynamic height, optional embedded logo, full wrapped address & contacts) ---
    const logoImgName = options.logoJpeg ? pdf.registerJpeg(options.logoJpeg) : null;
    const logoBoxSize = 44;
    const brandTextX = logoImgName ? innerLeft + logoBoxSize + 12 : innerLeft;

    const badgeText = totals.isNoGst
      ? 'BILL OF SUPPLY - FOOD & BEVERAGE'
      : cust.gstin
      ? 'B2B TAX INVOICE - FOOD & BEVERAGE'
      : 'TAX INVOICE - FOOD & BEVERAGE';
    const badgeFontSize = 7.5;
    const badgeTextW = measurePdfTextWidth(badgeText, badgeFontSize, true);
    const badgeW = Math.min(200, Math.max(138, badgeTextW + 18));
    const badgeX = innerRight - badgeW;

    const leftBrandMaxW = Math.max(160, badgeX - brandTextX - 14);
    const showOutlet = Boolean(
      hotel.outletName && hotel.outletName.toLowerCase() !== hotel.name.toLowerCase()
    );
    const hotelAddressLines = hotel.address
      ? wrapPdfTextByWidth(hotel.address, leftBrandMaxW, 8, false)
      : [];
    const contactParts = [
      hotel.phone ? `Phone: ${hotel.phone}` : '',
      hotel.email ? `Email: ${hotel.email}` : '',
      hotel.website ? `Web: ${hotel.website}` : '',
      hotel.fssai ? `FSSAI Lic. No.: ${hotel.fssai}` : '',
    ].filter(Boolean);
    const contactLines =
      contactParts.length > 0
        ? wrapPdfTextByWidth(contactParts.join(' | '), leftBrandMaxW, 7.8, false)
        : [];

    let leftContentH = 22; // Hotel name line
    if (showOutlet) leftContentH += 12;
    if (hotelAddressLines.length > 0) leftContentH += 3 + hotelAddressLines.length * 10.5;
    if (contactLines.length > 0) leftContentH += 2 + contactLines.length * 10.5;

    const rightContentH = hotel.gstin && !totals.isNoGst ? 56 : 44;
    headerH = Math.max(76, Math.max(leftContentH, rightContentH, logoImgName ? logoBoxSize : 0) + 24);

    pdf.setFill(23, 18, 15);
    pdf.fillRect(sheetLeft, sheetTop, sheetW, headerH);
    pdf.setStroke(196, 154, 58);
    pdf.setLineWidth(1.2);
    pdf.line(sheetLeft, sheetTop + headerH, sheetRight, sheetTop + headerH);

    if (logoImgName) {
      const logoY = sheetTop + (headerH - logoBoxSize) / 2;
      pdf.setFill(255, 255, 255);
      pdf.setStroke(196, 154, 58);
      pdf.setLineWidth(0.9);
      pdf.fillAndStrokeRect(innerLeft, logoY, logoBoxSize, logoBoxSize);
      pdf.drawImage(logoImgName, innerLeft + 2, logoY + 2, logoBoxSize - 4, logoBoxSize - 4);
    }

    let hy = sheetTop + 26;
    pdf.text(hotel.name, brandTextX, hy, 15.5, true, [245, 216, 138]);
    hy += 13;
    if (showOutlet && hotel.outletName) {
      pdf.text(hotel.outletName.toUpperCase(), brandTextX, hy, 7.8, true, [226, 213, 193]);
      hy += 11.5;
    }
    if (hotelAddressLines.length > 0) {
      hy += 1;
      hotelAddressLines.forEach((ln) => {
        pdf.text(ln, brandTextX, hy, 8, false, [216, 203, 184]);
        hy += 10.5;
      });
    }
    if (contactLines.length > 0) {
      hy += 1.5;
      contactLines.forEach((ln) => {
        pdf.text(ln, brandTextX, hy, 7.8, false, [216, 203, 184]);
        hy += 10.5;
      });
    }

    const badgeY = sheetTop + 16;
    pdf.setFill(196, 154, 58);
    pdf.fillRect(badgeX, badgeY, badgeW, 17);
    pdf.text(badgeText, badgeX + badgeW / 2, badgeY + 11.3, badgeFontSize, true, [23, 18, 15], 'center');
    pdf.text(order.orderNumber, innerRight, badgeY + 34, 12.5, true, [255, 255, 255], 'right');
    if (hotel.gstin && !totals.isNoGst) {
      pdf.text(`GSTIN: ${hotel.gstin}`, innerRight, badgeY + 48, 8.2, true, [245, 216, 138], 'right');
    }
  }

  // --- 2. Two-Column Info Cards (Explicit per-card cream fill, exact wrapped right-aligned values) ---
  const customerRows: Array<[string, string]> = [];
  if (cust.name) customerRows.push(['Customer Name', cust.name]);
  if (cust.phone) customerRows.push(['Contact / Mobile', cust.phone]);
  if (cust.companyName) customerRows.push(['Company Name', cust.companyName]);
  if (cust.gstin && !totals.isNoGst) customerRows.push(['Customer GSTIN', cust.gstin]);
  if (cust.address) customerRows.push(['Address', cust.address]);
  if (cust.tourNo) customerRows.push(['Tour No.', cust.tourNo]);
  if (cust.nationality) customerRows.push(['Nationality', cust.nationality]);

  const metaRows: Array<[string, string]> = [
    ['Invoice / Bill No.', order.orderNumber],
    ['Invoice Date & Time', order.dateTime || '-'],
    ['Order Mode', order.orderType || 'Dine In'],
  ];
  if (cust.roomNumber) {
    metaRows.push([
      'Room / Booking',
      `Room ${cust.roomNumber}${cust.bookingNo ? ` (${cust.bookingNo})` : ''}`,
    ]);
  } else if (order.tableNumber) {
    metaRows.push([
      'Table No.',
      `${order.tableNumber}${order.pax ? ` (${order.pax} Pax)` : ''}`,
    ]);
  }
  if (order.waiterName) metaRows.push(['Served By', order.waiterName]);
  metaRows.push(['Settlement Status', order.paymentStatus || 'Paid']);

  const infoTop = sheetTop + headerH + 14;
  const colGap = 12;
  const hasCustomerBox = customerRows.length > 0;
  const colW = hasCustomerBox ? (innerW - colGap) / 2 : innerW;
  const cardPadX = 10;
  const kvLineH = 10.8;
  const kvRowGap = 3.2;

  interface WrappedKvRow {
    label: string;
    valueLines: string[];
  }

  const prepareCardRows = (rows: Array<[string, string]>, cardWidth: number): {
    wrapped: WrappedKvRow[];
    height: number;
  } => {
    const labelColW = Math.min(92, cardWidth * 0.4);
    const valMaxW = Math.max(70, cardWidth - cardPadX * 2 - labelColW - 8);
    const wrapped = rows.map(([label, value]) => ({
      label,
      valueLines: wrapPdfTextByWidth(value, valMaxW, 8.2, true),
    }));
    const rowsHeight = wrapped.reduce(
      (sum, r) => sum + Math.max(1, r.valueLines.length) * kvLineH + kvRowGap,
      0
    );
    return { wrapped, height: 28 + rowsHeight + 6 };
  };

  const leftPrepared = hasCustomerBox ? prepareCardRows(customerRows, colW) : null;
  const metaW = hasCustomerBox ? colW : innerW;
  const rightPrepared = prepareCardRows(metaRows, metaW);
  const infoBoxH = Math.max(leftPrepared ? leftPrepared.height : 0, rightPrepared.height, 74);

  const drawInfoCard = (
    x: number,
    w: number,
    title: string,
    rows: WrappedKvRow[]
  ) => {
    // Always reset fill & stroke explicitly before EVERY card (prevents dark text fill leaking!)
    pdf.setFill(250, 247, 242);
    pdf.setStroke(229, 217, 195);
    pdf.setLineWidth(0.75);
    pdf.fillAndStrokeRect(x, infoTop, w, infoBoxH);

    pdf.text(title, x + cardPadX, infoTop + 14.5, 7.6, true, [139, 105, 30]);
    pdf.setStroke(232, 222, 200);
    pdf.setLineWidth(0.6);
    pdf.line(x + cardPadX, infoTop + 19.5, x + w - cardPadX, infoTop + 19.5);

    let ry = infoTop + 31;
    rows.forEach((row) => {
      pdf.text(row.label, x + cardPadX, ry, 8, false, [107, 91, 71]);
      const lines = row.valueLines.length > 0 ? row.valueLines : ['-'];
      lines.forEach((ln, idx) => {
        pdf.text(ln, x + w - cardPadX, ry + idx * kvLineH, 8.2, true, [23, 18, 15], 'right');
      });
      ry += lines.length * kvLineH + kvRowGap;
    });
  };

  if (hasCustomerBox && leftPrepared) {
    drawInfoCard(innerLeft, colW, 'BILLED TO (CUSTOMER DETAILS)', leftPrepared.wrapped);
  }
  const metaX = hasCustomerBox ? innerLeft + colW + colGap : innerLeft;
  drawInfoCard(metaX, metaW, 'INVOICE & ORDER DETAILS', rightPrepared.wrapped);

  // --- 3. Items Table ---
  let y = infoTop + infoBoxH + 14;
  let multiPage = false;

  const colNumX = innerLeft;
  const colDescX = innerLeft + 28;
  const colSacCenter = innerLeft + 306;
  const colQtyCenter = innerLeft + 354;
  const colRateRight = innerLeft + 432;
  const colAmtRight = innerRight - 8;
  const descMaxW = 248;

  const drawTableHeader = (yPos: number) => {
    pdf.setFill(38, 28, 21);
    pdf.fillRect(innerLeft, yPos, innerW, 22);
    pdf.text('#', colNumX + 14, yPos + 14, 8, true, [245, 216, 138], 'center');
    pdf.text('ITEM DESCRIPTION', colDescX + 6, yPos + 14, 8, true, [245, 216, 138]);
    pdf.text('SAC', colSacCenter, yPos + 14, 8, true, [245, 216, 138], 'center');
    pdf.text('QTY', colQtyCenter, yPos + 14, 8, true, [245, 216, 138], 'center');
    pdf.text('RATE', colRateRight, yPos + 14, 8, true, [245, 216, 138], 'right');
    pdf.text('AMOUNT', colAmtRight, yPos + 14, 8, true, [245, 216, 138], 'right');
    return yPos + 22;
  };

  y = drawTableHeader(y);

  const allLines: Array<{
    idx: number;
    title: string;
    sub: string;
    qty: number;
    rate: number;
    amount: number;
  }> = order.items.map((it, idx) => {
    const cleanName = cleanOrderItemBaseName(it.name, it.variant);
    const cat = resolveItemCategory(it, options.menuItems);
    const subParts: string[] = [];
    if (cat) subParts.push(`Category: ${cat}`);
    if (it.addons && it.addons.length > 0) subParts.push(`Add-ons: ${it.addons.join(', ')}`);
    return {
      idx: idx + 1,
      title: `${cleanName}${it.variant ? ` (${it.variant})` : ''}`,
      sub: subParts.join(' | '),
      qty: it.qty,
      rate: r2(it.price),
      amount: r2((Number(it.qty) || 0) * (Number(it.price) || 0)),
    };
  });
  if (totals.packaging > 0) {
    allLines.push({
      idx: allLines.length + 1,
      title: 'Packaging & Container Charges',
      sub: '',
      qty: 1,
      rate: totals.packaging,
      amount: totals.packaging,
    });
  }

  allLines.forEach((line, i) => {
    const titleLines = wrapPdfTextByWidth(line.title, descMaxW, 8.5, true);
    const subLines = line.sub ? wrapPdfTextByWidth(line.sub, descMaxW, 7.5, false) : [];
    const rowH = Math.max(
      22,
      10 + titleLines.length * 10.5 + (subLines.length > 0 ? 2 + subLines.length * 9.5 : 0) + 4
    );

    if (y + rowH > 730) {
      multiPage = true;
      pdf.addPage();
      y = drawTableHeader(38);
    }

    pdf.setFill(i % 2 === 1 ? 252 : 255, i % 2 === 1 ? 251 : 255, i % 2 === 1 ? 248 : 255);
    pdf.setStroke(226, 217, 203);
    pdf.setLineWidth(0.5);
    pdf.fillAndStrokeRect(innerLeft, y, innerW, rowH);

    // Subtle column separators matching Print Preview table grid
    pdf.setStroke(236, 229, 218);
    pdf.setLineWidth(0.45);
    pdf.line(colDescX, y, colDescX, y + rowH);
    pdf.line(colSacCenter - 26, y, colSacCenter - 26, y + rowH);
    pdf.line(colQtyCenter - 22, y, colQtyCenter - 22, y + rowH);
    pdf.line(colQtyCenter + 22, y, colQtyCenter + 22, y + rowH);
    pdf.line(colRateRight + 8, y, colRateRight + 8, y + rowH);

    const firstBaseline = y + 13.5;
    pdf.text(String(line.idx), colNumX + 14, firstBaseline, 8.2, true, [107, 91, 71], 'center');
    let descY = firstBaseline;
    titleLines.forEach((tl) => {
      pdf.text(tl, colDescX + 6, descY, 8.5, true, [23, 18, 15]);
      descY += 10.5;
    });
    if (subLines.length > 0) {
      descY += 1;
      subLines.forEach((sl) => {
        pdf.text(sl, colDescX + 6, descY, 7.4, false, [107, 91, 71]);
        descY += 9.5;
      });
    }
    pdf.text('996331', colSacCenter, firstBaseline, 8, false, [75, 85, 99], 'center');
    pdf.text(String(line.qty), colQtyCenter, firstBaseline, 8.5, true, [23, 18, 15], 'center');
    pdf.text(fmtInrAscii(line.rate), colRateRight, firstBaseline, 8.3, false, [23, 18, 15], 'right');
    pdf.text(fmtInrAscii(line.amount), colAmtRight, firstBaseline, 8.5, true, [23, 18, 15], 'right');
    y += rowH;
  });

  // --- 4. Summary Section (Amount in Words + Payment Trail | Totals Breakdown) ---
  const leftSummaryW = 266;
  const wordsLines = wrapPdfTextByWidth(amountToIndianWords(totals.grandTotal), leftSummaryW - 20, 8.5, true);
  const wordsH = 24 + Math.max(1, wordsLines.length) * 11 + 4;

  const payItems =
    Array.isArray(order.payments) && order.payments.length > 0
      ? order.payments.map((p) => ({
          label: `${p.method}${p.reference ? ` (Ref: ${p.reference})` : ''}`,
          amt: fmtInrAscii(p.amount),
        }))
      : [
          {
            label:
              totals.amountPaid > 0
                ? order.paymentMethod || 'Cash'
                : `${order.paymentMethod || 'Payment Pending'} (Unpaid)`,
            amt: fmtInrAscii(totals.amountPaid),
          },
        ];
  const payBoxH = 24 + payItems.length * 13 + 4;

  const totalRowCount =
    3 + // Food Subtotal, Taxable Value, GRAND TOTAL
    (totals.discount > 0 ? 1 : 0) +
    (totals.isNoGst ? 1 : 2) +
    (totals.advanceApplied > 0 ? 1 : 0) +
    (totals.balanceDue > 0 ? 1 : 0);
  const estTotalsH = totalRowCount * 21 + 6;
  const estSummaryAndFooterH = Math.max(wordsH + 10 + payBoxH, estTotalsH) + 84;

  if (y + 14 + estSummaryAndFooterH > 805) {
    multiPage = true;
    pdf.addPage();
    y = 38;
  } else {
    y += 14;
  }

  // Left Box 1: Amount Chargeable (In Words)
  pdf.setFill(250, 247, 242);
  pdf.setStroke(229, 217, 195);
  pdf.setLineWidth(0.75);
  pdf.fillAndStrokeRect(innerLeft, y, leftSummaryW, wordsH);
  pdf.text('AMOUNT CHARGEABLE (IN WORDS)', innerLeft + 10, y + 14, 7.4, true, [139, 105, 30]);
  wordsLines.forEach((wl, idx) => {
    pdf.text(wl, innerLeft + 10, y + 27 + idx * 11, 8.5, true, [23, 18, 15]);
  });

  // Left Box 2: Payment & Settlement Trail
  const payBoxTop = y + wordsH + 10;
  pdf.setFill(248, 250, 252);
  pdf.setStroke(226, 232, 240);
  pdf.setLineWidth(0.75);
  pdf.fillAndStrokeRect(innerLeft, payBoxTop, leftSummaryW, payBoxH);
  pdf.text('PAYMENT & SETTLEMENT TRAIL', innerLeft + 10, payBoxTop + 14, 7.4, true, [139, 105, 30]);
  payItems.forEach((pi, idx) => {
    const py = payBoxTop + 28 + idx * 13;
    const amtW = measurePdfTextWidth(pi.amt, 8.2, true);
    const lblLines = wrapPdfTextByWidth(pi.label, leftSummaryW - 28 - amtW, 8.2, false);
    pdf.text(lblLines[0] || pi.label, innerLeft + 10, py, 8.2, false, [38, 52, 73]);
    pdf.text(pi.amt, innerLeft + leftSummaryW - 10, py, 8.2, true, [23, 18, 15], 'right');
  });

  // Right Box: Totals Breakdown Table
  const sumX = innerLeft + leftSummaryW + 14;
  const sumW = innerW - leftSummaryW - 14;
  let sy = y;
  const drawTotalRow = (
    label: string,
    val: string,
    opts: {
      bold?: boolean;
      bg?: [number, number, number];
      fg?: [number, number, number];
      valFg?: [number, number, number];
      tall?: boolean;
    } = {}
  ) => {
    const { bold = false, bg, fg = [23, 18, 15], valFg = fg, tall = false } = opts;
    const rh = tall ? 25 : 20.5;
    if (bg) {
      pdf.setFill(bg[0], bg[1], bg[2]);
    } else {
      pdf.setFill(255, 255, 255);
    }
    pdf.setStroke(bg && bg[0] === 23 ? 23 : 223, bg && bg[0] === 23 ? 18 : 211, bg && bg[0] === 23 ? 15 : 186);
    pdf.setLineWidth(0.6);
    pdf.fillAndStrokeRect(sumX, sy, sumW, rh);
    const baseline = sy + (tall ? 15.8 : 13.3);
    pdf.text(label, sumX + 10, baseline, tall ? 9.5 : 8.5, bold, fg);
    pdf.text(val, sumX + sumW - 10, baseline, tall ? 10 : 8.5, bold, valFg, 'right');
    sy += rh;
  };

  drawTotalRow((order as any).pricesIncludeGst && !totals.isNoGst ? 'Food Subtotal (excl. GST)' : 'Food Subtotal', fmtInrAscii(totals.subtotal), { bold: false });
  if (totals.discount > 0) {
    drawTotalRow('Less Discount', `- ${fmtInrAscii(totals.discount)}`, {
      bold: true,
      valFg: [4, 120, 87],
    });
  }
  drawTotalRow('Taxable Value', fmtInrAscii(totals.taxableAmount), {
    bold: true,
    bg: [250, 247, 242],
  });
  if (totals.isNoGst) {
    drawTotalRow('GST (Bill of Supply - 0%)', 'Rs. 0.00');
  } else {
    drawTotalRow(`CGST (${totals.halfGstPct.toFixed(1)}%)`, fmtInrAscii(totals.cgst));
    drawTotalRow(`SGST (${totals.halfGstPct.toFixed(1)}%)`, fmtInrAscii(totals.sgst));
  }
  if (totals.advanceApplied > 0) {
    drawTotalRow('Less Advance Deposit', `- ${fmtInrAscii(totals.advanceApplied)}`, {
      bold: true,
      valFg: [4, 120, 87],
    });
  }
  drawTotalRow('GRAND TOTAL', fmtInrAscii(totals.grandTotal), {
    bold: true,
    bg: [23, 18, 15],
    fg: [245, 216, 138],
    tall: true,
  });
  if (totals.balanceDue > 0) {
    drawTotalRow('Balance Due', fmtInrAscii(totals.balanceDue), {
      bold: true,
      bg: [254, 242, 242],
      fg: [185, 28, 28],
    });
  }

  // --- 5. Footer (Cleanly positioned inside the invoice sheet right below Summary) ---
  const footerY = Math.max(payBoxTop + payBoxH, sy) + 22;
  pdf.setStroke(212, 197, 170);
  pdf.setLineWidth(0.75);
  pdf.setDash(3, 2);
  pdf.line(innerLeft, footerY, innerRight, footerY);
  pdf.setDash(0, 0);

  const sigCenterX = innerRight - 72;
  pdf.text(`For ${hotel.name}`, sigCenterX, footerY + 15, 8.2, true, [23, 18, 15], 'center');

  pdf.text(`Thank you for dining with ${hotel.name}!`, innerLeft, footerY + 38, 8.5, true, [23, 18, 15]);
  pdf.text(
    `This is a computer-generated Food & Beverage ${
      totals.isNoGst ? 'Bill of Supply' : 'GST Tax Invoice'
    }. E. & O.E.${(order as any).pricesIncludeGst && !totals.isNoGst ? ' Item prices are inclusive of GST.' : ''}`,
    innerLeft,
    footerY + 49,
    7.5,
    false,
    [107, 91, 71]
  );

  pdf.setStroke(23, 18, 15);
  pdf.setLineWidth(0.8);
  pdf.line(innerRight - 144, footerY + 38, innerRight, footerY + 38);
  pdf.text('Authorised Signatory', sigCenterX, footerY + 49, 8, true, [23, 18, 15], 'center');

  const sheetBottom = footerY + 66;

  // Outer gold frame around the full invoice sheet on single-page invoices (matches Print Preview)
  if (!multiPage) {
    pdf.setStroke(196, 154, 58);
    pdf.setLineWidth(1.2);
    pdf.strokeRect(sheetLeft, sheetTop, sheetW, sheetBottom - sheetTop);
  }

  return pdf.buildBytes();
}

/**
 * Downloads the A4 Food Invoice directly as a real `.pdf` file (embedding the hotel logo if available).
 */
export async function downloadPosA4InvoicePdf(
  order: PosOrderRecord,
  hotel: PosA4HotelInfo,
  options: PosA4InvoiceOptions = {}
): Promise<void> {
  if (resolveInvoiceDesign(hotel.design) !== 'classic') {
    // Other bill designs are HTML pages: open the print view, where "Save as PDF" gives the same bill.
    openPrintWindow(buildPosA4InvoiceHtml(order, hotel, options));
    showToast('Choose "Save as PDF" in the print window to download this bill.', 'info');
    return;
  }
  try {
    const logoJpeg = await loadLogoAsPdfJpeg(hotel.logoUrl, { keepAspect: hotel.headerLayout === 'split' });
    const bytes = buildPosA4InvoicePdfBytes(order, hotel, {
      ...options,
      logoJpeg,
    });
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = `Food-Invoice-${order.orderNumber || order.id}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(`Downloaded ${safeName}`, 'success');
  } catch (err) {
    console.error('POS A4 PDF download failed, falling back to print:', err);
    printPosA4Invoice(order, hotel, options);
  }
}
