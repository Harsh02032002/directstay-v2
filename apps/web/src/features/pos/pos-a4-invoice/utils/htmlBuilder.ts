import type { PosOrderRecord } from '@directstay/shared/types/hub';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { amountToIndianWords, r2 } from '@directstay/shared/billing/billCalculator';
import {
  type PosA4HotelInfo,
  type PosA4InvoiceOptions,
  escHtml,
  fmtInr,
  resolvePosInvoiceCustomerDetails,
  resolveItemCategory,
  computeDisplayTaxBreakdown,
} from './helpers';
import { buildPosA4InvoiceStyles } from './htmlStyles';
import { renderInvoiceDoc, resolveInvoiceDesign } from '@directstay/shared/print/invoiceDesigns';
import { posOrderToDesignDoc } from './designDoc';

/**
 * The hotel's own food bill header (opt-in per hotel): GSTIN top-right, logo left, name + tagline centre,
 * address / phone / website / email bottom-left, State Code / SAC / FSSAI bottom-right. No outlet band.
 */
function buildSplitFoodHeaderHtml(hotel: PosA4HotelInfo, orderNumber: string, docTitle: string, isNoGst: boolean): string {
  const left = [
    hotel.address ? `<div>${escHtml(hotel.address)}</div>` : '',
    hotel.phone ? `<div>Phone No. :- ${escHtml(hotel.phone)}</div>` : '',
    hotel.website ? `<div>Website :- ${escHtml(hotel.website)}</div>` : '',
    hotel.email ? `<div>Email :- ${escHtml(hotel.email)}</div>` : '',
  ].join('');
  const right = [
    hotel.stateCode ? `<div>State Code :- ${escHtml(hotel.stateCode)}</div>` : '',
    hotel.foodSacCode ? `<div>SAC Code :- ${escHtml(hotel.foodSacCode)}</div>` : '',
    hotel.fssai ? `<div>FSSAI Lic. No. :- ${escHtml(hotel.fssai)}</div>` : '',
  ].join('');
  return `
    <div class="split-header">
      ${hotel.gstin && !isNoGst ? `<div class="split-gst">GSTIN :- ${escHtml(hotel.gstin)}</div>` : ''}
      <div class="split-row">
        <div class="split-logo">${
          hotel.logoUrl ? `<img src="${escHtml(hotel.logoUrl)}" alt="${escHtml(hotel.name)} Logo" />` : ''
        }</div>
        <div class="split-center">
          <div class="split-name">${escHtml(hotel.name.toUpperCase())}</div>
          ${hotel.tagline ? `<div class="split-tag">${escHtml(hotel.tagline)}</div>` : ''}
        </div>
        <div class="split-logo"></div>
      </div>
      <div class="split-bottom">
        <div class="split-left">${left}</div>
        <div class="split-right">${right}</div>
      </div>
    </div>
    <div class="split-title">
      <span class="split-title-text">${escHtml(docTitle)}</span>
      <span class="split-title-no">${escHtml(orderNumber)}</span>
    </div>`;
}
/**
 * Generates a complete, self-contained A4 Food Tax Invoice / Bill of Supply HTML document.
 * Uses the exact same invoice number (`order.orderNumber`) and stored GST calculations as thermal receipts.
 */
export function buildPosA4InvoiceHtml(
  order: PosOrderRecord,
  hotel: PosA4HotelInfo,
  options: PosA4InvoiceOptions = {}
): string {
  const design = resolveInvoiceDesign(hotel.design);
  if (design !== 'classic') return renderInvoiceDoc(posOrderToDesignDoc(order, hotel, options), design);
  const cust = resolvePosInvoiceCustomerDetails(order, options.linkedBooking);
  const totals = computeDisplayTaxBreakdown(
    order,
    options.configuredFnbGst ?? hotel.foodGstRate ?? 5
  );

  const docTitle = totals.isNoGst
    ? 'BILL OF SUPPLY (FOOD & BEVERAGE)'
    : cust.gstin
    ? 'B2B TAX INVOICE — FOOD & BEVERAGE'
    : 'TAX INVOICE — FOOD & BEVERAGE';

  const contactBits = [
    hotel.phone ? `Phone: ${escHtml(hotel.phone)}` : '',
    hotel.email ? `Email: ${escHtml(hotel.email)}` : '',
    hotel.website ? `Web: ${escHtml(hotel.website)}` : '',
    hotel.fssai ? `<strong>FSSAI Lic. No.: ${escHtml(hotel.fssai)}</strong>` : '',
  ].filter(Boolean);

  // Only include non-empty optional customer detail rows
  const customerDetailRows: Array<{ label: string; value: string; mono?: boolean }> = [];
  if (cust.name) customerDetailRows.push({ label: 'Customer Name', value: cust.name });
  if (cust.phone) customerDetailRows.push({ label: 'Contact / Mobile', value: cust.phone, mono: true });
  if (cust.companyName) customerDetailRows.push({ label: 'Company Name', value: cust.companyName });
  if (cust.gstin && !totals.isNoGst) customerDetailRows.push({ label: 'Customer GSTIN', value: cust.gstin, mono: true });
  if (cust.address) customerDetailRows.push({ label: 'Address', value: cust.address });
  if (cust.tourNo) customerDetailRows.push({ label: 'Tour No.', value: cust.tourNo, mono: true });
  if (cust.nationality) customerDetailRows.push({ label: 'Nationality', value: cust.nationality });

  const orderMetaRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Invoice / Bill No.', value: order.orderNumber, mono: true },
    { label: 'Invoice Date & Time', value: order.dateTime || '-', mono: true },
    { label: 'Order Mode', value: order.orderType || 'Dine In' },
  ];
  if (cust.roomNumber) {
    orderMetaRows.push({
      label: 'Room / Booking',
      value: `Room ${cust.roomNumber}${cust.bookingNo ? ` (${cust.bookingNo})` : ''}`,
    });
  } else if (order.tableNumber) {
    orderMetaRows.push({
      label: 'Table No.',
      value: `${order.tableNumber}${order.pax ? ` (${order.pax} Pax)` : ''}`,
    });
  }
  if (order.waiterName) {
    orderMetaRows.push({ label: 'Served By', value: order.waiterName });
  }
  orderMetaRows.push({ label: 'Settlement Status', value: order.paymentStatus || 'Paid' });

  const itemRowsHtml = order.items
    .map((it, idx) => {
      const cleanName = cleanOrderItemBaseName(it.name, it.variant);
      const cat = resolveItemCategory(it, options.menuItems);
      const lineTotal = r2((Number(it.qty) || 0) * (Number(it.price) || 0));
      return `
        <tr>
          <td class="num center">${idx + 1}</td>
          <td>
            <div class="item-name">${escHtml(cleanName)}${
              it.variant ? ` <span class="badge">${escHtml(it.variant)}</span>` : ''
            }</div>
            ${cat ? `<div class="item-meta">Category: ${escHtml(cat)}</div>` : ''}
            ${
              it.addons && it.addons.length > 0
                ? `<div class="item-meta">Add-ons: ${escHtml(it.addons.join(', '))}</div>`
                : ''
            }
          </td>
          <td class="center mono">996331</td>
          <td class="center mono">${it.qty}</td>
          <td class="right mono">${fmtInr(it.price)}</td>
          <td class="right mono bold">${fmtInr(lineTotal)}</td>
        </tr>`;
    })
    .join('');

  const packagingRowHtml =
    totals.packaging > 0
      ? `
        <tr>
          <td class="num center">${order.items.length + 1}</td>
          <td><div class="item-name">Packaging &amp; Container Charges</div></td>
          <td class="center mono">996331</td>
          <td class="center mono">1</td>
          <td class="right mono">${fmtInr(totals.packaging)}</td>
          <td class="right mono bold">${fmtInr(totals.packaging)}</td>
        </tr>`
      : '';

  const paymentsListHtml =
    Array.isArray(order.payments) && order.payments.length > 0
      ? order.payments
          .map(
            (p) => `
              <div class="pay-row">
                <span>${escHtml(p.method)}${p.reference ? ` (Ref: ${escHtml(p.reference)})` : ''}</span>
                <span class="mono bold">${fmtInr(p.amount)}</span>
              </div>`
          )
          .join('')
      : totals.amountPaid > 0
      ? `<div class="pay-row">
           <span>${escHtml(order.paymentMethod || 'Cash')}</span>
           <span class="mono bold">${fmtInr(totals.amountPaid)}</span>
         </div>`
      : `<div class="pay-row">
           <span>${escHtml(order.paymentMethod || 'Pending Settlement')}</span>
           <span class="mono bold" style="color:#b91c1c;">${fmtInr(0)} (Due: ${fmtInr(totals.balanceDue)})</span>
         </div>`;

  const words = amountToIndianWords(totals.grandTotal);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Food Invoice ${escHtml(order.orderNumber)} — ${escHtml(hotel.name)}</title>
  <style>
${buildPosA4InvoiceStyles(customerDetailRows.length > 0)}
</head>
<body>
  <div class="sheet">
    ${hotel.headerLayout === 'split' ? buildSplitFoodHeaderHtml(hotel, order.orderNumber, docTitle, totals.isNoGst) : `<div class="header">
      <div class="brand-left">
        ${
          hotel.logoUrl
            ? `<img class="hotel-logo" src="${escHtml(hotel.logoUrl)}" alt="${escHtml(hotel.name)} Logo" />`
            : ''
        }
        <div>
          <h1 class="hotel-name">${escHtml(hotel.name)}</h1>
          ${
            hotel.outletName && hotel.outletName.toLowerCase() !== hotel.name.toLowerCase()
              ? `<div class="outlet-sub">${escHtml(hotel.outletName)}</div>`
              : ''
          }
          <div class="hotel-meta">
            ${hotel.address ? `<div>${escHtml(hotel.address)}</div>` : ''}
            ${contactBits.length > 0 ? `<div>${contactBits.join(' &nbsp;•&nbsp; ')}</div>` : ''}
          </div>
        </div>
      </div>
      <div class="doc-badge-box">
        <div class="doc-title">${escHtml(docTitle)}</div>
        <div class="inv-num-hero">${escHtml(order.orderNumber)}</div>
        ${hotel.gstin && !totals.isNoGst ? `<div class="gstin-pill">GSTIN: ${escHtml(hotel.gstin)}</div>` : ''}
      </div>
    </div>`}

    <div class="body">
      <div class="info-grid">
        ${
          customerDetailRows.length > 0
            ? `<div class="info-card">
                <h4>Billed To (Customer Details)</h4>
                <table class="kv-tbl">
                  ${customerDetailRows
                    .map(
                      (r) =>
                        `<tr><td class="kv-lbl">${escHtml(r.label)}</td><td class="kv-val ${
                          r.mono ? 'mono' : ''
                        }">${escHtml(r.value)}</td></tr>`
                    )
                    .join('')}
                </table>
              </div>`
            : ''
        }
        <div class="info-card">
          <h4>Invoice &amp; Order Details</h4>
          <table class="kv-tbl">
            ${orderMetaRows
              .map(
                (r) =>
                  `<tr><td class="kv-lbl">${escHtml(r.label)}</td><td class="kv-val ${
                    r.mono ? 'mono' : ''
                  }">${escHtml(r.value)}</td></tr>`
              )
              .join('')}
          </table>
        </div>
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th class="center" style="width:36px;">#</th>
            <th>Item Description</th>
            <th class="center" style="width:68px;">SAC</th>
            <th class="center" style="width:48px;">Qty</th>
            <th class="right" style="width:88px;">Rate</th>
            <th class="right" style="width:98px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
          ${packagingRowHtml}
        </tbody>
      </table>

      <div class="summary-grid">
        <div>
          <div class="words-box">
            <div class="words-label">Amount Chargeable (In Words)</div>
            <div class="words-text">${escHtml(words)}</div>
          </div>
          <div class="pay-box">
            <div class="words-label">Payment &amp; Settlement Trail</div>
            ${paymentsListHtml}
          </div>
        </div>

        <table class="totals-tbl">
          <tr>
            <td>Food Subtotal${(order as any).pricesIncludeGst && !totals.isNoGst ? ' (excl. GST)' : ''}</td>
            <td class="right mono bold">${fmtInr(totals.subtotal)}</td>
          </tr>
          ${
            totals.discount > 0
              ? `<tr>
                  <td>Less Discount${
                    order.discountMeta?.reason ? ` (${escHtml(order.discountMeta.reason)})` : ''
                  }</td>
                  <td class="right mono bold" style="color:#047857;">- ${fmtInr(totals.discount)}</td>
                </tr>`
              : ''
          }
          <tr>
            <td>Taxable Value</td>
            <td class="right mono bold">${fmtInr(totals.taxableAmount)}</td>
          </tr>
          ${
            totals.isNoGst
              ? `<tr>
                  <td>GST (Bill of Supply — 0%)</td>
                  <td class="right mono">₹0.00</td>
                </tr>`
              : `<tr>
                  <td>CGST (${totals.halfGstPct.toFixed(1)}%)</td>
                  <td class="right mono">${fmtInr(totals.cgst)}</td>
                </tr>
                <tr>
                  <td>SGST (${totals.halfGstPct.toFixed(1)}%)</td>
                  <td class="right mono">${fmtInr(totals.sgst)}</td>
                </tr>`
          }
          ${
            totals.advanceApplied > 0
              ? `<tr>
                  <td>Less Advance Deposit</td>
                  <td class="right mono bold" style="color:#047857;">- ${fmtInr(totals.advanceApplied)}</td>
                </tr>`
              : ''
          }
          <tr class="grand">
            <td>GRAND TOTAL</td>
            <td class="right mono">${fmtInr(totals.grandTotal)}</td>
          </tr>
          ${
            totals.balanceDue > 0
              ? `<tr class="due">
                  <td>Balance Due</td>
                  <td class="right mono">${fmtInr(totals.balanceDue)}</td>
                </tr>`
              : ''
          }
        </table>
      </div>

      <div class="footer">
        <div>
          <div class="bold" style="color:#17120F;">Thank you for dining with ${escHtml(hotel.name)}!</div>
          <div>This is a computer-generated Food &amp; Beverage ${
            totals.isNoGst ? 'Bill of Supply' : 'GST Tax Invoice'
          }. E. &amp; O.E.</div>
          ${
            (order as any).pricesIncludeGst && !totals.isNoGst
              ? '<div class="bold" style="color:#17120F;">Item prices are inclusive of GST.</div>'
              : ''
          }
        </div>
        <div class="sig-box">
          <div>For <strong>${escHtml(hotel.name)}</strong></div>
          <div class="sig-line">Authorised Signatory</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Prints the A4 Food Invoice inside an isolated offscreen iframe so the POS screen is never printed.
 * Thermal printing remains 100% separate and untouched.
 */
export function printPosA4Invoice(
  order: PosOrderRecord,
  hotel: PosA4HotelInfo,
  options: PosA4InvoiceOptions = {}
): void {
  const html = buildPosA4InvoiceHtml(order, hotel, options);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    const w = window.open('', '_blank', 'width=900,height=1100');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => {
        try {
          w.focus();
          w.print();
        } catch {
          // ignore
        }
      }, 300);
    }
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      } catch {
        // ignore
      }
    }, 1500);
  };

  setTimeout(triggerPrint, 300);
}
