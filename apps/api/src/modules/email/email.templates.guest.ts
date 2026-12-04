import {
  EmailDetailRow,
  escHtml,
  fmtInr,
  renderSummaryTable,
  wrapEmailShell,
} from './email.templates.shared';

export function getGuestTaxInvoiceEmail(invoice: {
  hotelName: string;
  hotelGstin?: string;
  hotelAddress?: string;
  hotelPhone?: string;
  guestName: string;
  invoiceNumber: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  tariffAmount: number;
  foodCharges?: number;
  otherCharges?: number;
  discount?: number;
  cgst: number;
  sgst: number;
  totalAmount: number;
  amountPaid?: number;
  balanceDue?: number;
  isWithoutGst?: boolean;
  paymentMode: string;
  invoiceTitle?: string;
}): { subject: string; text: string; html: string } {
  const isNoGst = Boolean(invoice.isWithoutGst || (Number(invoice.cgst || 0) <= 0 && Number(invoice.sgst || 0) <= 0));
  const docLabel = invoice.invoiceTitle || (isNoGst ? 'Bill of Supply' : 'Official Tax Invoice');
  const paidAmt = invoice.amountPaid !== undefined ? Number(invoice.amountPaid) : Number(invoice.totalAmount || 0);
  const dueAmt = invoice.balanceDue !== undefined ? Number(invoice.balanceDue) : Math.max(0, Number(invoice.totalAmount || 0) - paidAmt);

  const subject = `${docLabel} ${invoice.invoiceNumber} — ${invoice.hotelName}`;
  const text = `Hello ${invoice.guestName},\n\nThank you for staying at ${invoice.hotelName}.\nYour ${docLabel} ${invoice.invoiceNumber} for Room ${invoice.roomNumber} has been generated.\nStay Dates: ${invoice.checkInDate} to ${invoice.checkOutDate}\nRoom & Stay Charges: ${fmtInr(invoice.tariffAmount)}${Number(invoice.foodCharges || 0) > 0 ? `\nFood & Beverage: ${fmtInr(invoice.foodCharges)}` : ''}${Number(invoice.otherCharges || 0) > 0 ? `\nOther Services: ${fmtInr(invoice.otherCharges)}` : ''}${Number(invoice.discount || 0) > 0 ? `\nDiscount: -${fmtInr(invoice.discount)}` : ''}${!isNoGst ? `\nCGST: ${fmtInr(invoice.cgst)} | SGST: ${fmtInr(invoice.sgst)}` : '\nTax: ₹0.00 (Bill of Supply)'}\nGrand Total: ${fmtInr(invoice.totalAmount)}\nAmount Paid: ${fmtInr(paidAmt)}${dueAmt > 0 ? `\nBalance Due: ${fmtInr(dueAmt)}` : '\nStatus: Paid in Full'}\nPayment Mode: ${invoice.paymentMode}\n\nWe look forward to welcoming you again!`;

  const rows: EmailDetailRow[] = [
    { label: 'Allocated Room(s)', value: `Room ${invoice.roomNumber}` },
    { label: 'Stay Period', value: `${invoice.checkInDate} → ${invoice.checkOutDate}` },
  ];
  if (Number(invoice.tariffAmount || 0) > 0) {
    rows.push({ label: 'Room & Stay Charges', value: fmtInr(invoice.tariffAmount) });
  }
  if (Number(invoice.foodCharges || 0) > 0) {
    rows.push({ label: 'Food & Restaurant (Pre-Tax)', value: fmtInr(invoice.foodCharges) });
  }
  if (Number(invoice.otherCharges || 0) > 0) {
    rows.push({ label: 'Other Guest Services', value: fmtInr(invoice.otherCharges) });
  }
  if (Number(invoice.discount || 0) > 0) {
    rows.push({
      label: 'Less Discount',
      value: `-${fmtInr(invoice.discount)}`,
      labelColor: '#15803D',
      valueColor: '#15803D',
    });
  }
  if (!isNoGst) {
    rows.push({ label: 'CGST', value: fmtInr(invoice.cgst) });
    rows.push({ label: 'SGST', value: fmtInr(invoice.sgst) });
  } else {
    rows.push({ label: 'Tax (0% Bill of Supply)', value: '₹0.00' });
  }
  rows.push({
    label: 'Grand Total',
    value: fmtInr(invoice.totalAmount),
    labelColor: '#0F172A',
    valueColor: '#0F172A',
    boldLabel: true,
    large: true,
    topBorder: true,
  });
  rows.push({
    label: 'Amount Paid',
    value: fmtInr(paidAmt),
    labelColor: '#15803D',
    valueColor: '#15803D',
    boldLabel: true,
  });
  if (dueAmt > 0) {
    rows.push({
      label: 'Balance Due',
      value: fmtInr(dueAmt),
      labelColor: '#B91C1C',
      valueColor: '#B91C1C',
      boldLabel: true,
    });
  }
  rows.push({ label: 'Payment Mode', value: invoice.paymentMode, small: true });

  const html = wrapEmailShell({
    brandTitle: invoice.hotelName,
    brandSubtitle: docLabel,
    bodyHtml: `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;table-layout:fixed;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 15px;margin-bottom:18px;border-collapse:separate;">
        <tr>
          <td class="ds-split-cell" style="width:55%;vertical-align:top;word-break:break-word;">
            <div style="font-size:10.5px;color:#64748B;text-transform:uppercase;letter-spacing:0.6px;font-weight:600;">Invoice Number</div>
            <div style="font-size:15px;font-weight:700;color:#0F172A;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin-top:2px;word-break:break-all;">${escHtml(invoice.invoiceNumber)}</div>
          </td>
          <td class="ds-split-cell" style="width:45%;vertical-align:top;text-align:right;word-break:break-word;">
            ${
              invoice.hotelGstin && !isNoGst
                ? `<div style="font-size:10.5px;color:#64748B;text-transform:uppercase;letter-spacing:0.6px;font-weight:600;">Hotel GSTIN</div><div style="font-size:12.5px;font-weight:700;color:#1E293B;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin-top:2px;word-break:break-all;">${escHtml(invoice.hotelGstin)}</div>`
                : `<div style="font-size:11px;font-weight:600;color:#8E6B29;margin-top:4px;">${isNoGst ? 'Non-GST Bill of Supply' : ''}</div>`
            }
          </td>
        </tr>
      </table>
      <p style="margin:0 0 6px;font-size:15px;color:#1E293B;">Dear <strong>${escHtml(invoice.guestName)}</strong>,</p>
      <p style="margin:0 0 16px;font-size:13.5px;color:#475569;">Thank you for choosing <strong style="color:#1E293B;">${escHtml(invoice.hotelName)}</strong>. Please find your official stay invoice summary below:</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin-bottom:8px;">
        ${renderSummaryTable(rows)}
      </div>
    `,
    footerHtml: `${escHtml(invoice.hotelAddress || invoice.hotelName)}${invoice.hotelPhone ? ` &nbsp;•&nbsp; Front Desk: <strong style="color:#334155;">${escHtml(invoice.hotelPhone)}</strong>` : ''}`,
  });
  return { subject, text, html };
}

// 7. Guest Booking Confirmation / Updated / Cancelled Email (To Guest)
export function getGuestBookingConfirmationEmail(data: {
  hotelName: string;
  hotelPhone?: string;
  hotelAddress?: string;
  eventType: string;
  bookingId: string;
  guestName: string;
  roomNumber?: string;
  roomType?: string;
  checkInDate: string;
  checkOutDate?: string;
  nights?: number;
  totalAmount?: number;
  advanceAmount?: number;
  pendingAmount?: number;
  status?: string;
  cancellationReason?: string;
}): { subject: string; text: string; html: string } {
  const isCancelled = data.eventType === 'booking_cancelled';
  const eventLabel = isCancelled
    ? 'Booking Cancellation'
    : data.eventType === 'booking_updated'
    ? 'Booking Updated'
    : data.eventType === 'checkin_confirmation'
    ? 'Check-In Confirmation'
    : 'Booking Confirmation';

  const subject = `${data.hotelName} — ${eventLabel} (#${data.bookingId})`;
  const text = [
    `Hello ${data.guestName},`,
    ``,
    `Your reservation details with ${data.hotelName} (${eventLabel}):`,
    `• Booking ID: ${data.bookingId}`,
    `• Room: ${data.roomNumber || 'Assigned at Check-In'}${data.roomType ? ` (${data.roomType})` : ''}`,
    `• Check-In: ${data.checkInDate || 'TBD'}`,
    `• Check-Out: ${data.checkOutDate || 'Open Stay'}${data.nights ? ` (${data.nights} night(s))` : ''}`,
    `• Total Amount: ${fmtInr(data.totalAmount)}`,
    `• Advance / Paid: ${fmtInr(data.advanceAmount)}`,
    `• Pending Balance: ${fmtInr(data.pendingAmount)}`,
    data.status ? `• Status: ${data.status}` : '',
    data.cancellationReason ? `• Cancellation Note: ${data.cancellationReason}` : '',
    ``,
    `Thank you for choosing ${data.hotelName}.`,
  ]
    .filter(Boolean)
    .join('\n');

  const badgeBg = isCancelled ? '#FEF2F2' : '#F0FDF4';
  const badgeBorder = isCancelled ? '#FECACA' : '#BBF7D0';
  const badgeColor = isCancelled ? '#991B1B' : '#166534';

  const rows: EmailDetailRow[] = [
    { label: 'Booking ID', value: `#${data.bookingId}`, mono: true },
    {
      label: 'Room / Category',
      value: `${data.roomNumber || 'Assigned at Check-In'}${data.roomType ? ` (${data.roomType})` : ''}`,
    },
    { label: 'Check-In', value: data.checkInDate || 'TBD' },
    {
      label: 'Check-Out',
      value: `${data.checkOutDate || 'Open Stay'}${data.nights ? ` (${data.nights}N)` : ''}`,
    },
    { label: 'Estimated Stay Total', value: fmtInr(data.totalAmount), topBorder: true },
    {
      label: 'Advance Paid',
      value: fmtInr(data.advanceAmount),
      labelColor: '#15803D',
      valueColor: '#15803D',
    },
    {
      label: 'Balance at Property',
      value: fmtInr(data.pendingAmount),
      labelColor: '#B45309',
      valueColor: '#B45309',
    },
  ];
  if (data.cancellationReason) {
    rows.push({
      label: 'Cancellation Note',
      value: data.cancellationReason,
      labelColor: '#991B1B',
      valueColor: '#991B1B',
    });
  }

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: eventLabel,
    bodyHtml: `
      <div style="background:${badgeBg};border:1px solid ${badgeBorder};border-radius:10px;padding:11px 15px;margin-bottom:18px;color:${badgeColor};font-weight:600;font-size:13px;word-break:break-word;">
        ${isCancelled ? '✕ &nbsp;Reservation Cancelled' : `✓ &nbsp;${escHtml(eventLabel)} — Ref #${escHtml(data.bookingId)}`}
      </div>
      <p style="margin-top:0;font-size:15px;color:#1E293B;">Dear <strong>${escHtml(data.guestName)}</strong>,</p>
      <p style="color:#475569;">${isCancelled ? 'As requested, your reservation has been cancelled. Details are recorded below for your reference:' : 'We are delighted to confirm your upcoming stay reservation details below:'}</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable(rows)}
      </div>
      <p style="font-size:13.5px;color:#64748B;margin-bottom:4px;">We look forward to welcoming you warmly at <strong style="color:#1E293B;">${escHtml(data.hotelName)}</strong>.</p>
    `,
    footerHtml: `${escHtml(data.hotelAddress || data.hotelName)}${data.hotelPhone ? ` &nbsp;•&nbsp; Front Desk: <strong style="color:#334155;">${escHtml(data.hotelPhone)}</strong>` : ''}`,
  });
  return { subject, text, html };
}

// 8. Guest Check-In Welcome & WiFi Access Email (To Guest)
export function getGuestCheckInWelcomeEmail(data: {
  hotelName: string;
  hotelPhone?: string;
  hotelAddress?: string;
  guestName: string;
  roomNumber: string;
  roomType?: string;
  checkInDate: string;
  checkOutDate?: string;
  checkOutTime?: string;
  wifiName?: string;
  wifiPassword?: string;
  roomServiceExt?: string;
}): { subject: string; text: string; html: string } {
  const subject = `Welcome to ${data.hotelName} — Room ${data.roomNumber} Check-In & WiFi Details`;
  const text = `Hello ${data.guestName},\n\nWarm welcome to ${data.hotelName}!\nYou have been checked into Room ${data.roomNumber}${data.roomType ? ` (${data.roomType})` : ''}.\nCheck-In: ${data.checkInDate}${data.checkOutDate ? ` | Expected Check-Out: ${data.checkOutDate} (${data.checkOutTime || '11:00 AM'})` : ''}\n${data.wifiName ? `WiFi Network: ${data.wifiName}\nWiFi Password: ${data.wifiPassword || 'Ask Front Desk'}\n` : 'WiFi Password: Available at Reception / Room Directory\n'}Room Service & Front Desk: ${data.hotelPhone || data.roomServiceExt || 'Dial 0 / Reception'}\n\nHave a wonderful and comfortable stay!`;

  const rows: EmailDetailRow[] = [
    {
      label: 'Allocated Room',
      value: `Room ${data.roomNumber}${data.roomType ? ` (${data.roomType})` : ''}`,
    },
    { label: 'Check-In Date', value: data.checkInDate },
  ];
  if (data.checkOutDate) {
    rows.push({
      label: 'Check-Out',
      value: `${data.checkOutDate} (${data.checkOutTime || '11:00 AM'})`,
    });
  }
  rows.push({
    label: 'WiFi Network',
    value: data.wifiName || `${data.hotelName} Guest WiFi`,
  });
  rows.push({
    label: 'WiFi Passkey',
    value: data.wifiPassword || 'Available at Front Desk',
    mono: true,
    valueColor: '#8E6B29',
  });
  rows.push({
    label: 'Front Desk / In-Room Dining',
    value: data.roomServiceExt || data.hotelPhone || 'Dial 0 (Reception)',
  });

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: 'Guest Welcome & Stay Concierge',
    bodyHtml: `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:11px 15px;margin-bottom:18px;color:#166534;font-weight:600;font-size:13px;">
        ✓ &nbsp;Checked In Comfortably — Room ${escHtml(data.roomNumber)}
      </div>
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Warm Welcome, ${escHtml(data.guestName)}!</h2>
      <p style="color:#475569;">We are delighted to host you at <strong style="color:#1E293B;">${escHtml(data.hotelName)}</strong>. Here are your room access and guest convenience details:</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable(rows)}
      </div>
      <p style="font-size:13.5px;color:#64748B;margin-bottom:4px;">Should you need room dining, laundry assistance, or travel support, our Front Desk is at your service around the clock.</p>
    `,
    footerHtml: `${escHtml(data.hotelAddress || data.hotelName)}${data.hotelPhone ? ` &nbsp;•&nbsp; Reception: <strong style="color:#334155;">${escHtml(data.hotelPhone)}</strong>` : ''}`,
  });
  return { subject, text, html };
}

// 9. Guest Checkout Thank You & Review Request Email (To Guest)
export function getGuestCheckoutThankYouEmail(data: {
  hotelName: string;
  hotelPhone?: string;
  hotelAddress?: string;
  guestName: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  invoiceNumber?: string;
  totalAmount?: number;
  reviewUrl?: string;
}): { subject: string; text: string; html: string } {
  const subject = `Thank You for Staying at ${data.hotelName} — Safe Travels`;
  const text = `Hello ${data.guestName},\n\nThank you for choosing ${data.hotelName} (Room ${data.roomNumber}, ${data.checkInDate} to ${data.checkOutDate}).\n${data.invoiceNumber ? `Invoice Ref: ${data.invoiceNumber} | Total: ${fmtInr(data.totalAmount)}\n` : ''}We hope you had a memorable stay! Your feedback helps us serve you even better.${data.reviewUrl ? `\nShare a quick review: ${data.reviewUrl}` : ''}\n\nSafe travels & we look forward to welcoming you again soon!`;

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: 'Thank You & Safe Travels',
    bodyHtml: `
      <h2 style="margin-top:0;font-size:19px;color:#1E293B;font-weight:600;line-height:1.35;">Thank You, ${escHtml(data.guestName)}</h2>
      <p style="color:#475569;">It was a pleasure hosting you at <strong style="color:#1E293B;">${escHtml(data.hotelName)}</strong>. We hope your stay in <strong style="color:#1E293B;">Room ${escHtml(data.roomNumber)}</strong> (${escHtml(data.checkInDate)} → ${escHtml(data.checkOutDate)}) was peaceful and memorable.</p>
      ${
        data.invoiceNumber
          ? `<div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:13px 16px;margin:16px 0;font-size:13px;color:#475569;word-break:break-word;">
              <strong style="color:#1E293B;">Stay Reference:</strong> Invoice <code style="background:#EEF2F6;padding:2px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0F172A;word-break:break-all;">${escHtml(data.invoiceNumber)}</code>${data.totalAmount !== undefined ? ` &nbsp;•&nbsp; Settled Total: <strong style="color:#1E293B;">${fmtInr(data.totalAmount)}</strong>` : ''}
            </div>`
          : ''
      }
      <p style="color:#475569;">Your feedback helps our hospitality team continue delivering calm, thoughtful care.</p>
      ${
        data.reviewUrl
          ? `<div style="text-align:center;margin:22px 0 12px;">
              <a class="ds-cta" href="${escHtml(data.reviewUrl)}" style="background:#B99142;background-image:linear-gradient(135deg,#C6A15B 0%,#A98236 100%);color:#FFFFFF;padding:12px 26px;border-radius:9px;text-decoration:none;font-weight:600;font-size:13.5px;display:inline-block;">
                ★ &nbsp;Share Your Stay Experience
              </a>
            </div>`
          : ''
      }
      <p style="font-size:13px;color:#64748B;margin-bottom:4px;">Wishing you smooth, pleasant travels ahead. We look forward to welcoming you again.</p>
    `,
    footerHtml: `${escHtml(data.hotelAddress || data.hotelName)}${data.hotelPhone ? ` &nbsp;•&nbsp; Front Desk: <strong style="color:#334155;">${escHtml(data.hotelPhone)}</strong>` : ''}`,
  });
  return { subject, text, html };
}

