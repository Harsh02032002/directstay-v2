// HTTP routes of the "email" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { getHotelOnboardingEmail, getHotelProfileActivatedEmail, getTrialExpiryWarningEmail, getSubscriptionExpiredEmail, getGuestTaxInvoiceEmail, getGuestCheckInWelcomeEmail, getGuestCheckoutThankYouEmail, getStaffLoginCredentialsEmail, getStaffSalaryPayslipEmail, getDailyNightAuditSummaryEmail, getSaaSRenewalReceiptEmail } from "./email.service";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerEmailRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { dispatchEmailNotification, emailDispatchHistory, getEmailProviderConfig, isCallerAuthorizedForHotel, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 9080
  app.get("/api/email/logs", (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required to view email logs.",
      });
    }

    const reqHotelId = String(req.query.hotelId || req.headers["x-target-hotel-id"] || "").trim();
    if (reqHotelId && !isCallerAuthorizedForHotel(caller, reqHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot view email logs for hotel "${reqHotelId}".`,
      });
    }

    const effectiveHotelFilter =
      caller.isSuperAdmin || caller.role === "SuperAdmin"
        ? reqHotelId
        : caller.hotelId;

    const filteredLogs = effectiveHotelFilter
      ? emailDispatchHistory.filter((e) => e.hotelId === effectiveHotelFilter)
      : emailDispatchHistory;

    return res.json({
      success: true,
      provider: getEmailProviderConfig().provider,
      configured: getEmailProviderConfig().configured,
      count: filteredLogs.length,
      logs: filteredLogs,
    });
  });
    // ---- moved from legacy/server.ts line 9116
  // Dedicated Hostinger SMTP Dispatch Endpoints for DirectStay Workflows
  app.post("/api/email/dispatch-invoice", async (req, res) => {
    try {
      const {
        hotelName,
        hotelGstin,
        hotelAddress,
        hotelPhone,
        guestName,
        invoiceNumber,
        roomNumber,
        checkInDate,
        checkOutDate,
        tariffAmount,
        foodCharges,
        otherCharges,
        discount,
        cgst,
        sgst,
        totalAmount,
        amountPaid,
        balanceDue,
        isWithoutGst,
        invoiceTitle,
        paymentMode,
        recipientEmail,
        forceResend,
      } = req.body || {};

      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: "Recipient email is required" });
      }

      const emailPayload = getGuestTaxInvoiceEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        hotelGstin: hotelGstin || "",
        hotelAddress: hotelAddress || "",
        hotelPhone: hotelPhone || "+91 7978563771",
        guestName: guestName || "Valued Guest",
        invoiceNumber: invoiceNumber || `INV-${Date.now()}`,
        roomNumber: String(roomNumber || "101"),
        checkInDate: checkInDate || new Date().toISOString().split("T")[0],
        checkOutDate: checkOutDate || new Date().toISOString().split("T")[0],
        tariffAmount: Number(tariffAmount || 0),
        foodCharges: foodCharges !== undefined ? Number(foodCharges) : undefined,
        otherCharges: otherCharges !== undefined ? Number(otherCharges) : undefined,
        discount: discount !== undefined ? Number(discount) : undefined,
        cgst: Number(cgst || 0),
        sgst: Number(sgst || 0),
        totalAmount: Number(totalAmount || 0),
        amountPaid: amountPaid !== undefined ? Number(amountPaid) : undefined,
        balanceDue: balanceDue !== undefined ? Number(balanceDue) : undefined,
        isWithoutGst: Boolean(isWithoutGst),
        invoiceTitle: invoiceTitle ? String(invoiceTitle) : undefined,
        paymentMode: paymentMode || "Cash / UPI",
      });

      const result = await dispatchEmailNotification({
        eventType: "guest_invoice",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `invoice:${invoiceNumber}:${cleanEmail}`,
        forceResend: Boolean(forceResend),
      });

      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9189
  app.post("/api/email/onboard-hotel", async (req, res) => {
    try {
      const { name, ownerName, phone, email, city, roomsCount } = req.body || {};
      const cleanEmail = String(email || "").trim();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: "Email is required" });
      }
      const emailPayload = getHotelOnboardingEmail({
        name: name || "DirectStay Hotel",
        ownerName: ownerName || "Hotel Owner",
        phone: phone || "+91 7978563771",
        email: cleanEmail,
        city: city || "India",
        roomsCount: roomsCount || 10,
      });

      const result = await dispatchEmailNotification({
        eventType: "hotel_onboarding",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        forceResend: true,
      });

      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9220
  app.post("/api/email/activate-hotel", async (req, res) => {
    try {
      const { name, ownerName, loginUrl, username, temporaryPasscode, planName, recipientEmail } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: "Recipient email is required" });
      }
      const emailPayload = getHotelProfileActivatedEmail({
        name: name || "DirectStay Hotel",
        ownerName: ownerName || "Hotel Owner",
        loginUrl: loginUrl || "https://directstay.online/admin",
        username: username || "hoteladmin",
        temporaryPasscode: temporaryPasscode || undefined,
        planName: planName || "DirectStay SaaS Plan",
      });

      const result = await dispatchEmailNotification({
        eventType: "hotel_activated",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        forceResend: true,
      });

      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9251
  app.post("/api/email/trial-warning", async (req, res) => {
    try {
      const { name, ownerName, daysRemaining, renewalUrl, recipientEmail } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: "Recipient email is required" });
      }
      const emailPayload = getTrialExpiryWarningEmail({
        name: name || "DirectStay Hotel",
        ownerName: ownerName || "Hotel Owner",
        daysRemaining: Number(daysRemaining || 3),
        renewalUrl: renewalUrl || "https://directstay.online/hotelowner/subscription",
      });

      const result = await dispatchEmailNotification({
        eventType: "trial_warning",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        forceResend: true,
      });

      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9280
  app.post("/api/email/subscription-expired", async (req, res) => {
    try {
      const { name, ownerName, renewalUrl, recipientEmail } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: "Recipient email is required" });
      }
      const emailPayload = getSubscriptionExpiredEmail({
        name: name || "DirectStay Hotel",
        ownerName: ownerName || "Hotel Owner",
        renewalUrl: renewalUrl || "https://directstay.online/hotelowner/subscription",
      });

      const result = await dispatchEmailNotification({
        eventType: "subscription_expired",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        forceResend: true,
      });

      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9308
  app.post("/api/email/test", async (req, res) => {
    try {
      const { targetEmail } = req.body || {};
      const cfg = getEmailProviderConfig();
      const email = String(targetEmail || cfg.smtpUser || "mail@directstay.online").trim();
      const testResult = await dispatchEmailNotification({
        eventType: "smtp_health_check",
        recipientEmail: email,
        subject: `🧪 DirectStay Hostinger SMTP Diagnostic Test — ${new Date().toISOString()}`,
        textBody: `DirectStay Hostinger SMTP Test\nHost: ${cfg.smtpHost}:${cfg.smtpPort}\nUser: ${cfg.smtpUser}\nStatus: Handshake active.`,
        forceResend: true,
      });
      return res.json({
        success: true,
        provider: cfg.provider,
        smtpHost: cfg.smtpHost,
        smtpPort: cfg.smtpPort,
        smtpUser: cfg.smtpUser,
        result: testResult,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9334
  // #8. Guest Check-In Welcome & WiFi Access Email
  app.post("/api/email/checkin-welcome", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        hotelPhone,
        hotelAddress,
        guestName,
        roomNumber,
        roomType,
        checkInDate,
        checkOutDate,
        checkOutTime,
        wifiName,
        wifiPassword,
        roomServiceExt,
        recipientEmail,
        bookingId,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid recipient email is required" });
      }
      const emailPayload = getGuestCheckInWelcomeEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        hotelPhone,
        hotelAddress,
        guestName: guestName || "Valued Guest",
        roomNumber: String(roomNumber || "Assigned"),
        roomType,
        checkInDate: checkInDate || new Date().toISOString().slice(0, 10),
        checkOutDate,
        checkOutTime,
        wifiName,
        wifiPassword,
        roomServiceExt,
      });
      const result = await dispatchEmailNotification({
        hotelId,
        bookingId,
        guestName,
        roomNumber: String(roomNumber || ""),
        eventType: "checkin_welcome",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `checkin-welcome:${hotelId || "global"}:${bookingId || roomNumber}:${cleanEmail}`,
        forceResend: Boolean(forceResend),
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9392
  // #9. Guest Checkout Thank You & Review Request Email
  app.post("/api/email/checkout-thankyou", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        hotelPhone,
        hotelAddress,
        guestName,
        roomNumber,
        checkInDate,
        checkOutDate,
        invoiceNumber,
        totalAmount,
        reviewUrl,
        recipientEmail,
        bookingId,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid recipient email is required" });
      }
      const emailPayload = getGuestCheckoutThankYouEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        hotelPhone,
        hotelAddress,
        guestName: guestName || "Valued Guest",
        roomNumber: String(roomNumber || ""),
        checkInDate: checkInDate || "",
        checkOutDate: checkOutDate || new Date().toISOString().slice(0, 10),
        invoiceNumber,
        totalAmount: totalAmount !== undefined ? Number(totalAmount) : undefined,
        reviewUrl,
      });
      const result = await dispatchEmailNotification({
        hotelId,
        bookingId,
        guestName,
        eventType: "checkout_thankyou",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `checkout-thanks:${hotelId || "global"}:${invoiceNumber || bookingId}:${cleanEmail}`,
        forceResend: Boolean(forceResend),
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9445
  // #10. New Staff Login Credentials Email
  app.post("/api/email/staff-credentials", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        staffName,
        role,
        department,
        shift,
        joiningDate,
        loginUrl,
        username,
        password,
        recipientEmail,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid staff email is required" });
      }
      const emailPayload = getStaffLoginCredentialsEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        staffName: staffName || "Team Member",
        role: role || "Staff",
        department,
        shift,
        joiningDate,
        loginUrl: loginUrl || "https://directstay.online/admin",
        username: username || cleanEmail,
        password: password || "Staff@123",
      });
      const result = await dispatchEmailNotification({
        hotelId,
        eventType: "staff_credentials",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `staff-creds:${hotelId || "global"}:${username}:${cleanEmail}`,
        forceResend: forceResend !== false,
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9493
  // #11. Staff Monthly Salary Payslip Email
  app.post("/api/email/salary-payslip", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        staffName,
        role,
        month,
        baseSalary,
        allowances,
        deductions,
        netAmount,
        paymentMethod,
        paidDate,
        recipientEmail,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid staff email is required" });
      }
      const emailPayload = getStaffSalaryPayslipEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        staffName: staffName || "Team Member",
        role: role || "Staff",
        month: month || new Date().toISOString().slice(0, 7),
        baseSalary: baseSalary !== undefined ? Number(baseSalary) : undefined,
        allowances: allowances !== undefined ? Number(allowances) : undefined,
        deductions: deductions !== undefined ? Number(deductions) : undefined,
        netAmount: Number(netAmount || 0),
        paymentMethod: paymentMethod || "UPI",
        paidDate,
      });
      const result = await dispatchEmailNotification({
        hotelId,
        eventType: "salary_payslip",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `payslip:${hotelId || "global"}:${staffName}:${month}:${cleanEmail}`,
        forceResend: Boolean(forceResend),
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9543
  // #12. Daily Night Audit / Shift Closing Summary Email (To Hotel Owner / GM)
  app.post("/api/email/night-audit", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        date,
        closedBy,
        occupancyPct,
        occupiedRooms,
        totalRooms,
        openingCash,
        roomCashIn,
        posCashIn,
        cashExpensesOut,
        expectedClosing,
        physicalCounted,
        discrepancy,
        upiCollected,
        cardCollected,
        pendingDues,
        status,
        recipientEmail,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid Hotel Owner email is required" });
      }
      const emailPayload = getDailyNightAuditSummaryEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        date: date || new Date().toISOString().slice(0, 10),
        closedBy: closedBy || "Front Desk",
        occupancyPct: occupancyPct !== undefined ? Number(occupancyPct) : undefined,
        occupiedRooms: occupiedRooms !== undefined ? Number(occupiedRooms) : undefined,
        totalRooms: totalRooms !== undefined ? Number(totalRooms) : undefined,
        openingCash: Number(openingCash || 0),
        roomCashIn: Number(roomCashIn || 0),
        posCashIn: Number(posCashIn || 0),
        cashExpensesOut: Number(cashExpensesOut || 0),
        expectedClosing: Number(expectedClosing || 0),
        physicalCounted: Number(physicalCounted || 0),
        discrepancy: Number(discrepancy || 0),
        upiCollected: upiCollected !== undefined ? Number(upiCollected) : undefined,
        cardCollected: cardCollected !== undefined ? Number(cardCollected) : undefined,
        pendingDues: pendingDues !== undefined ? Number(pendingDues) : undefined,
        status: status || "Balanced",
      });
      const result = await dispatchEmailNotification({
        hotelId,
        eventType: "daily_night_audit",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `night-audit:${hotelId || "global"}:${date}:${cleanEmail}:${Date.now()}`,
        forceResend: forceResend !== false,
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
    // ---- moved from legacy/server.ts line 9607
  // #13. SaaS Renewal Payment Receipt Email (To Hotel Owner)
  app.post("/api/email/renewal-receipt", async (req, res) => {
    try {
      const {
        hotelId,
        hotelName,
        ownerName,
        invoiceNumber,
        packageName,
        validFrom,
        validUntil,
        baseAmount,
        cgstAmount,
        sgstAmount,
        totalAmount,
        paymentMethod,
        transactionReference,
        recipientEmail,
        forceResend,
      } = req.body || {};
      const cleanEmail = String(recipientEmail || "").trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid Hotel Owner email is required" });
      }
      const emailPayload = getSaaSRenewalReceiptEmail({
        hotelName: hotelName || "DirectStay Partner Hotel",
        ownerName: ownerName || "Hotel Owner",
        invoiceNumber: invoiceNumber || `DS-INV-${Date.now()}`,
        packageName: packageName || "DirectStay SaaS Plan",
        validFrom: validFrom || new Date().toISOString().slice(0, 10),
        validUntil: validUntil || "",
        baseAmount: Number(baseAmount || 0),
        cgstAmount: Number(cgstAmount || 0),
        sgstAmount: Number(sgstAmount || 0),
        totalAmount: Number(totalAmount || 0),
        paymentMethod: paymentMethod || "UPI",
        transactionReference: transactionReference || "VERIFIED",
      });
      const result = await dispatchEmailNotification({
        hotelId,
        eventType: "saas_renewal_receipt",
        recipientEmail: cleanEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.text,
        htmlBody: emailPayload.html,
        dedupeKey: `saas-receipt:${invoiceNumber}:${cleanEmail}`,
        forceResend: Boolean(forceResend),
      });
      return res.json({ success: true, delivered: result.delivered, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
  }
}
