// HTTP routes of the "auth" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import crypto from "crypto";
import { getPasswordResetOtpEmail } from "../email/email.service";
import { sha256 } from "@directstay/shared/lib/crypto";
import { PasswordResetOtpRecord, getMongoDatabase, sanitizeHotelForLoginResponse, sanitizeStaffForResponse, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function registerAuthRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { activeSessions, appendServerAuditLog, deleteSessionFromMongo, dispatchEmailNotification, extractSessionToken, isCallerAuthorizedForHotel, isRateLimited, lookupAccountForPasswordReset, maskEmailAddress, normalizeRole, offloadDataUrisToMediaUrls, passwordResetOtpStore, persistSessionToMongo, posHandoffNonces, resolveCallerIdentity, revokedSessionTokens } = legacyCtx;
    // ---- moved from legacy/server.ts line 7098
  // Verify credentials server-side and issue session token on login
  app.post("/api/auth/login", async (req, res) => {
    const rateKey = String(req.headers["x-rate-limit-key"] || req.ip || "global");
    const maxAllowed = req.headers["x-rate-limit-key"] ? 5 : 60;
    if (isRateLimited(rateKey, maxAllowed, 60_000)) {
      return res.status(429).json({
        success: false,
        error: "Too many login attempts. Please wait a minute before retrying.",
      });
    }

    const { username, password, role, hotelId, portalMode, ttlMs, recordAuditLog } = req.body || {};
    const cleanUsername = String(username || "").trim();
    if (!cleanUsername) {
      return res.status(400).json({
        success: false,
        error: "Username is required.",
      });
    }

    const existingCaller = resolveCallerIdentity(req);
    const hasPassword = password !== undefined && password !== null && String(password).trim() !== "";

    // Require password unless caller already holds a verified active server-side session
    if (!hasPassword && !existingCaller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Password is required to authenticate.",
      });
    }

    let resolvedRole: "SuperAdmin" | "Owner" | "Admin" = "Admin";
    let resolvedRawRole = String(role || "Admin").trim();
    let resolvedHotelId = "hotel-1";
    let matchedHotel: any = null;
    let matchedStaff: any = null;

    try {
      const db = await getMongoDatabase();
      // Read directly from authoritative write-through in-memory state cache (0ms latency & instant visibility after SuperAdmin approval / password reset)
      const doc: any = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
      const staffList: any[] = Array.isArray(currentState.staff) ? currentState.staff : [];

      if (hasPassword) {
        const cleanPass = String(password).trim();
        const hashedInput = sha256(cleanPass);
        const legacyClientSha256 = (ascii: string): string => {
          const rot = (v: number, a: number) => (v >>> a) | (v << (32 - a));
          const words: number[] = [];
          const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
          const k = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
          ];
          const bitLen = ascii.length * 8;
          for (let i = 0; i < ascii.length; i++) words[i >> 2] |= ascii.charCodeAt(i) << (24 - (i % 4) * 8);
          words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
          words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;
          for (let i = 0; i < words.length; i += 16) {
            const w: any[] = words.slice(i, i + 16);
            const oldH = hash.slice(0);
            for (let j = 0; j < 64; j++) {
              if (j >= 16) {
                const w15 = w[j - 15], w2 = w[j - 2];
                const s0 = rot(w15, 7) ^ rot(w15, 18) ^ (w15 >>> 3);
                const s1 = rot(w2, 17) ^ rot(w2, 19) ^ (w2 >>> 10);
                w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
              }
              const a = hash[0], e = hash[4];
              const s0 = rot(a, 2) ^ rot(a, 13) ^ rot(a, 22);
              const maj = (a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]);
              const t2 = s0 + maj;
              const s1 = rot(e, 6) ^ rot(e, 11) ^ rot(e, 25);
              const ch = (e & hash[5]) ^ (~e & hash[6]);
              const t1 = hash[7] + s1 + ch + k[j] + w[j];
              hash[7] = hash[6]; hash[6] = hash[5]; hash[5] = hash[4];
              hash[4] = (hash[3] + t1) | 0;
              hash[3] = hash[2]; hash[2] = hash[1]; hash[1] = hash[0];
              hash[0] = (t1 + t2) | 0;
            }
            for (let j = 0; j < 8; j++) hash[j] = (hash[j] + oldH[j]) | 0;
          }
          let resStr = "";
          for (let i = 0; i < 8; i++) {
            for (let j = 3; j >= 0; j--) {
              const b = (hash[i] >> (j * 8)) & 255;
              resStr += (b < 16 ? "0" : "") + b.toString(16);
            }
          }
          return resStr;
        };
        const legacyInput = legacyClientSha256(cleanPass);
        const checkPass = (stored?: string) => {
          if (!stored) return false;
          return stored === cleanPass || stored === hashedInput || stored === legacyInput || sha256(stored) === hashedInput;
        };

        // Super Admin credentials are stored ONLY in the Database (FULL_PMS_BACKUP.data.superAdminPass)
        const saPass: string = currentState.superAdminPass || "";
        let authenticatedMatch = false;

        // 1. Check SuperAdmin (strictly against persisted currentState.superAdminPass — zero hardcoded fallbacks)
        if (
          cleanUsername.toLowerCase() === "superadmin" &&
          Boolean(saPass) &&
          checkPass(saPass)
        ) {
          resolvedRole = "SuperAdmin";
          resolvedRawRole = "SuperAdmin";
          resolvedHotelId = "SUPERADMIN";
          authenticatedMatch = true;
        }

        const uLower = cleanUsername.toLowerCase();
        const portalNorm = String(portalMode || "").trim().toLowerCase();

        // 2 & 3. Check Hotel Owner / Admin credentials (supports username, ownerUsername, or registered email case-insensitively)
        if (!authenticatedMatch) {
          const matchingHotels = hotelsList.filter((h: any) => {
            if (!h) return false;
            const adminUser = String(h.username || "").trim().toLowerCase();
            const expectedOwnerUser = String(
              h.ownerUsername || (h.username ? `${h.username}_owner` : "owner")
            )
              .trim()
              .toLowerCase();
            const emailUser = String(h.emailAddress || h.email || "").trim().toLowerCase();

            const userMatches =
              uLower !== "" &&
              (uLower === adminUser ||
                uLower === expectedOwnerUser ||
                (emailUser !== "" && uLower === emailUser));
            if (!userMatches) return false;

            let passMatches = checkPass(h.password) || checkPass(h.ownerPassword);
            if (!passMatches && h.id) {
              const adminStaff = staffList.find(
                (s: any) =>
                  s &&
                  s.hotelId === h.id &&
                  (String(s.username || "").trim().toLowerCase() === adminUser ||
                    s.department === "Admin") &&
                  checkPass(s.password)
              );
              if (adminStaff) passMatches = true;
            }
            return passMatches;
          });

          const chosenHotel =
            matchingHotels.find((h: any) => (h.status || "Approved") === "Approved") ||
            matchingHotels[0];

          if (chosenHotel) {
            matchedHotel = chosenHotel;
            resolvedHotelId = chosenHotel.id;
            const chosenOwnerUser = String(
              chosenHotel.ownerUsername ||
                (chosenHotel.username ? `${chosenHotel.username}_owner` : "owner")
            )
              .trim()
              .toLowerCase();

            if (
              portalNorm === "owner" ||
              portalNorm === "hotelowner" ||
              String(role || "").toLowerCase() === "owner"
            ) {
              resolvedRole = "Owner";
            } else if (portalNorm === "admin") {
              resolvedRole = "Admin";
            } else {
              resolvedRole = uLower === chosenOwnerUser ? "Owner" : "Admin";
            }
            resolvedRawRole = resolvedRole;
            authenticatedMatch = true;
          }
        }

        // 4. Check Staff credentials (case-insensitive username or email)
        if (!authenticatedMatch) {
          const staffMember = staffList.find(
            (s: any) =>
              s &&
              s.status === "Active" &&
              (String(s.username || "").trim().toLowerCase() === uLower ||
                String(s.email || "").trim().toLowerCase() === uLower) &&
              (checkPass(s.password) || checkPass(s.plainPassword))
          );
          if (staffMember) {
            // [v2] SECURITY: a staff record without a hotel used to sign in as "hotel-1"; it is refused instead
            // (unless the system has exactly one hotel, which is then unambiguous).
            const staffHotelId = String(staffMember.hotelId || "").trim() || (hotelsList.length === 1 ? String(hotelsList[0]?.id || "") : "");
            if (!staffHotelId) {
              return res.status(403).json({
                success: false,
                error: "This staff account is not linked to a hotel. Ask your hotel admin to assign it.",
              });
            }
            matchedStaff = staffMember;
            resolvedHotelId = staffHotelId;
            matchedHotel = hotelsList.find((h: any) => h && h.id === resolvedHotelId) || null;
            resolvedRawRole = staffMember.role || "Staff";
            resolvedRole =
              portalNorm === "owner" || portalNorm === "hotelowner"
                ? "Owner"
                : (normalizeRole(resolvedRawRole) as any);
            authenticatedMatch = true;
          }
        }

        // (No hardcoded demo accounts: only real hotels/staff stored in the Database can sign in)

        if (!authenticatedMatch) {
          return res.status(401).json({
            success: false,
            error: "Invalid username or password.",
          });
        }

        // Check hotel status (Suspended, Pending, Rejected, or Expired) for non-SuperAdmin
        if (resolvedRole !== "SuperAdmin" && matchedHotel) {
          const isExpired =
            matchedHotel.subscriptionStatus === "Expired" ||
            (matchedHotel.subscriptionEndDate &&
              new Date(matchedHotel.subscriptionEndDate) <
                new Date(getTodayIst()));

          if (matchedHotel.status === "Suspended") {
            return res.status(403).json({
              success: false,
              blockType: "Suspended",
              blockedHotel: offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(matchedHotel)),
              error: "This hotel account is currently suspended.",
            });
          }
          if (matchedHotel.status === "Pending") {
            return res.status(403).json({
              success: false,
              blockType: "Pending",
              blockedHotel: offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(matchedHotel)),
              error: "This hotel registration is pending SuperAdmin approval.",
            });
          }
          if (matchedHotel.status === "Rejected") {
            return res.status(403).json({
              success: false,
              blockType: "Rejected",
              blockedHotel: offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(matchedHotel)),
              error: "This hotel registration was declined.",
            });
          }
          if (isExpired) {
            return res.status(403).json({
              success: false,
              blockType: "Expired",
              blockedHotel: offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(matchedHotel)),
              error: "This hotel subscription has expired.",
            });
          }
        }
      } else if (existingCaller.authenticated) {
        // Already authenticated caller switching portal view (e.g., SuperAdmin <-> Admin/Owner, or Owner <-> Admin for their own hotel)
        const requestedNormRole = (normalizeRole(String(role || existingCaller.role || "Admin")) || "Admin") as "SuperAdmin" | "Owner" | "Admin";
        const callerIsSuper = Boolean(
          existingCaller.role === "SuperAdmin" || existingCaller.isSuperAdmin
        );
        if (!callerIsSuper && requestedNormRole === "SuperAdmin") {
          return res.status(403).json({
            success: false,
            error: "Forbidden: Cannot escalate non-SuperAdmin session to SuperAdmin.",
          });
        }
        if (!callerIsSuper && hotelId && existingCaller.hotelId && String(hotelId).trim() !== existingCaller.hotelId) {
          return res.status(403).json({
            success: false,
            error: `Forbidden: Cannot switch session to foreign hotel "${hotelId}".`,
          });
        }
        resolvedRole = requestedNormRole;
        resolvedRawRole = String(role || existingCaller.rawRole || resolvedRole).trim();
        resolvedHotelId = callerIsSuper
          ? requestedNormRole === "SuperAdmin"
            ? "SUPERADMIN"
            : String(hotelId || existingCaller.hotelId || hotelsList[0]?.id || "hotel-1")
          : String(existingCaller.hotelId || ""); // [v2] SECURITY: never fall back to another hotel (was hotelsList[0] / "hotel-1")
        if (!resolvedHotelId) {
          return res.status(403).json({ success: false, error: "Forbidden: session has no hotel. Please sign in again." });
        }
        matchedHotel = hotelsList.find((h: any) => h && h.id === resolvedHotelId) || null;
      }
    } catch (err: any) {
      console.error("Login verification error:", err?.message || err);
      return res.status(500).json({
        success: false,
        error: "Internal server error during authentication.",
      });
    }

    const token = `ds_sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const issuedAt = Date.now();
    const durationMs =
      typeof ttlMs === "number" && ttlMs > 0
        ? Math.min(ttlMs, 12 * 60 * 60 * 1000)
        : 12 * 60 * 60 * 1000;
    const expiresAt = issuedAt + durationMs;
    const isSuperSession = Boolean(
      resolvedRole === "SuperAdmin" ||
        existingCaller.isSuperAdmin ||
        existingCaller.role === "SuperAdmin"
    );
    const sessionObj = {
      username: cleanUsername,
      role: resolvedRole,
      rawRole: resolvedRawRole,
      hotelId: resolvedHotelId,
      isSuperAdmin: isSuperSession,
      issuedAt,
      expiresAt,
    };
    activeSessions.set(token, sessionObj);
    // [v2] Wait (at most 1.5 s) for the session to be stored in MongoDB before answering, so it survives a restart
    // and is visible to other server processes and the /api/v2 modules right away. v1 did not wait at all; if
    // MongoDB is slow the login still answers after 1.5 s and the write finishes in the background.
    const sessionPersist = persistSessionToMongo(token, sessionObj).catch((err: any) => {
      console.warn("⚠️ Background session persist warning:", err?.message || err);
    });
    await Promise.race([sessionPersist, new Promise((resolve) => setTimeout(resolve, 1500))]);

    if (recordAuditLog !== false) {
      // Fire-and-forget: writing the audit log rewrites the whole state document, which is slow on
      // slow connections and must never block the user from logging in.
      void appendServerAuditLog({
        hotelId: resolvedHotelId,
        action: "User Login",
        details: `User "${cleanUsername}" (${resolvedRawRole}) logged into ${
          resolvedHotelId === "SUPERADMIN" ? "SuperAdmin Console" : `Hotel ${resolvedHotelId}`
        }.`,
        caller: {
          authenticated: true,
          fromSession: true,
          username: cleanUsername,
          role: resolvedRole,
          rawRole: resolvedRawRole,
          hotelId: resolvedHotelId,
        },
        entityType: "auth_session",
        entityId: cleanUsername,
        idPrefix: "AUD-AUTH",
      }).catch(() => {});
    }

    // Logo is already present on matchedHotel from memStateDoc (or loaded immediately by /api/db/state);
    // never run a blocking 6-second Atlas $aggregate pipeline on the login critical path.

    return res.json({
      success: true,
      token,
      username: cleanUsername,
      role: resolvedRole,
      rawRole: resolvedRawRole,
      hotelId: resolvedHotelId,
      hotel: matchedHotel ? offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(matchedHotel)) : null,
      staff: matchedStaff ? sanitizeStaffForResponse(matchedStaff) : null,
      redirectTo:
        resolvedRole === "SuperAdmin"
          ? "/superadmin"
          : resolvedRole === "Owner"
          ? "/hotelowner"
          : "/admin",
      expiresAt,
    });
  });
    // ---- moved from legacy/server.ts line 7474
  app.post("/api/auth/pos-handoff", (req, res) => {
    const caller = resolveCallerIdentity(req);
    const token = extractSessionToken(req);
    if (!caller.authenticated || !token || !activeSessions.has(token)) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const targetHotelId = String(req.body?.hotelId || caller.hotelId || "hotel-1").trim();
    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({ success: false, error: "Forbidden hotelId" });
    }
    const now = Date.now();
    for (const [k, v] of posHandoffNonces.entries()) {
      if (now > v.expiresAt) posHandoffNonces.delete(k);
    }
    const handoffCode = `otk_${now}_${crypto.randomBytes(12).toString("hex")}`;
    posHandoffNonces.set(handoffCode, {
      token,
      username: caller.username,
      role: caller.role,
      hotelId: targetHotelId,
      expiresAt: now + 5 * 60 * 1000,
    });
    return res.json({ success: true, handoffCode });
  });
    // ---- moved from legacy/server.ts line 7499
  app.post("/api/auth/pos-handoff/redeem", (req, res) => {
    const code = String(req.body?.handoffCode || "").trim();
    if (!code || !posHandoffNonces.has(code)) {
      return res.status(401).json({ success: false, error: "Invalid or expired POS handoff code" });
    }
    const entry = posHandoffNonces.get(code)!;
    posHandoffNonces.delete(code); // Strictly single-use
    if (Date.now() > entry.expiresAt || !activeSessions.has(entry.token)) {
      return res.status(401).json({ success: false, error: "Expired POS handoff session" });
    }
    return res.json({
      success: true,
      token: entry.token,
      username: entry.username,
      role: entry.role,
      hotelId: entry.hotelId,
    });
  });
    // ---- moved from legacy/server.ts line 7645
  // Step 1: Request 6-digit Email OTP for Forgot Password (Web + Mobile App)
  app.post("/api/auth/forgot-password/request-otp", async (req, res) => {
    const rateKey = `fp_otp_${String(req.ip || "global")}`;
    if (isRateLimited(rateKey, 8, 5 * 60_000)) {
      return res.status(429).json({
        success: false,
        error: "Too many OTP requests. Please wait a few minutes and try again.",
      });
    }

    const { identifier, username, portalMode } = req.body || {};
    const cleanId = String(username || identifier || "").trim();
    if (!cleanId) {
      return res.status(400).json({
        success: false,
        error: "Please enter your registered Login Username.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};

      const lookup = lookupAccountForPasswordReset(currentState, cleanId, portalMode);
      if (lookup.found === false) {
        return res.status(404).json({ success: false, error: lookup.error });
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const expiresInMinutes = 10;
      const portalLabel =
        portalMode === "mobile"
          ? "DirectStay Admin Mobile App"
          : portalMode === "hotelowner"
          ? "Hotel Owner Portal"
          : portalMode === "superadmin"
          ? "Super Admin Hub"
          : "DirectStay Admin Portal";

      const mailPayload = getPasswordResetOtpEmail({
        displayName: lookup.displayName,
        username: lookup.username,
        otp,
        expiresInMinutes,
        portalLabel,
      });

      const sendRes = await dispatchEmailNotification({
        hotelId: lookup.hotelId,
        eventType: "password_reset_otp",
        recipientEmail: lookup.email,
        subject: mailPayload.subject,
        textBody: mailPayload.text,
        htmlBody: mailPayload.html,
        forceResend: true,
      });

      if (!sendRes.delivered && !sendRes.dryRun) {
        return res.status(502).json({
          success: false,
          error: sendRes.reason || "Could not deliver OTP email right now. Please try again shortly.",
        });
      }

      const rec: PasswordResetOtpRecord = {
        otp,
        expiresAt: Date.now() + expiresInMinutes * 60_000,
        attempts: 0,
        accountType: lookup.accountType,
        targetId: lookup.targetId,
        hotelId: lookup.hotelId,
        email: lookup.email,
        displayName: lookup.displayName,
        username: lookup.username,
      };
      passwordResetOtpStore.set(cleanId.toLowerCase(), rec);
      passwordResetOtpStore.set(lookup.email.toLowerCase(), rec);
      passwordResetOtpStore.set(lookup.username.toLowerCase(), rec);

      const masked = maskEmailAddress(lookup.email);
      return res.json({
        success: true,
        maskedEmail: masked,
        expiresInMinutes,
        message: `6-digit verification OTP sent to ${masked} (valid for ${expiresInMinutes} mins).`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to send password reset OTP.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 7740
  // Step 2: Verify 6-digit OTP and reset password in MongoDB (Web + Mobile App)
  app.post("/api/auth/forgot-password/verify-reset", async (req, res) => {
    const rateKey = `fp_verify_${String(req.ip || "global")}`;
    if (isRateLimited(rateKey, 15, 5 * 60_000)) {
      return res.status(429).json({
        success: false,
        error: "Too many verification attempts. Please wait a few minutes.",
      });
    }

    const { identifier, username, email, otp, newPassword } = req.body || {};
    const cleanId = String(identifier || username || email || "").trim().toLowerCase();
    const cleanOtp = String(otp || "").trim();
    const cleanNewPass = String(newPassword || "").trim();

    if (!cleanId || !cleanOtp || !cleanNewPass) {
      return res.status(400).json({
        success: false,
        error: "Account identifier, 6-digit OTP, and new password are required.",
      });
    }
    if (cleanNewPass.length < 6) {
      return res.status(400).json({
        success: false,
        error: "New password must be at least 6 characters long.",
      });
    }

    const rec = passwordResetOtpStore.get(cleanId);
    if (!rec) {
      return res.status(400).json({
        success: false,
        error: "OTP expired or not requested. Please request a new OTP.",
      });
    }
    if (Date.now() > rec.expiresAt) {
      passwordResetOtpStore.delete(cleanId);
      passwordResetOtpStore.delete(rec.email.toLowerCase());
      passwordResetOtpStore.delete(rec.username.toLowerCase());
      return res.status(400).json({
        success: false,
        error: "This OTP has expired. Please request a fresh 6-digit OTP.",
      });
    }
    if (rec.attempts >= 5) {
      passwordResetOtpStore.delete(cleanId);
      passwordResetOtpStore.delete(rec.email.toLowerCase());
      passwordResetOtpStore.delete(rec.username.toLowerCase());
      return res.status(429).json({
        success: false,
        error: "Too many incorrect OTP attempts. Please request a new OTP.",
      });
    }
    if (rec.otp !== cleanOtp) {
      rec.attempts += 1;
      return res.status(400).json({
        success: false,
        error: `Invalid OTP. ${Math.max(0, 5 - rec.attempts)} attempt(s) remaining.`,
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const hashedNew = sha256(cleanNewPass);

        if (rec.accountType === "superadmin") {
          currentState.superAdminPass = hashedNew;
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
            { upsert: true }
          );
          return { status: 200, body: { success: true, message: "SuperAdmin password reset successfully." } };
        }

        if (rec.accountType === "hotel") {
          const hotelsList: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
          const idx = hotelsList.findIndex((h: any) => h && String(h.id) === rec.targetId);
          if (idx === -1) {
            return { status: 404, body: { success: false, error: "Hotel account no longer found." } };
          }
          const targetHotel = { ...hotelsList[idx], password: hashedNew, ownerPassword: hashedNew };
          hotelsList[idx] = targetHotel;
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
          return { status: 200, body: { success: true, message: "Password reset successfully! Please sign in with your new password." } };
        }

        // Staff account reset
        const staffList: any[] = Array.isArray(currentState.staff) ? currentState.staff : [];
        const sIdx = staffList.findIndex((s: any) => s && String(s.id) === rec.targetId);
        if (sIdx === -1) {
          return { status: 404, body: { success: false, error: "Staff account no longer found." } };
        }
        staffList[sIdx] = { ...staffList[sIdx], password: hashedNew, plainPassword: undefined };
        currentState.staff = staffList;

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: new Date().toISOString() },
          { upsert: true }
        );
        await syncAllDomainCollections(db, currentState, new Set(["staff"]));
        return { status: 200, body: { success: true, message: "Staff password reset successfully! Please sign in with your new password." } };
      });

      if (result.status === 200) {
        passwordResetOtpStore.delete(cleanId);
        passwordResetOtpStore.delete(rec.email.toLowerCase());
        passwordResetOtpStore.delete(rec.username.toLowerCase());
        // Non-blocking security confirmation email
        void dispatchEmailNotification({
          hotelId: rec.hotelId,
          eventType: "password_changed_confirmation",
          recipientEmail: rec.email,
          subject: "✅ DirectStay PMS Password Updated Successfully",
          textBody: `Hello ${rec.displayName},\n\nYour DirectStay PMS password for account "${rec.username}" was successfully updated on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}.\n\nIf you did not perform this change, contact support immediately at mail@directstay.online or WhatsApp +91 7978563771.`,
          forceResend: true,
        });
      }

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to update password.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 7894
  // Legacy unverified password recovery endpoint disabled — OTP verification is mandatory
  app.post("/api/auth/recover-password", async (_req, res) => {
    return res.status(400).json({
      success: false,
      error: "Direct password reset is disabled for security. Please use Forgot Password with 6-digit Email OTP sent to your registered email.",
    });
  });
    // ---- moved from legacy/server.ts line 8015
  // Invalidate server-side session token on logout
  app.post("/api/auth/logout", async (req, res) => {
    const token = String(req.headers["x-session-token"] || req.body?.token || "");
    const sess = token ? activeSessions.get(token) : undefined;
    const existed = token ? activeSessions.delete(token) : false;
    if (token) {
      revokedSessionTokens.add(token);
      await deleteSessionFromMongo(token);
    }

    if (sess && req.body?.recordAuditLog !== false) {
      await appendServerAuditLog({
        hotelId: sess.hotelId,
        action: "User Logout",
        details: `User "${sess.username}" (${sess.rawRole || sess.role}) logged out of ${
          sess.hotelId === "SUPERADMIN" ? "SuperAdmin Console" : `Hotel ${sess.hotelId}`
        }.`,
        caller: {
          authenticated: true,
          fromSession: true,
          username: sess.username,
          role: sess.role,
          rawRole: sess.rawRole || sess.role,
          hotelId: sess.hotelId,
        },
        entityType: "auth_session",
        entityId: sess.username,
        idPrefix: "AUD-AUTH",
      }).catch(() => {});
    }

    return res.json({
      success: true,
      invalidated: existed,
      message: "Session token invalidated.",
    });
  });
    // ---- moved from legacy/server.ts line 8519
  // Validate active session token
  app.get("/api/auth/session", (req, res) => {
    const token = String(req.headers["x-session-token"] || "");
    if (!token || !activeSessions.has(token)) {
      return res.status(401).json({
        success: false,
        authenticated: false,
        error: "Session expired or invalid.",
      });
    }
    const sess = activeSessions.get(token)!;
    if (Date.now() > sess.expiresAt) {
      activeSessions.delete(token);
      return res.status(401).json({
        success: false,
        authenticated: false,
        error: "Session token expired.",
      });
    }
    return res.json({
      success: true,
      authenticated: true,
      session: sess,
    });
  });
  }
}
