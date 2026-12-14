import {
  EmailDetailRow,
  escHtml,
  fmtInr,
  renderSummaryTable,
  wrapEmailShell,
} from './email.templates.shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

// 10. New Staff Login Credentials Email (To New Staff Member)
export function getStaffLoginCredentialsEmail(data: {
  hotelName: string;
  staffName: string;
  role: string;
  department?: string;
  shift?: string;
  joiningDate?: string;
  loginUrl?: string;
  username: string;
  password: string;
}): { subject: string; text: string; html: string } {
  const portalUrl = data.loginUrl || 'https://directstay.online/admin';
  const subject = `Welcome to ${data.hotelName} Team — Staff Portal Access`;
  const text = `Hello ${data.staffName},\n\nWelcome to ${data.hotelName}! Your Hotel PMS Staff account has been created.\n\nRole: ${data.role}${data.department ? ` (${data.department})` : ''}\nShift: ${data.shift || 'Assigned by Manager'}\nPortal URL: ${portalUrl}\nUsername: ${data.username}\nPassword: ${data.password}\n\nPlease keep your login details confidential.`;

  const rows: EmailDetailRow[] = [
    {
      label: 'Role / Department',
      value: `${data.role}${data.department ? ` (${data.department})` : ''}`,
    },
    { label: 'Assigned Shift', value: data.shift || 'Morning Shift' },
  ];
  if (data.joiningDate) {
    rows.push({ label: 'Joining Date', value: data.joiningDate });
  }
  rows.push({ label: 'Username', value: data.username, mono: true });
  rows.push({ label: 'Temporary Password', value: data.password, mono: true, valueColor: '#8E6B29' });

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: 'Team Onboarding & Portal Access',
    bodyHtml: `
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Welcome aboard, ${escHtml(data.staffName)}</h2>
      <p style="color:#475569;">Your staff workspace for <strong style="color:#1E293B;">${escHtml(data.hotelName)}</strong> on DirectStay Cloud PMS has been provisioned.</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable(rows)}
      </div>
      <div style="text-align:center;margin:22px 0 6px;">
        <a class="ds-cta" href="${escHtml(portalUrl)}" style="background:#2C5263;background-image:linear-gradient(135deg,#346377 0%,#264857 100%);color:#FFFFFF;padding:12px 26px;border-radius:9px;text-decoration:none;font-weight:600;font-size:13.5px;display:inline-block;">
          Sign In to Staff Portal →
        </a>
      </div>
    `,
  });
  return { subject, text, html };
}

// 11. Monthly Salary Payslip Email (To Staff Member)
export function getStaffSalaryPayslipEmail(data: {
  hotelName: string;
  staffName: string;
  role: string;
  month: string;
  baseSalary?: number;
  allowances?: number;
  deductions?: number;
  netAmount: number;
  paymentMethod: string;
  paidDate?: string;
}): { subject: string; text: string; html: string } {
  const subject = `Monthly Salary Statement (${data.month}) — ${data.hotelName}`;
  const text = `Hello ${data.staffName},\n\nYour salary for ${data.month} has been disbursed by ${data.hotelName}.\n\nRole: ${data.role}\n${data.baseSalary !== undefined ? `Base Pay: ${fmtInr(data.baseSalary)}\n` : ''}${Number(data.allowances || 0) > 0 ? `Bonus / Allowances: +${fmtInr(data.allowances)}\n` : ''}${Number(data.deductions || 0) > 0 ? `Deductions: -${fmtInr(data.deductions)}\n` : ''}Net Salary Paid: ${fmtInr(data.netAmount)}\nPayment Mode: ${data.paymentMethod}\nPaid On: ${data.paidDate || getTodayIst()}\n\nThank you for your hard work!`;

  const rows: EmailDetailRow[] = [{ label: 'Pay Period', value: data.month }];
  if (data.baseSalary !== undefined) {
    rows.push({ label: 'Base Salary', value: fmtInr(data.baseSalary) });
  }
  if (Number(data.allowances || 0) > 0) {
    rows.push({
      label: 'Allowances / Bonus',
      value: `+${fmtInr(data.allowances)}`,
      labelColor: '#15803D',
      valueColor: '#15803D',
    });
  }
  if (Number(data.deductions || 0) > 0) {
    rows.push({
      label: 'Deductions / Advances',
      value: `-${fmtInr(data.deductions)}`,
      labelColor: '#B91C1C',
      valueColor: '#B91C1C',
    });
  }
  rows.push({
    label: 'Net Salary Disbursed',
    value: fmtInr(data.netAmount),
    labelColor: '#0F172A',
    valueColor: '#15803D',
    boldLabel: true,
    large: true,
    topBorder: true,
  });
  rows.push({ label: 'Payment Mode', value: data.paymentMethod });
  rows.push({ label: 'Disbursement Date', value: data.paidDate || getTodayIst() });

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: `Official Salary Statement — ${data.month}`,
    bodyHtml: `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:11px 15px;margin-bottom:16px;color:#166534;font-weight:600;font-size:13px;">
        ✓ &nbsp;Salary Disbursed for ${escHtml(data.month)}
      </div>
      <p style="margin-top:0;color:#1E293B;">Dear <strong>${escHtml(data.staffName)}</strong> <span style="color:#64748B;">(${escHtml(data.role)})</span>,</p>
      <p style="color:#475569;">Your monthly compensation statement has been processed. Below is the breakdown for your records:</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable(rows)}
      </div>
    `,
  });
  return { subject, text, html };
}

// 12. Daily Night Audit / Shift Closing Summary Email (To Hotel Owner / GM)
export function getDailyNightAuditSummaryEmail(data: {
  hotelName: string;
  date: string;
  closedBy: string;
  occupancyPct?: number;
  occupiedRooms?: number;
  totalRooms?: number;
  openingCash: number;
  roomCashIn: number;
  posCashIn: number;
  cashExpensesOut: number;
  expectedClosing: number;
  physicalCounted: number;
  discrepancy: number;
  upiCollected?: number;
  cardCollected?: number;
  pendingDues?: number;
  status: string;
}): { subject: string; text: string; html: string } {
  const isBalanced = Number(data.discrepancy || 0) === 0;
  const subject = `Daily Night Audit & Shift Summary (${data.date}) — ${data.hotelName}`;
  const text = `Daily Shift / Night Audit Summary for ${data.hotelName} (${data.date}):\nClosed By: ${data.closedBy}\nStatus: ${data.status}\n${data.occupancyPct !== undefined ? `Occupancy: ${data.occupancyPct}% (${data.occupiedRooms || 0}/${data.totalRooms || 0} rooms)\n` : ''}Opening Cash: ${fmtInr(data.openingCash)}\nRoom Cash In: ${fmtInr(data.roomCashIn)}\nPOS Cash In: ${fmtInr(data.posCashIn)}\nCash Expenses Out: ${fmtInr(data.cashExpensesOut)}\nExpected Closing Cash: ${fmtInr(data.expectedClosing)}\nPhysical Cash Counted: ${fmtInr(data.physicalCounted)}\nCash Variance: ${fmtInr(data.discrepancy)}\n${data.upiCollected !== undefined ? `UPI / Online: ${fmtInr(data.upiCollected)}\n` : ''}${data.cardCollected !== undefined ? `Card Swipe: ${fmtInr(data.cardCollected)}\n` : ''}${data.pendingDues !== undefined ? `Open Folio Pending Dues: ${fmtInr(data.pendingDues)}\n` : ''}`;

  const rows: EmailDetailRow[] = [];
  if (data.occupancyPct !== undefined) {
    rows.push({
      label: 'Occupancy',
      value: `${data.occupancyPct}% (${data.occupiedRooms || 0}/${data.totalRooms || 0} Rooms)`,
    });
  }
  rows.push({ label: 'Opening Cash Float', value: fmtInr(data.openingCash) });
  rows.push({
    label: 'Room Cash Collected',
    value: `+${fmtInr(data.roomCashIn)}`,
    labelColor: '#15803D',
    valueColor: '#15803D',
  });
  rows.push({
    label: 'POS / Food Cash Collected',
    value: `+${fmtInr(data.posCashIn)}`,
    labelColor: '#15803D',
    valueColor: '#15803D',
  });
  rows.push({
    label: 'Cash Expenses / Outflows',
    value: `-${fmtInr(data.cashExpensesOut)}`,
    labelColor: '#B91C1C',
    valueColor: '#B91C1C',
  });
  rows.push({
    label: 'Expected Closing Cash',
    value: fmtInr(data.expectedClosing),
    labelColor: '#0F172A',
    boldLabel: true,
    topBorder: true,
  });
  rows.push({
    label: 'Physical Cash Counted',
    value: fmtInr(data.physicalCounted),
    labelColor: '#0F172A',
    boldLabel: true,
  });
  rows.push({
    label: 'Variance / Discrepancy',
    value: fmtInr(data.discrepancy),
    labelColor: isBalanced ? '#15803D' : '#B91C1C',
    valueColor: isBalanced ? '#15803D' : '#B91C1C',
    boldLabel: true,
  });
  if (Number(data.upiCollected || 0) > 0) {
    rows.push({ label: 'UPI / Online Collections', value: fmtInr(data.upiCollected) });
  }
  if (Number(data.cardCollected || 0) > 0) {
    rows.push({ label: 'Card Collections', value: fmtInr(data.cardCollected) });
  }
  if (Number(data.pendingDues || 0) > 0) {
    rows.push({
      label: 'Open Guest Folio Dues',
      value: fmtInr(data.pendingDues),
      labelColor: '#B45309',
      valueColor: '#B45309',
    });
  }

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: `Daily Night Audit — ${data.date}`,
    bodyHtml: `
      <div style="background:${isBalanced ? '#F0FDF4' : '#FFFBEB'};border:1px solid ${isBalanced ? '#BBF7D0' : '#FDE68A'};border-radius:10px;padding:11px 15px;margin-bottom:16px;color:${isBalanced ? '#166534' : '#92400E'};font-weight:600;font-size:13px;">
        ${isBalanced ? '✓ &nbsp;Shift Cash Balanced' : `Cash Discrepancy Noted (${fmtInr(data.discrepancy)})`} &nbsp;•&nbsp; Closed by ${escHtml(data.closedBy)}
      </div>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:14px 0;">
        ${renderSummaryTable(rows)}
      </div>
    `,
  });
  return { subject, text, html };
}

// 12B. Scheduled Daily Sales Report Email (Authoritative Backend Summary To Hotel Admin / Owner)
export function getDailySalesReportEmail(data: {
  hotelName: string;
  date: string;
  scheduledTimeLabel?: string;
  triggerSource?: 'scheduled' | 'manual';
  occupancyPct?: number;
  occupiedRooms?: number;
  totalRooms?: number;
  roomRevenue: number;
  foodRevenue: number;
  otherRevenue: number;
  totalBilling: number;
  cashCollected: number;
  upiCollected: number;
  cardCollected: number;
  totalCollected: number;
  pendingDues: number;
  cashExpensesOut: number;
  cashHandovers: number;
  openingCash: number;
  expectedClosingCash: number;
  activeStaysCount?: number;
}): { subject: string; text: string; html: string } {
  const scheduleTag = data.scheduledTimeLabel ? ` (${data.scheduledTimeLabel} IST)` : '';
  const subject = `Daily Sales Report (${data.date}) — ${data.hotelName}`;
  const text = [
    `Daily Sales Report — ${data.hotelName} (${data.date})${scheduleTag}`,
    data.occupancyPct !== undefined
      ? `Occupancy: ${data.occupancyPct}% (${data.occupiedRooms || 0}/${data.totalRooms || 0} rooms)`
      : null,
    `Room Revenue: ${fmtInr(data.roomRevenue)}`,
    `Food / POS Revenue: ${fmtInr(data.foodRevenue)}`,
    `Other Services Revenue: ${fmtInr(data.otherRevenue)}`,
    `Total Day Billing: ${fmtInr(data.totalBilling)}`,
    `--- Collections ---`,
    `Cash Collected: ${fmtInr(data.cashCollected)}`,
    `UPI / Online Collected: ${fmtInr(data.upiCollected)}`,
    `Card / Bank Collected: ${fmtInr(data.cardCollected)}`,
    `Total Payment Received: ${fmtInr(data.totalCollected)}`,
    `Pending Balance Due: ${fmtInr(data.pendingDues)}`,
    `--- Cash Drawer ---`,
    `Opening Cash: ${fmtInr(data.openingCash)}`,
    `Cash Expenses Out: ${fmtInr(data.cashExpensesOut)}`,
    `Cash Handovers: ${fmtInr(data.cashHandovers)}`,
    `Expected Closing Cash: ${fmtInr(data.expectedClosingCash)}`,
    ``,
    `The full guest-wise Daily Collection Sheet is attached as a CSV file (opens in Excel).`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const salesRows: EmailDetailRow[] = [];
  if (data.occupancyPct !== undefined) {
    salesRows.push({
      label: 'Property Occupancy',
      value: `${data.occupancyPct}% (${data.occupiedRooms || 0} / ${data.totalRooms || 0} Rooms)`,
    });
  }
  salesRows.push({ label: 'Room Sales / Tariff', value: fmtInr(data.roomRevenue) });
  salesRows.push({ label: 'Food & Restaurant POS Sales', value: fmtInr(data.foodRevenue) });
  if (Number(data.otherRevenue || 0) > 0) {
    salesRows.push({ label: 'Other Services (Water / Laundry / Misc)', value: fmtInr(data.otherRevenue) });
  }
  salesRows.push({
    label: 'Total Day Sales / Billing',
    value: fmtInr(data.totalBilling),
    labelColor: '#0F172A',
    valueColor: '#2C5263',
    boldLabel: true,
    topBorder: true,
  });

  const collectionRows: EmailDetailRow[] = [
    {
      label: 'Cash Received',
      value: fmtInr(data.cashCollected),
      valueColor: '#15803D',
    },
    {
      label: 'UPI / Digital Received',
      value: fmtInr(data.upiCollected),
      valueColor: '#15803D',
    },
    {
      label: 'Card / Bank Received',
      value: fmtInr(data.cardCollected),
      valueColor: '#15803D',
    },
    {
      label: 'Total Payment Collected',
      value: fmtInr(data.totalCollected),
      labelColor: '#0F172A',
      valueColor: '#15803D',
      boldLabel: true,
      topBorder: true,
    },
    {
      label: 'Pending Balance Due',
      value: fmtInr(data.pendingDues),
      labelColor: data.pendingDues > 0 ? '#B45309' : '#475569',
      valueColor: data.pendingDues > 0 ? '#B45309' : '#475569',
      boldLabel: data.pendingDues > 0,
    },
  ];

  const cashDrawerRows: EmailDetailRow[] = [
    { label: 'Opening Cash Balance', value: fmtInr(data.openingCash) },
    { label: 'Cash Collections (+)', value: `+${fmtInr(data.cashCollected)}`, valueColor: '#15803D' },
    { label: 'Cash Expenses (-)', value: `-${fmtInr(data.cashExpensesOut)}`, valueColor: '#B91C1C' },
    ...(Number(data.cashHandovers || 0) > 0
      ? [{ label: 'Cash Handovers (-)', value: `-${fmtInr(data.cashHandovers)}`, valueColor: '#B91C1C' }]
      : []),
    {
      label: 'Expected Closing Cash',
      value: fmtInr(data.expectedClosingCash),
      labelColor: '#0F172A',
      valueColor: '#0F172A',
      boldLabel: true,
      topBorder: true,
    },
  ];

  const html = wrapEmailShell({
    brandTitle: data.hotelName,
    brandSubtitle: `Daily Sales Report — ${data.date}`,
    bodyHtml: `
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #C6A15B;border-radius:10px;padding:12px 16px;margin-bottom:16px;color:#334155;font-size:13px;">
        <strong style="color:#0F172A;">${data.triggerSource === 'manual' ? 'Manual Sales Report Dispatch' : 'Automated Daily Sales Report'}</strong>
        &nbsp;•&nbsp; Business Date: <strong>${escHtml(data.date)}</strong>${data.scheduledTimeLabel ? ` &nbsp;•&nbsp; Scheduled: <strong>${escHtml(data.scheduledTimeLabel)} IST</strong>` : ''}
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;">
        <tr>
          <td width="50%" style="padding-right:6px;">
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 16px;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#64748B;font-weight:600;">Total Day Sales</div>
              <div style="font-size:22px;font-weight:700;color:#2C5263;margin-top:4px;">${fmtInr(data.totalBilling)}</div>
            </div>
          </td>
          <td width="50%" style="padding-left:6px;">
            <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;padding:14px 16px;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#166534;font-weight:600;">Total Collected</div>
              <div style="font-size:22px;font-weight:700;color:#15803D;margin-top:4px;">${fmtInr(data.totalCollected)}</div>
            </div>
          </td>
        </tr>
      </table>

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.7px;color:#64748B;font-weight:700;margin:14px 0 6px 2px;">Sales &amp; Occupancy Breakdown</div>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 18px;margin-bottom:14px;">
        ${renderSummaryTable(salesRows)}
      </div>

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.7px;color:#64748B;font-weight:700;margin:14px 0 6px 2px;">Payment Collections &amp; Receivables</div>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 18px;margin-bottom:14px;">
        ${renderSummaryTable(collectionRows)}
      </div>

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.7px;color:#64748B;font-weight:700;margin:14px 0 6px 2px;">Front Desk Cash Drawer</div>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 18px;margin-bottom:14px;">
        ${renderSummaryTable(cashDrawerRows)}
      </div>

      <p style="font-size:12px;color:#64748B;margin:14px 0 0 0;line-height:1.5;">
        You can update the daily delivery time or recipient email anytime from <strong>Configuration &rarr; Master Property Setup</strong> in DirectStay PMS.
      </p>
    `,
  });
  return { subject, text, html };
}

// 13. SaaS Renewal Payment Receipt & Tax Invoice Email (To Hotel Owner)
export function getSaaSRenewalReceiptEmail(data: {
  hotelName: string;
  ownerName: string;
  invoiceNumber: string;
  packageName: string;
  validFrom: string;
  validUntil: string;
  baseAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  paymentMethod: string;
  transactionReference: string;
}): { subject: string; text: string; html: string } {
  const subject = `DirectStay SaaS Renewal Receipt ${data.invoiceNumber} — ${data.hotelName}`;
  const text = `Hello ${data.ownerName},\n\nThank you! Your DirectStay PMS subscription renewal payment for "${data.hotelName}" has been approved.\n\nReceipt / Invoice #: ${data.invoiceNumber}\nPlan: ${data.packageName}\nValidity: ${data.validFrom} to ${data.validUntil}\nBase Plan Amount: ${fmtInr(data.baseAmount)}\nCGST: ${fmtInr(data.cgstAmount)} | SGST: ${fmtInr(data.sgstAmount)}\nTotal Paid: ${fmtInr(data.totalAmount)}\nPayment Mode: ${data.paymentMethod} (Ref: ${data.transactionReference})\n\nYour property portal is active without interruption.`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Official SaaS Payment Receipt',
    bodyHtml: `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:12px 15px;margin-bottom:18px;color:#166534;font-weight:600;font-size:13px;">
        ✓ &nbsp;Subscription Renewed — Active through ${escHtml(data.validUntil)}
      </div>
      <p style="margin-top:0;font-size:15px;color:#1E293B;">Dear <strong>${escHtml(data.ownerName)}</strong>,</p>
      <p style="color:#475569;">Thank you for continuing with DirectStay Cloud PMS for <strong style="color:#1E293B;">${escHtml(data.hotelName)}</strong>. Here is your official renewal receipt:</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable([
          { label: 'Receipt / Invoice #', value: data.invoiceNumber, mono: true },
          { label: 'Subscription Plan', value: data.packageName },
          { label: 'Validity Period', value: `${data.validFrom} → ${data.validUntil}` },
          { label: 'Base Plan Amount', value: fmtInr(data.baseAmount) },
          { label: 'CGST + SGST', value: fmtInr(Number(data.cgstAmount || 0) + Number(data.sgstAmount || 0)) },
          {
            label: 'Total Settled',
            value: fmtInr(data.totalAmount),
            labelColor: '#0F172A',
            valueColor: '#15803D',
            boldLabel: true,
            large: true,
            topBorder: true,
          },
          { label: 'Payment Mode', value: data.paymentMethod },
          { label: 'Reference / UTR', value: data.transactionReference, mono: true },
        ])}
      </div>
    `,
  });
  return { subject, text, html };
}

// 14. Password Reset 6-Digit Email OTP (Web Login + Mobile Admin App)
export function getPasswordResetOtpEmail(data: {
  displayName: string;
  username: string;
  otp: string;
  expiresInMinutes?: number;
  portalLabel?: string;
}): { subject: string; text: string; html: string } {
  const mins = data.expiresInMinutes || 10;
  const subject = `DirectStay PMS Password Verification Code: ${data.otp}`;
  const text = `Hello ${data.displayName},\n\nWe received a request to reset the password for your DirectStay PMS account (${data.username}).\n\nYour 6-Digit Verification OTP: ${data.otp}\nValid for: ${mins} minutes\n\nIf you did not request a password reset, please ignore this email — your account remains secure.`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Account Security Verification',
    bodyHtml: `
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Hello ${escHtml(data.displayName)},</h2>
      <p style="color:#475569;">We received a password reset request for your DirectStay account (<strong style="color:#1E293B;word-break:break-all;">${escHtml(data.username)}</strong>${data.portalLabel ? ` — ${escHtml(data.portalLabel)}` : ''}).</p>
      <div class="ds-box" style="background:#F8FAFC;border:1.5px dashed #C6A15B;border-radius:14px;padding:22px 16px;margin:20px 0;text-align:center;">
        <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:1.3px;font-weight:600;margin-bottom:8px;">One-Time Verification Code</div>
        <div class="ds-otp" style="font-size:32px;font-weight:800;letter-spacing:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0F172A;word-break:break-all;">${escHtml(data.otp)}</div>
        <div style="font-size:12px;color:#8E6B29;margin-top:10px;font-weight:600;">Expires in ${mins} minutes &nbsp;•&nbsp; Never share this code with anyone</div>
      </div>
      <p style="font-size:13px;color:#64748B;margin-bottom:4px;">Enter this code on the DirectStay Web Portal or Admin App to set a new password. If you didn’t request this change, you can safely ignore this message.</p>
    `,
  });
  return { subject, text, html };
}
