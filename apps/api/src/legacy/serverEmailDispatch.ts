import nodemailer from "nodemailer";

export function createServerEmailDispatch() {
  const sentEmailDedupeKeys = new Set<string>();
  // Back-off after SMTP failures so per-minute schedulers do not hammer the provider.
  // A provider rate-limit (e.g. Hostinger 451 "ratelimit") pauses ALL SMTP sends for a while;
  // any other failure only pauses retries of that same email key.
  const SMTP_RATE_LIMIT_COOLDOWN_MS = 30 * 60 * 1000;
  const SMTP_FAILED_KEY_COOLDOWN_MS = 30 * 60 * 1000;
  let smtpRateLimitedUntil = 0;
  const failedEmailKeyRetryAt = new Map<string, number>();
  const emailDispatchHistory: Array<{
    id: string;
    hotelId?: string;
    bookingId?: string;
    guestName?: string;
    roomNumber?: string;
    checkInDate?: string;
    checkOutDate?: string;
    totalAmount?: number;
    eventType: string;
    recipientEmail: string;
    subject: string;
    bodyPreview?: string;
    delivered: boolean;
    dryRun?: boolean;
    status: "delivered" | "logged_dry_run" | "skipped_unconfigured" | "skipped_duplicate" | "failed";
    reason?: string;
    timestamp: string;
  }> = [];

  function isReservedSafeTestEmail(email: string): boolean {
    const lower = String(email || "").trim().toLowerCase();
    return (
      /@(example\.(com|org|net)|localhost|test\.local)$/.test(lower) ||
      /\.(test|invalid|example)$/.test(lower) ||
      lower.startsWith("qa-test")
    );
  }

  function getEmailProviderConfig() {
    const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || "").trim();
    const smtpHost = String(process.env.SMTP_HOST || "smtp.hostinger.com").trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const rawSecure = String(process.env.SMTP_SECURE ?? "").trim().toLowerCase();
    // Auto-derive TLS mode from port when SMTP_SECURE isn't explicitly set (465 = SSL, 587 = STARTTLS)
    const smtpSecure =
      rawSecure === "true" || rawSecure === "1"
        ? true
        : rawSecure === "false" || rawSecure === "0"
        ? false
        : smtpPort === 465;
    const smtpUser = String(process.env.SMTP_USER || "mail@directstay.online").trim();
    const smtpPass = String(process.env.SMTP_PASS || "").trim();
    const smtpFrom = String(
      process.env.SMTP_FROM || `"DirectStay Cloud PMS" <${smtpUser}>`
    ).trim();
    const configured = Boolean(webhookUrl || (smtpHost && smtpUser && smtpPass));
    return {
      configured,
      provider: webhookUrl ? "webhook" : smtpHost ? "smtp" : "none",
      webhookUrl,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPass,
      smtpFrom,
    };
  }

  async function dispatchEmailNotification(params: {
    hotelId?: string;
    bookingId?: string;
    guestName?: string;
    roomNumber?: string;
    checkInDate?: string;
    checkOutDate?: string;
    totalAmount?: number;
    eventType: string;
    recipientEmail: string;
    subject: string;
    textBody: string;
    htmlBody?: string;
    dedupeKey?: string;
    dryRun?: boolean;
    forceResend?: boolean;
    attachments?: { filename: string; content: string; contentType?: string }[];
  }): Promise<{ delivered: boolean; dryRun?: boolean; status: string; reason?: string; entry?: any }> {
    const email = String(params.recipientEmail || "").trim();
    if (!email) {
      return { delivered: false, status: "skipped_unconfigured", reason: "No recipient email address" };
    }
    const key = params.dedupeKey || `${params.hotelId || "global"}:${params.eventType}:${email}:${params.bookingId || params.subject}`;
    if (!params.forceResend && sentEmailDedupeKeys.has(key)) {
      return { delivered: false, status: "skipped_duplicate", reason: "Duplicate email suppressed" };
    }

    const effectiveDryRun = Boolean(params.dryRun || isReservedSafeTestEmail(email));
    if (effectiveDryRun) {
      sentEmailDedupeKeys.add(key);
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: true,
        status: "logged_dry_run" as const,
        reason: "Dry-run / non-production safe mode active — external customer email suppressed",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, dryRun: true, status: entry.status, reason: entry.reason, entry };
    }

    const cfg = getEmailProviderConfig();
    if (!cfg.configured) {
      sentEmailDedupeKeys.add(key);
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: false,
        status: "skipped_unconfigured" as const,
        reason: "SMTP_HOST/SMTP_USER/SMTP_PASS or EMAIL_WEBHOOK_URL env vars not configured",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, status: entry.status, reason: entry.reason, entry };
    }

    try {
      if (cfg.webhookUrl) {
        const resp = await fetch(cfg.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: cfg.smtpFrom,
            to: email,
            subject: params.subject,
            text: params.textBody,
            html: params.htmlBody,
            ...(params.attachments?.length ? { attachments: params.attachments } : {}),
            eventType: params.eventType,
            bookingId: params.bookingId,
            hotelId: params.hotelId,
          }),
        });
        if (!resp.ok) {
          throw new Error(`Email webhook returned HTTP ${resp.status}`);
        }
        sentEmailDedupeKeys.add(key);
        const entry = {
          id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: params.hotelId,
          bookingId: params.bookingId,
          guestName: params.guestName,
          roomNumber: params.roomNumber,
          checkInDate: params.checkInDate,
          checkOutDate: params.checkOutDate,
          totalAmount: params.totalAmount,
          eventType: params.eventType,
          recipientEmail: email,
          subject: params.subject,
          bodyPreview: String(params.textBody || "").slice(0, 500),
          delivered: true,
          dryRun: false,
          status: "delivered" as const,
          timestamp: new Date().toISOString(),
        };
        emailDispatchHistory.unshift(entry);
        if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
        return { delivered: true, status: "delivered", entry };
      }

      if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
        const nowMs = Date.now();
        const keyRetryAt = failedEmailKeyRetryAt.get(key) || 0;
        if (nowMs < smtpRateLimitedUntil || (!params.forceResend && nowMs < keyRetryAt)) {
          const retryAt = Math.max(smtpRateLimitedUntil, params.forceResend ? 0 : keyRetryAt);
          return {
            delivered: false,
            status: "failed",
            reason: `SMTP sending paused after a recent failure; next attempt after ${new Date(retryAt).toISOString()}`,
          };
        }
        const sendViaSmtp = async (port: number, secure: boolean) => {
          const transporter = nodemailer.createTransport({
            host: cfg.smtpHost,
            port,
            secure,
            ...(secure ? {} : { requireTLS: true }),
            auth: {
              user: cfg.smtpUser,
              pass: cfg.smtpPass,
            },
            tls: {
              servername: cfg.smtpHost,
              rejectUnauthorized: false,
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
          });
          return transporter.sendMail({
            from: cfg.smtpFrom,
            to: email,
            subject: params.subject,
            text: params.textBody,
            html: params.htmlBody || undefined,
            ...(params.attachments?.length
              ? {
                  attachments: params.attachments.map((att) => ({
                    filename: att.filename,
                    content: att.content,
                    contentType: att.contentType || "application/octet-stream",
                  })),
                }
              : {}),
          });
        };

        try {
          const primaryPort = cfg.smtpPort || 465;
          let info: any;
          try {
            info = await sendViaSmtp(primaryPort, cfg.smtpSecure);
          } catch (firstErr: any) {
            const msg = String(firstErr?.message || "");
            const canRetryAltPort =
              (primaryPort === 465 || primaryPort === 587) &&
              /connection closed|econnreset|wrong version|greeting never received|etimedout|socket/i.test(msg);
            if (!canRetryAltPort) throw firstErr;
            const altPort = primaryPort === 465 ? 587 : 465;
            const altSecure = altPort === 465;
            info = await sendViaSmtp(altPort, altSecure);
          }

          sentEmailDedupeKeys.add(key);
          failedEmailKeyRetryAt.delete(key);
          const entry = {
            id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: params.hotelId,
            bookingId: params.bookingId,
            guestName: params.guestName,
            roomNumber: params.roomNumber,
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            totalAmount: params.totalAmount,
            eventType: params.eventType,
            recipientEmail: email,
            subject: params.subject,
            bodyPreview: String(params.textBody || "").slice(0, 500),
            delivered: true,
            dryRun: false,
            status: "delivered" as const,
            messageId: info.messageId,
            timestamp: new Date().toISOString(),
          };
          emailDispatchHistory.unshift(entry);
          if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
          return { delivered: true, status: "delivered", entry };
        } catch (smtpErr: any) {
          const smtpErrMsg = String(smtpErr?.message || "");
          const isRateLimited = /ratelimit|rate limit|too many|\b451\b|\b421\b/i.test(smtpErrMsg);
          if (isRateLimited) {
            const wasPaused = Date.now() < smtpRateLimitedUntil;
            smtpRateLimitedUntil = Date.now() + SMTP_RATE_LIMIT_COOLDOWN_MS;
            if (!wasPaused) {
              console.warn(
                `[Hostinger SMTP] Provider rate limit hit; pausing all SMTP sends for ${SMTP_RATE_LIMIT_COOLDOWN_MS / 60000} min:`,
                smtpErrMsg
              );
            }
          } else {
            console.warn("[Hostinger SMTP] Email notification dispatch error:", smtpErrMsg);
          }
          failedEmailKeyRetryAt.set(key, Date.now() + SMTP_FAILED_KEY_COOLDOWN_MS);
          if (failedEmailKeyRetryAt.size > 2000) {
            const cutoff = Date.now();
            for (const [k, t] of failedEmailKeyRetryAt) if (t <= cutoff) failedEmailKeyRetryAt.delete(k);
          }
          const entry = {
            id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: params.hotelId,
            bookingId: params.bookingId,
            guestName: params.guestName,
            roomNumber: params.roomNumber,
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            totalAmount: params.totalAmount,
            eventType: params.eventType,
            recipientEmail: email,
            subject: params.subject,
            bodyPreview: String(params.textBody || "").slice(0, 500),
            delivered: false,
            dryRun: false,
            status: "failed" as const,
            reason: `Hostinger SMTP dispatch error: ${smtpErr.message}`,
            timestamp: new Date().toISOString(),
          };
          emailDispatchHistory.unshift(entry);
          if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
          return { delivered: false, status: "failed", reason: entry.reason, entry };
        }
      }

      return {
        delivered: false,
        status: "skipped_unconfigured",
        reason: "No email transport provider configured",
      };
    } catch (err: any) {
      const entry = {
        id: `EML-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hotelId: params.hotelId,
        bookingId: params.bookingId,
        guestName: params.guestName,
        roomNumber: params.roomNumber,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        totalAmount: params.totalAmount,
        eventType: params.eventType,
        recipientEmail: email,
        subject: params.subject,
        bodyPreview: String(params.textBody || "").slice(0, 500),
        delivered: false,
        dryRun: false,
        status: "failed" as const,
        reason: err?.message || "Email provider error",
        timestamp: new Date().toISOString(),
      };
      emailDispatchHistory.unshift(entry);
      if (emailDispatchHistory.length > 200) emailDispatchHistory.pop();
      return { delivered: false, status: "failed", reason: entry.reason, entry };
    }
  }

  return {
    emailDispatchHistory,
    isReservedSafeTestEmail,
    getEmailProviderConfig,
    dispatchEmailNotification,
  };
}
