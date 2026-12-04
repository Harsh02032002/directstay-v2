import {
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  escHtml,
  renderSummaryTable,
  wrapEmailShell,
} from './email.templates.shared';

// 1. SuperAdmin New Hotel Onboarding Alert (To SuperAdmin)
export function getSuperAdminOnboardingAlertEmail(hotel: {
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  city?: string;
  roomsCount?: number;
  planName?: string;
  superAdminUrl?: string;
}): { subject: string; text: string; html: string } {
  const portalUrl = hotel.superAdminUrl || 'https://directstay.online/superadmin';
  const subject = `New Hotel Onboarding Request — ${hotel.name} (${hotel.city || 'India'})`;
  const text = `New hotel registration received on DirectStay PMS:\n\nHotel: ${hotel.name}\nOwner/GM: ${hotel.ownerName}\nPhone: ${hotel.phone}\nEmail: ${hotel.email}\nCity: ${hotel.city || 'India'}\nRooms: ${hotel.roomsCount || 10}\nPlan: ${hotel.planName || 'Trial'}\n\nApprove in SuperAdmin Hub: ${portalUrl}`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'SuperAdmin Onboarding Alert',
    bodyHtml: `
      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:12px 15px;margin-bottom:18px;color:#92400E;font-weight:600;font-size:13px;line-height:1.45;">
        Action Required: New hotel property application is awaiting verification.
      </div>
      <p style="margin-top:0;color:#475569;">A new hospitality property has submitted an onboarding application on DirectStay Cloud PMS:</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        ${renderSummaryTable([
          { label: 'Hotel Name', value: hotel.name },
          { label: 'Owner / GM', value: hotel.ownerName },
          { label: 'Phone', value: hotel.phone },
          { label: 'Email', value: hotel.email },
          { label: 'City / Location', value: hotel.city || 'India' },
          { label: 'Rooms Count', value: String(hotel.roomsCount || 10) },
          { label: 'Selected Plan', value: hotel.planName || 'Trial', valueColor: '#15803D' },
        ])}
      </div>
      <div style="text-align:center;margin:22px 0 8px;">
        <a class="ds-cta" href="${escHtml(portalUrl)}" style="background:#2C5263;background-image:linear-gradient(135deg,#346377 0%,#264857 100%);color:#FFFFFF;padding:12px 26px;border-radius:9px;text-decoration:none;font-weight:600;font-size:13.5px;display:inline-block;letter-spacing:0.2px;">
          Review &amp; Approve in SuperAdmin →
        </a>
      </div>
    `,
  });
  return { subject, text, html };
}

// 2. New Hotel Onboarding Welcome Email (To Hotel Owner)
export function getHotelOnboardingEmail(hotel: {
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  city?: string;
  roomsCount?: number;
  planName?: string;
}): { subject: string; text: string; html: string } {
  const subject = `Welcome to DirectStay PMS — Onboarding Received (${hotel.name})`;
  const text = `Hello ${hotel.ownerName},\n\nThank you for onboarding ${hotel.name} with DirectStay Luxury Cloud PMS.\nYour property profile is currently being initialized by our onboarding desk.\nWe will notify you as soon as your hotel management dashboard is approved and active.\n\nSupport: ${SUPPORT_EMAIL} | WhatsApp: ${SUPPORT_WHATSAPP}`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Cloud Hospitality Partner Onboarding',
    bodyHtml: `
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Dear ${escHtml(hotel.ownerName)},</h2>
      <p style="color:#475569;">Thank you for partnering with DirectStay. Your property onboarding details for <strong style="color:#1E293B;">${escHtml(hotel.name)}</strong> have been received safely.</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:18px 0;">
        <div style="margin:0 0 10px 0;font-size:11px;color:#8E6B29;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;">Property Summary</div>
        ${renderSummaryTable([
          { label: 'Hotel Name', value: hotel.name },
          { label: 'Owner / GM', value: hotel.ownerName },
          { label: 'Registered Phone', value: hotel.phone },
          { label: 'Registered Email', value: hotel.email },
          { label: 'Location', value: hotel.city || 'India' },
          { label: 'Room Inventory', value: `${String(hotel.roomsCount || 10)} Rooms` },
          { label: 'Application Status', value: 'Pending Verification', valueColor: '#B45309' },
        ])}
      </div>
      <p style="font-size:13.5px;color:#475569;margin-bottom:4px;">Our onboarding specialists are configuring your workspace. You will receive your portal credentials shortly once activation is complete.</p>
    `,
  });
  return { subject, text, html };
}

// 3. Hotel Profile Approved / Activated Email (To Hotel Owner with Credentials)
export function getHotelProfileActivatedEmail(hotel: {
  name: string;
  ownerName: string;
  loginUrl: string;
  username: string;
  temporaryPasscode?: string;
  planName?: string;
}): { subject: string; text: string; html: string } {
  const passLine = hotel.temporaryPasscode
    ? hotel.temporaryPasscode
    : 'Your registered password (use Forgot Password OTP on login screen anytime)';
  const subject = `Your DirectStay PMS Portal is Live — ${hotel.name}`;
  const text = `Hello ${hotel.ownerName},\n\nYour hotel property profile for "${hotel.name}" has been approved and activated!\n\nAdmin Portal URL: ${hotel.loginUrl}\nUsername: ${hotel.username}\nPassword: ${passLine}\nActive Plan: ${hotel.planName || 'DirectStay SaaS Plan'}\n\nSupport: ${SUPPORT_EMAIL} | WhatsApp: ${SUPPORT_WHATSAPP}`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Property Workspace Activated',
    bodyHtml: `
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:12px 15px;margin-bottom:18px;color:#166534;font-size:13px;font-weight:600;">
        ✓ &nbsp;Property Profile Verified &amp; Cloud PMS Active
      </div>
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Welcome to DirectStay, ${escHtml(hotel.ownerName)}!</h2>
      <p style="color:#475569;">We are pleased to share that <strong style="color:#1E293B;">${escHtml(hotel.name)}</strong> is now active. Your Front Desk, GST Billing, POS, Housekeeping, and Financial Analytics modules are ready to use.</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:18px 0;">
        <div style="margin:0 0 10px 0;font-size:11px;color:#8E6B29;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;">Admin Portal Credentials</div>
        <p style="margin:7px 0;font-size:13.5px;color:#475569;word-break:break-word;overflow-wrap:anywhere;">
          <strong style="color:#1E293B;">Portal URL:</strong> &nbsp;<a href="${escHtml(hotel.loginUrl)}" style="color:#2C5263;font-weight:600;word-break:break-all;">${escHtml(hotel.loginUrl)}</a>
        </p>
        <p style="margin:7px 0;font-size:13.5px;color:#475569;word-break:break-word;overflow-wrap:anywhere;">
          <strong style="color:#1E293B;">Username:</strong> &nbsp;<code style="background:#EEF2F6;border:1px solid #DCE3EC;padding:3px 8px;border-radius:6px;font-weight:600;color:#0F172A;word-break:break-all;">${escHtml(hotel.username)}</code>
        </p>
        <p style="margin:7px 0;font-size:13.5px;color:#475569;word-break:break-word;overflow-wrap:anywhere;">
          <strong style="color:#1E293B;">Passcode:</strong> &nbsp;<code style="background:#FFFBEB;border:1px solid #FDE68A;padding:3px 8px;border-radius:6px;font-weight:600;color:#92400E;word-break:break-all;">${escHtml(passLine)}</code>
        </p>
        <p style="margin:7px 0 0;font-size:13.5px;color:#475569;">
          <strong style="color:#1E293B;">Active Plan:</strong> &nbsp;<span style="font-weight:600;color:#15803D;">${escHtml(hotel.planName || 'DirectStay SaaS Plan')}</span>
        </p>
      </div>
      <div style="text-align:center;margin:22px 0 6px;">
        <a class="ds-cta" href="${escHtml(hotel.loginUrl)}" style="background:#2C5263;background-image:linear-gradient(135deg,#346377 0%,#264857 100%);color:#FFFFFF;padding:12px 28px;border-radius:9px;text-decoration:none;font-weight:600;font-size:14px;display:inline-block;letter-spacing:0.2px;">
          Open Hotel PMS Dashboard →
        </a>
      </div>
    `,
  });
  return { subject, text, html };
}

// 4. Free Trial Expiry Warning Email (To Hotel Owner)
export function getTrialExpiryWarningEmail(hotel: {
  name: string;
  ownerName: string;
  daysRemaining: number;
  renewalUrl: string;
}): { subject: string; text: string; html: string } {
  const days = Math.max(0, Number(hotel.daysRemaining) || 0);
  const subject = `Renewal Reminder: Free Trial for ${hotel.name} Ends in ${days} Day(s)`;
  const text = `Hello ${hotel.ownerName},\n\nYour free trial for "${hotel.name}" on DirectStay PMS will expire in ${days} day(s).\nTo maintain uninterrupted reservation sync, GST billing, and check-in operations, please renew your plan.\n\nRenew Now: ${hotel.renewalUrl}\nWhatsApp Support: ${SUPPORT_WHATSAPP}`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Subscription Renewal Notice',
    bodyHtml: `
      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:12px 15px;margin-bottom:18px;color:#92400E;font-size:13px;font-weight:600;">
        Subscription Reminder: Your trial concludes in ${days} day(s).
      </div>
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Dear ${escHtml(hotel.ownerName)},</h2>
      <p style="color:#475569;">Your complimentary trial for <strong style="color:#1E293B;">${escHtml(hotel.name)}</strong> is ending in <strong style="color:#1E293B;">${days} day(s)</strong>. All guest folios, bookings, GST invoices, and financial ledgers remain safely preserved.</p>
      <div class="ds-box" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin:16px 0;">
        <div style="margin:0 0 8px 0;font-size:11px;color:#8E6B29;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;">Available Annual Plans</div>
        <ul style="margin:0;padding-left:18px;font-size:13.5px;color:#475569;line-height:1.75;">
          <li><strong style="color:#1E293B;">Full PMS:</strong> ₹5,999/yr — Unlimited Rooms &amp; GST Billing</li>
          <li><strong style="color:#1E293B;">PMS + Channel Starter:</strong> ₹12,999/yr — Full PMS + OTA Sync</li>
          <li><strong style="color:#1E293B;">Growth Suite:</strong> ₹14,999/yr — Full PMS + Complete OTA Suite</li>
        </ul>
      </div>
      <div style="text-align:center;margin:22px 0 6px;">
        <a class="ds-cta" href="${escHtml(hotel.renewalUrl)}" style="background:#B99142;background-image:linear-gradient(135deg,#C6A15B 0%,#A98236 100%);color:#FFFFFF;padding:12px 28px;border-radius:9px;text-decoration:none;font-weight:600;font-size:14px;display:inline-block;">
          Renew Subscription Now →
        </a>
      </div>
    `,
  });
  return { subject, text, html };
}

// 5. Subscription Expired Notice Email (To Hotel Owner)
export function getSubscriptionExpiredEmail(hotel: {
  name: string;
  ownerName: string;
  renewalUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = `DirectStay PMS Subscription Ended — Renewal Required (${hotel.name})`;
  const text = `Hello ${hotel.ownerName},\n\nThe PMS subscription for "${hotel.name}" has expired.\nYour guest records, invoices, and room registry are 100% safely archived. Renew via UPI/Card/Bank to instantly reactivate.\n\nRenew: ${hotel.renewalUrl}\nWhatsApp Support: ${SUPPORT_WHATSAPP}`;

  const html = wrapEmailShell({
    brandTitle: 'DirectStay. PMS',
    brandSubtitle: 'Subscription Status Notice',
    bodyHtml: `
      <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;padding:12px 15px;margin-bottom:18px;color:#991B1B;font-size:13px;font-weight:600;">
        Membership Expired — Instant Reactivation Available
      </div>
      <h2 style="margin-top:0;font-size:18px;color:#1E293B;font-weight:600;line-height:1.35;">Dear ${escHtml(hotel.ownerName)},</h2>
      <p style="color:#475569;">The subscription period for <strong style="color:#1E293B;">${escHtml(hotel.name)}</strong> has ended. All historical bookings, invoices, and guest folios remain completely safe in cloud storage.</p>
      <p style="color:#475569;">Complete your renewal below to restore immediate desk access for your team:</p>
      <div style="text-align:center;margin:22px 0 6px;">
        <a class="ds-cta" href="${escHtml(hotel.renewalUrl)}" style="background:#2C5263;background-image:linear-gradient(135deg,#346377 0%,#264857 100%);color:#FFFFFF;padding:12px 28px;border-radius:9px;text-decoration:none;font-weight:600;font-size:14px;display:inline-block;">
          Reactivate via UPI / Card / Bank →
        </a>
      </div>
    `,
  });
  return { subject, text, html };
}

// 6. Guest Tax Invoice / Bill of Supply Email (To Guest)
