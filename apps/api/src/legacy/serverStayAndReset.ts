import type express from "express";
import type { Db } from "mongodb";
import { sha256 } from "@directstay/shared/lib/crypto";
import { StateConflictError, IdempotencyConflictError } from "../db/statePersistence";
import {
  executeAuthoritativeCheckoutRevise,
  executeAuthoritativeInvoiceReissue,
  StayOperationDeps,
} from "../modules/stays/stays.service";
import { executeAuthoritativeUndoCheckout } from "../modules/payments/payments.service";
import {
  IS_LOCAL_READONLY_SANDBOX,
  PasswordResetOtpRecord,
  generateServerAuditId,
  getMongoDatabase,
  memStateDoc,
  mongoClient,
  rawMongoDb,
  setMemStateDoc,
  syncAllDomainCollections,
  withStateWriteLock,
} from "./core";

export function createServerStayAndReset(
  app: express.Express,
  deps: {
    resolveCallerIdentity: (req: express.Request) => any;
    allocateAtomicGrcFromDb: any;
    allocateAtomicInvoiceNumberFromDb: any;
    getEmailProviderConfig: () => any;
  }
) {
  const { resolveCallerIdentity, allocateAtomicGrcFromDb, allocateAtomicInvoiceNumberFromDb, getEmailProviderConfig } = deps;

  /** Guests still sitting on the hotel record in RAM (not moved yet) — merged so nothing disappears. */
  const pendingHotelCustomGuests = (hotelId: string): any[] => {
    const hotel = (memStateDoc?.data?.hotels || []).find((h: any) => h && String(h.id) === hotelId);
    return Array.isArray(hotel?.customGuests) ? hotel.customGuests : [];
  };

  function buildStayOpsDeps(db: Db): StayOperationDeps {
    return {
      db,
      rawDb: rawMongoDb,
      mongoClient,
      isSandbox: IS_LOCAL_READONLY_SANDBOX,
      withLock: withStateWriteLock,
      syncMemState: (data, updatedAt) => {
        setMemStateDoc({
          _id: "FULL_PMS_BACKUP",
          data: { ...data },
          updatedAt,
        });
      },
      syncDomains: (data, keys, previous) => syncAllDomainCollections(db, data, keys, previous),
      allocateGrc: allocateAtomicGrcFromDb,
      allocateInvoiceNumber: allocateAtomicInvoiceNumberFromDb,
      generateAuditId: generateServerAuditId,
    };
  }

  function resolveAuthorizedHotelRequest(req: any, res: any): {
    caller: ReturnType<typeof resolveCallerIdentity>;
    effectiveHotelId: string;
  } | null {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      res.status(401).json({ success: false, error: "Unauthorized: Active authenticated session required." });
      return null;
    }
    const body = req.body || {};
    const requestedHotelId = String(body.hotelId || req.query?.hotelId || req.headers["x-target-hotel-id"] || "").trim();
    if (caller.role !== "SuperAdmin" && requestedHotelId && caller.hotelId && requestedHotelId !== caller.hotelId) {
      res.status(403).json({ success: false, error: "Forbidden: Cross-hotel operation denied." });
      return null;
    }
    const effectiveHotelId =
      caller.role === "SuperAdmin"
        ? requestedHotelId || caller.hotelId || "hotel-1"
        : caller.hotelId || requestedHotelId || "hotel-1";
    return { caller, effectiveHotelId };
  }

  const handleStayOpsHttpError = (res: any, err: any, fallbackMsg: string) => {
    if (err instanceof StateConflictError) {
      return res.status(409).json({
        success: false,
        conflict: true,
        latestRevision: err.latestRevision,
        error: err.message,
      });
    }
    if (err instanceof IdempotencyConflictError) {
      return res.status(409).json({ success: false, duplicate: true, error: err.message });
    }
    return res.status(500).json({ success: false, error: err?.message || fallbackMsg });
  };

  // Phase 4: Authoritative Post-Checkout Revision Endpoint (fixes Edit Checkout refresh reset)
  const handleCheckoutReviseRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeCheckoutRevise(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        stayId: String(req.params?.stayId || req.body?.checkinId || req.body?.bookingId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to revise checked-out invoice on server.");
    }
  };

  // Phase 4: Authoritative Invoice Edit / Split / Scoped Reissue Endpoint
  const handleInvoiceReissueRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeInvoiceReissue(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        invoiceId: String(req.params?.id || req.body?.invoiceId || ""),
        stayId: String(req.body?.bookingId || req.body?.stayId || req.body?.checkinId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to reissue invoice on server.");
    }
  };

  const handleUndoCheckoutRoute = async (req: any, res: any) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeUndoCheckout(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        stayId: String(req.params?.stayId || req.body?.checkinId || req.body?.bookingId || ""),
        caller: ctx.caller,
        payload: req.body || {},
        idempotencyKey: req.body?.idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
        expectedRevision: req.body?.expectedRevision,
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return handleStayOpsHttpError(res, err, "Failed to undo checkout on server.");
    }
  };

  // Sliding-window Rate Limiter for Authentication Endpoints
  const authRateLimitMap = new Map<string, number[]>();
  function isRateLimited(key: string, maxRequests = 40, windowMs = 60_000): boolean {
    const now = Date.now();
    const history = (authRateLimitMap.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      authRateLimitMap.set(key, history);
      return true;
    }
    history.push(now);
    authRateLimitMap.set(key, history);
    return false;
  }

  // Single-use POS New-Tab Session Handoff (allows opening /pos in a new tab or partitioned webview without re-login)
  const posHandoffNonces = new Map<
    string,
    { token: string; username: string; role: string; hotelId: string; expiresAt: number }
  >();
  const passwordResetOtpStore = new Map<string, PasswordResetOtpRecord>();

  function maskEmailAddress(raw: string): string {
    const clean = String(raw || "").trim();
    const at = clean.indexOf("@");
    if (at <= 1) return clean;
    const local = clean.slice(0, at);
    const domain = clean.slice(at);
    const vis = Math.min(2, local.length);
    return `${local.slice(0, vis)}***${domain}`;
  }

  function lookupAccountForPasswordReset(
    currentState: any,
    identifierRaw: string,
    portalMode?: string
  ):
    | { found: false; error: string }
    | {
        found: true;
        accountType: "superadmin" | "hotel" | "staff";
        targetId: string;
        hotelId?: string;
        email: string;
        displayName: string;
        username: string;
      } {
    const idLower = String(identifierRaw || "").trim().toLowerCase();
    const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
    const staffList: any[] = Array.isArray(currentState.staff) ? currentState.staff : [];
    const mode = String(portalMode || "").toLowerCase();

    // 1. SuperAdmin match (strictly by username "superadmin")
    const saEmail = String(
      currentState.superAdminEmail ||
        process.env.SUPERADMIN_ALERT_EMAIL ||
        getEmailProviderConfig().smtpUser ||
        "mail@directstay.online"
    ).trim();
    if (mode !== "admin" && mode !== "hotelowner" && mode !== "mobile" && idLower === "superadmin") {
      return {
        found: true,
        accountType: "superadmin",
        targetId: "superadmin",
        email: saEmail,
        displayName: "DirectStay Super Admin",
        username: "superadmin",
      };
    }

    // 2. Hotel Admin / Hotel Owner match (STRICTLY by registered Username — NEVER accept arbitrary email)
    const matchedHotel = hotelsList.find((h: any) => {
      if (!h) return false;
      const hUser = String(h.username || "").trim().toLowerCase();
      const hOwner = String(h.ownerUsername || (h.username ? `${h.username}_owner` : "")).trim().toLowerCase();
      return (hUser && idLower === hUser) || (hOwner && idLower === hOwner);
    });
    if (matchedHotel) {
      const hEmail = String(matchedHotel.emailAddress || matchedHotel.email || "").trim();
      if (!hEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(hEmail)) {
        return {
          found: false,
          error: `No valid registered email address is on file for hotel "${matchedHotel.name || matchedHotel.username}". Please contact DirectStay Support.`,
        };
      }
      return {
        found: true,
        accountType: "hotel",
        targetId: String(matchedHotel.id),
        hotelId: String(matchedHotel.id),
        email: hEmail,
        displayName: String(matchedHotel.ownerName || matchedHotel.name || "Hotel Admin"),
        username: String(matchedHotel.username || matchedHotel.ownerUsername || idLower),
      };
    }

    // 3. Staff Member match (STRICTLY by registered Staff Username)
    const matchedStaff = staffList.find((s: any) => {
      if (!s) return false;
      const sUser = String(s.username || "").trim().toLowerCase();
      return Boolean(sUser && idLower === sUser);
    });
    if (matchedStaff) {
      const sEmail = String(matchedStaff.email || "").trim();
      const parentHotel = hotelsList.find((h: any) => h && h.id === matchedStaff.hotelId);
      const fallbackEmail =
        sEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(sEmail)
          ? sEmail
          : String(parentHotel?.emailAddress || parentHotel?.email || "").trim();
      if (!fallbackEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fallbackEmail)) {
        return {
          found: false,
          error: "No registered email found for this staff account. Please ask your Hotel Admin to add your email in Staff Settings.",
        };
      }
      return {
        found: true,
        accountType: "staff",
        targetId: String(matchedStaff.id),
        hotelId: String(matchedStaff.hotelId || ""),
        email: fallbackEmail,
        displayName: String(matchedStaff.name || matchedStaff.username || "Staff Member"),
        username: String(matchedStaff.username || matchedStaff.name || fallbackEmail),
      };
    }

    return {
      found: false,
      error: "No account found with that Login Username. Please enter your exact registered Username.",
    };
  }

  // Unused legacy recovery handler removed (replaced by Email OTP flow above)
  // eslint-disable-next-line no-constant-condition
  if (false) app.post("/api/auth/recover-password-disabled", async (req, res) => {
    const rateKey = `recover_${String(req.ip || "global")}`;
    if (isRateLimited(rateKey, 10, 60_000)) {
      return res.status(429).json({
        success: false,
        error: "Too many password recovery attempts. Please wait a minute.",
      });
    }

    const { username, email, newPassword } = req.body || {};
    const cleanUser = String(username || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanNewPass = String(newPassword || "").trim();

    if (!cleanUser || !cleanNewPass) {
      return res.status(400).json({
        success: false,
        error: "Username/email and new password are required.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
        const hashedNew = sha256(cleanNewPass);
        const cleanUserLower = cleanUser.toLowerCase();

        if (cleanUserLower === "superadmin" || cleanUserLower === "contact@directstay.online" || cleanUserLower === "raghunathpanigrahi4@gmail.com") {
          const saEmail = String(currentState.superAdminEmail || "contact@directstay.online").toLowerCase();
          if (cleanEmail && cleanEmail !== saEmail && cleanEmail !== "contact@directstay.online" && cleanEmail !== "raghunathpanigrahi4@gmail.com" && cleanEmail !== cleanUserLower) {
            return { status: 400, body: { success: false, error: "Username and Email do not match our records." } };
          }
          currentState.superAdminPass = hashedNew;
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
            { upsert: true }
          );
          return { status: 200, body: { success: true, message: "SuperAdmin password updated." } };
        }

        const matchedHotelIndex = hotelsList.findIndex((h: any) => {
          if (!h) return false;
          const hUser = String(h.username || "").trim().toLowerCase();
          const hOwner = String(
            h.ownerUsername || (h.username ? `${h.username}_owner` : "")
          )
            .trim()
            .toLowerCase();
          const hEmail = String(h.email || h.emailAddress || "").trim().toLowerCase();
          const idMatches =
            cleanUserLower === hUser ||
            cleanUserLower === hOwner ||
            (hEmail !== "" && cleanUserLower === hEmail);
          const emailMatches =
            !cleanEmail ||
            !hEmail ||
            cleanEmail === hEmail ||
            cleanEmail === cleanUserLower;
          return idMatches && emailMatches;
        });

        if (matchedHotelIndex === -1) {
          return {
            status: 400,
            body: { success: false, error: "Username and Email do not match our records." },
          };
        }

        const targetHotel = { ...hotelsList[matchedHotelIndex] };
        targetHotel.password = hashedNew;
        targetHotel.ownerPassword = hashedNew;
        hotelsList[matchedHotelIndex] = targetHotel;
        currentState.hotels = hotelsList;

        if (Array.isArray(currentState.staff)) {
          currentState.staff = currentState.staff.map((s: any) => {
            if (
              s &&
              s.hotelId === targetHotel.id &&
              (s.department === "Admin" ||
                String(s.username || "").trim().toLowerCase() ===
                  String(targetHotel.username || "").trim().toLowerCase())
            ) {
              return { ...s, password: hashedNew };
            }
            return s;
          });
        }

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
          { upsert: true }
        );
        await syncAllDomainCollections(db, currentState, new Set(["hotels", "staff"]));

        return { status: 200, body: { success: true, message: "Password updated successfully." } };
      });

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to recover password.",
      });
    }
  });


  return {
    pendingHotelCustomGuests,
    buildStayOpsDeps,
    resolveAuthorizedHotelRequest,
    handleStayOpsHttpError,
    handleCheckoutReviseRoute,
    handleInvoiceReissueRoute,
    handleUndoCheckoutRoute,
    isRateLimited,
    posHandoffNonces,
    passwordResetOtpStore,
    maskEmailAddress,
    lookupAccountForPasswordReset,
  };
}
