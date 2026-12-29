// HTTP routes of the "public" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import { normalizeCouponCode, quotePlanWithCoupon } from "@directstay/shared/billing/platformCoupons";
import type { Express } from "express";
import zlib from "zlib";
import { getSuperAdminOnboardingAlertEmail, getHotelOnboardingEmail } from "../email/email.service";
import { IdempotencyConflictError } from "../../db/statePersistence";
import { executeAuthoritativeDigitalMenuOrder, executeAuthoritativePublicBooking } from "../stays/stays.service";
import { getMongoDatabase, sanitizeHotelForLoginResponse, sanitizeHotelForPublicBooking, sanitizeSystemWebsiteForResponse, syncAllDomainCollections } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { buildSelfOnboardHotel, chooseSelfOnboardHotelId } from './onboardSanitize';

export function registerPublicRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "early") {
    const { buildStayOpsDeps, offloadDataUrisToMediaUrls } = legacyCtx;
    // ---- moved from legacy/server.ts line 2295
  // Public read-only endpoint to poll hotel approval & subscription status on the Pending Approval / Expired screen
  app.get("/api/public/hotel-status/:hotelId", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      const rawId = String(req.params.hotelId || "").trim();
      const rawUser = String(req.query.username || "").trim().toLowerCase();
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawData = doc && doc.data ? doc.data : {};
      const hotelsList: any[] = Array.isArray(rawData.hotels) ? rawData.hotels : [];

      let targetHotel = hotelsList.find((h) => h && String(h.id) === rawId);
      if (!targetHotel && rawUser) {
        const matchingByUser = hotelsList.filter((h) => {
          if (!h) return false;
          const u = String(h.username || "").trim().toLowerCase();
          const ou = String(h.ownerUsername || "").trim().toLowerCase();
          const em = String(h.emailAddress || h.email || "").trim().toLowerCase();
          return rawUser === u || rawUser === ou || (em && rawUser === em);
        });
        targetHotel =
          matchingByUser.find((h) => (h.status || "Approved") === "Approved") ||
          matchingByUser[0] ||
          null;
      }

      if (!targetHotel) {
        return res.status(404).json({
          success: false,
          error: "Hotel property not found.",
        });
      }

      const status = targetHotel.status || "Approved";
      const subscriptionStatus = targetHotel.subscriptionStatus || "Active";
      const isExpired =
        subscriptionStatus === "Expired" ||
        Boolean(
          targetHotel.subscriptionEndDate &&
            new Date(targetHotel.subscriptionEndDate) <
              new Date(getTodayIst())
        );

      return res.json({
        success: true,
        hotelId: targetHotel.id,
        name: targetHotel.name,
        status,
        subscriptionStatus,
        subscriptionEndDate: targetHotel.subscriptionEndDate || null,
        isExpired,
        hotel: offloadDataUrisToMediaUrls(sanitizeHotelForLoginResponse(targetHotel)),
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to check hotel status",
      });
    }
  });
    // ---- moved from legacy/server.ts line 2358
  // Public read-only endpoint for landing page CMS & SaaS pricing packages (no sensitive or tenant data)
  app.get("/api/public/website-config", async (req, res) => {
    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawData = doc && doc.data ? doc.data : {};
      const slimPublic = offloadDataUrisToMediaUrls({
        systemWebsite: sanitizeSystemWebsiteForResponse(rawData.systemWebsite || null),
        customPages: Array.isArray(rawData.customPages) ? rawData.customPages : [],
        packages: Array.isArray(rawData.packages) ? rawData.packages : [],
      });
      const payloadJson = JSON.stringify({
        success: true,
        data: slimPublic,
        updatedAt: doc?.updatedAt || null,
      });
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=60");
      if (
        payloadJson.length > 4096 &&
        String(req.headers["accept-encoding"] || "").includes("gzip")
      ) {
        return zlib.gzip(Buffer.from(payloadJson, "utf8"), { level: 5 }, (gzErr, gzBuf) => {
          if (gzErr || !gzBuf) return res.send(payloadJson);
          res.setHeader("Content-Encoding", "gzip");
          res.setHeader("Vary", "Accept-Encoding");
          return res.send(gzBuf);
        });
      }
      return res.send(payloadJson);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load public website configuration",
      });
    }
  });
    // ---- moved from legacy/server.ts line 2398
  // Public Hotel-Specific Direct Booking & Availability Calendar Endpoint (Only returns this single hotel & its rooms)
  app.get("/api/public/hotel-booking/:hotelId", async (req, res) => {
    try {
      const requestedHotelId = String(req.params.hotelId || "").trim();
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawData = doc && doc.data ? doc.data : {};
      const hotelsList: any[] = Array.isArray(rawData.hotels) ? rawData.hotels : [];
      const roomsList: any[] = Array.isArray(rawData.rooms) ? rawData.rooms : [];
      const bookingsList: any[] = Array.isArray(rawData.bookings) ? rawData.bookings : [];

      const targetHotel =
        hotelsList.find((h) => h && h.id === requestedHotelId) ||
        hotelsList.find(
          (h) => h && String(h.name || "").toLowerCase() === requestedHotelId.toLowerCase()
        ) ||
        null;

      if (!targetHotel) {
        return res.status(404).json({
          success: false,
          error: "Hotel property not found.",
        });
      }

      const effectiveId = targetHotel.id;
      let hotelRooms = roomsList.filter((r) => r && r.hotelId === effectiveId);

      // If another hotel entry with the exact same name has rooms and this one has 0, or if 0 rooms exist, provide default rooms for this hotel
      if (hotelRooms.length === 0) {
        const sameNameHotel = hotelsList.find(
          (h) =>
            h &&
            h.id !== effectiveId &&
            String(h.name || "").trim().toLowerCase() ===
              String(targetHotel.name || "").trim().toLowerCase() &&
            roomsList.some((r) => r && r.hotelId === h.id)
        );
        if (sameNameHotel) {
          hotelRooms = roomsList
            .filter((r) => r && r.hotelId === sameNameHotel.id)
            .map((r) => ({ ...r, hotelId: effectiveId }));
        } else {
          hotelRooms = [
            {
              id: `${effectiveId}-rm-101`,
              hotelId: effectiveId,
              number: "101",
              category: "Deluxe Room",
              rate: 2500,
              extraPersonCharge: 500,
              status: "Available",
              floor: "1st Floor",
              bedType: "King Size Bed",
              maxOccupancy: 3,
              amenities: ["AC", "Free Wi-Fi", "Smart TV", "Breakfast Option"],
            },
            {
              id: `${effectiveId}-rm-102`,
              hotelId: effectiveId,
              number: "102",
              category: "Deluxe Room",
              rate: 2500,
              extraPersonCharge: 500,
              status: "Available",
              floor: "1st Floor",
              bedType: "King Size Bed",
              maxOccupancy: 3,
              amenities: ["AC", "Free Wi-Fi", "Smart TV"],
            },
            {
              id: `${effectiveId}-rm-201`,
              hotelId: effectiveId,
              number: "201",
              category: "Executive Room",
              rate: 3500,
              extraPersonCharge: 700,
              status: "Available",
              floor: "2nd Floor",
              bedType: "King Size Bed",
              maxOccupancy: 4,
              amenities: ["AC", "Free Wi-Fi", "Mini Bar", "Balcony View"],
            },
            {
              id: `${effectiveId}-rm-202`,
              hotelId: effectiveId,
              number: "202",
              category: "Standard Non-AC",
              rate: 1800,
              extraPersonCharge: 400,
              status: "Available",
              floor: "2nd Floor",
              bedType: "Queen Bed",
              maxOccupancy: 2,
              amenities: ["Free Wi-Fi", "LED TV", "Room Service"],
            },
          ];
        }
      }

      const hotelBookings = bookingsList
        .filter((b) => b && b.hotelId === effectiveId && b.status !== "Cancelled")
        .map((b) => ({
          id: b.id,
          hotelId: effectiveId,
          roomNumber: b.roomNumber,
          roomType: b.roomType,
          checkInDate: b.checkInDate,
          checkOutDate: b.checkOutDate,
          nights: b.nights,
          status: b.status,
          isCheckedIn: Boolean(b.isCheckedIn),
          isCompleted: Boolean(b.isCompleted),
        }));

      return res.json({
        success: true,
        data: {
          hotel: offloadDataUrisToMediaUrls(sanitizeHotelForPublicBooking(targetHotel)),
          rooms: hotelRooms,
          bookings: hotelBookings,
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load hotel public booking data",
      });
    }
  });
    // ---- moved from legacy/server.ts line 2531
  // Public Guest Direct Booking & Check-In Request Submission (Authoritative server quote & conflict check)
  app.post("/api/public/hotel-booking/:hotelId", async (req, res) => {
    try {
      const requestedHotelId = String(req.params.hotelId || "").trim();
      const { booking, idempotencyKey } = req.body || {};
      if (!booking || typeof booking !== "object") {
        return res.status(400).json({
          success: false,
          error: "Booking payload is required.",
        });
      }

      const db = await getMongoDatabase();
      const result = await executeAuthoritativePublicBooking(buildStayOpsDeps(db), {
        requestedHotelId,
        booking,
        idempotencyKey: idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(err instanceof IdempotencyConflictError ? 409 : 500).json({
        success: false,
        error: err?.message || "Failed to submit guest booking request",
      });
    }
  });
  }
  if (slot === "main") {
    const { broadcastSseEventToAuthorized, buildStayOpsDeps, dispatchEmailNotification, getEmailProviderConfig, isNotificationAuthorizedForCaller, sanitizeNotificationForClient } = legacyCtx;
    // ---- moved from legacy/server.ts line 5851
  // Validated Public Hotel Onboarding Endpoint (Trial & Paid Registration)
  app.post("/api/public/onboard", async (req, res) => {
    // Rooms, staff, policies, audit entries and notifications from this public form are ignored:
    // a new property starts empty and the server writes its own audit + SuperAdmin notice.
    const { hotel } = req.body || {};

    if (!hotel || typeof hotel !== "object") {
      return res.status(400).json({
        success: false,
        error: "Hotel onboarding payload is required.",
      });
    }

    const name = String(hotel.name || "").trim();
    const username = String(hotel.username || "").trim();
    const password = String(hotel.password || "").trim();
    const rawPlan = String(hotel.subscriptionPlan || hotel.plan || "Trial").trim();
    const normalizedPlan =
      rawPlan === "1 Year Pack" || rawPlan === "Yearly"
        ? "Yearly"
        : rawPlan === "6 Month Pack" || rawPlan === "HalfYearly"
        ? "HalfYearly"
        : rawPlan === "1 Month Pack" || rawPlan === "Monthly"
        ? "Monthly"
        : rawPlan === "7-Day Free Trial" || rawPlan === "Trial"
        ? "Trial"
        : rawPlan;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: "Hotel Name is required to onboard a property.",
      });
    }
    if (!username || username.length < 3) {
      return res.status(400).json({
        success: false,
        error: "Admin Username must be at least 3 characters.",
      });
    }
    if (!password) {
      return res.status(400).json({
        success: false,
        error: "Admin Password is required.",
      });
    }
    if (!["Trial", "Monthly", "HalfYearly", "Yearly"].includes(normalizedPlan)) {
      return res.status(400).json({
        success: false,
        error: `Invalid subscription plan "${rawPlan}".`,
      });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });

      const currentState = doc && doc.data ? doc.data : {};
      const existingHotels: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
      const existingStaff: any[] = Array.isArray(currentState.staff) ? currentState.staff : [];

      const lowerUser = username.toLowerCase();
      const duplicateHotelUser = existingHotels.some(
        (h) =>
          (h.username && String(h.username).trim().toLowerCase() === lowerUser) ||
          (h.ownerUsername && String(h.ownerUsername).trim().toLowerCase() === lowerUser)
      );
      const duplicateStaffUser = existingStaff.some(
        (s) => s.username && String(s.username).trim().toLowerCase() === lowerUser
      );

      if (duplicateHotelUser || duplicateStaffUser) {
        return res.status(409).json({
          success: false,
          error: `Username "${username}" is already registered. Please choose a unique username.`,
        });
      }

      const normPhone = (val: any) => String(val || "").replace(/\D/g, "").slice(-10);
      const normEmail = (val: any) => String(val || "").trim().toLowerCase();
      const incomingPhone = normPhone(hotel.phoneNumber || hotel.phone || hotel.whatsappNumber);
      const incomingEmail = normEmail(hotel.emailAddress || hotel.email);

      if (incomingPhone && incomingPhone.length >= 10) {
        const dupPhoneHotel = existingHotels.find(
          (h) =>
            h &&
            (normPhone(h.phoneNumber) === incomingPhone ||
              normPhone(h.whatsappNumber) === incomingPhone)
        );
        if (dupPhoneHotel) {
          return res.status(409).json({
            success: false,
            error: `Mobile number "${incomingPhone}" is already registered with another property (${dupPhoneHotel.name || "Existing Hotel"}). Duplicate phone numbers are not allowed.`,
          });
        }
      }

      if (incomingEmail) {
        const dupEmailHotel = existingHotels.find(
          (h) =>
            h &&

            normEmail(h.emailAddress || h.email) === incomingEmail
        );
        if (dupEmailHotel) {
          return res.status(409).json({
            success: false,
            error: `Email ID "${incomingEmail}" is already registered with another property (${dupEmailHotel.name || "Existing Hotel"}). Duplicate email addresses are not allowed.`,
          });
        }
      }

      const hotelId = chooseSelfOnboardHotelId(
        hotel.id,
        new Set(existingHotels.map((h) => String(h?.id || ""))),
      );
      if (!hotelId) {
        return res.status(409).json({
          success: false,
          error: "This property ID is already registered. Please refresh the page and try again.",
        });
      }
      const newHotel: any = buildSelfOnboardHotel({
        hotel,
        hotelId,
        name,
        username,
        plan: normalizedPlan,
        todayYmd: getTodayIst(),
      });

      // Coupon typed on the form: checked again here, and the payment amounts are worked out by the server.
      const couponCode = normalizeCouponCode(hotel?.renewalRequest?.couponCode);
      let couponsAfter: any[] | null = null;
      if (couponCode && newHotel.renewalRequest) {
        const coupons: any[] = Array.isArray(currentState.platformCoupons) ? currentState.platformCoupons : [];
        const rr = newHotel.renewalRequest;
        const quote = quotePlanWithCoupon({
          coupons,
          code: couponCode,
          plan: normalizedPlan,
          baseAmount: Number(rr.baseAmount) || 0,
          todayYmd: getTodayIst(),
        });
        if (!quote.ok) {
          return res.status(400).json({ success: false, error: quote.error || "Coupon is not valid." });
        }
        Object.assign(rr, {
          couponCode,
          couponDiscount: quote.discount,
          baseAmount: quote.baseAmount,
          gstRate: quote.gstRate,
          gstAmount: quote.gstAmount,
          cgstAmount: quote.cgstAmount,
          sgstAmount: quote.sgstAmount,
          totalAmount: quote.totalAmount,
          requestedAmount: quote.totalAmount,
        });
        newHotel.subscriptionCouponCode = couponCode;
        couponsAfter = coupons.map((c) => (c && c.code === couponCode ? { ...c, usedCount: (Number(c.usedCount) || 0) + 1 } : c));
      }

      const taggedRooms: any[] = [];
      const taggedStaff: any[] = [];
      const taggedPolicies: any[] = [];
      const auditLog = {
        id: `AUD-ONB-${hotelId}`,
        hotelId,
        action: "Property Onboarded",
        performedBy: "SaaS Onboarding Wizard",
        details: `Self-onboarded property "${name}" on ${normalizedPlan} package (awaiting SuperAdmin approval).`,
        dateTime: new Date().toISOString(),
      };

      const nowStr = new Date().toISOString().replace("T", " ").slice(0, 16);
      const saRegNotification = {
              id: `NTF-SA-REG-${hotelId}`,
              hotelId: "SUPERADMIN",
              recipientRole: "SuperAdmin",
              title: `New Property Registration: ${name}`,
              message: `${name} (${normalizedPlan} Plan) registered via self-onboarding and awaits Super Admin approval.`,
              type: "registration",
              severity: "info",
              isRead: false,
              createdAt: nowStr,
              linkPath: "/superadmin/hotels",
              entityId: hotelId,
              dedupeKey: `SUPERADMIN:registration:${hotelId}`,
            };

      const hotelWelcomeNotification = {
        id: `NTF-WELCOME-${hotelId}`,
        hotelId,
        recipientRole: "All",
        title: `Welcome to DirectStay PMS: ${name}`,
        message: `Your property "${name}" (${normalizedPlan} plan) has been registered with ${taggedRooms.length} rooms.`,
        type: "registration",
        severity: "success",
        isRead: false,
        createdAt: nowStr,
        linkPath: "/hotelowner/property",
        entityId: hotelId,
        dedupeKey: `${hotelId}:registration:welcome`,
      };

      const existingNotifs: any[] = Array.isArray(currentState.notifications)
        ? currentState.notifications
        : [];

      const updatedState = {
        ...currentState,
        hotels: [...existingHotels, newHotel],
        rooms: [...(Array.isArray(currentState.rooms) ? currentState.rooms : []), ...taggedRooms],
        staff: [...existingStaff, ...taggedStaff],
        policies: [
          ...(Array.isArray(currentState.policies) ? currentState.policies : []),
          ...taggedPolicies,
        ],
        auditLogs: auditLog
          ? [{ ...auditLog, hotelId }, ...(Array.isArray(currentState.auditLogs) ? currentState.auditLogs : [])]
          : currentState.auditLogs || [],
        notifications: [saRegNotification, hotelWelcomeNotification, ...existingNotifs],
        ...(couponsAfter ? { platformCoupons: couponsAfter } : {}),
      };

      await db.collection("pms_app_state").replaceOne(
        { _id: "FULL_PMS_BACKUP" as any },
        {
          _id: "FULL_PMS_BACKUP" as any,
          data: updatedState,
          updatedAt: new Date().toISOString(),
        },
        { upsert: true }
      );

      await syncAllDomainCollections(db, updatedState);

      // Broadcast real-time SSE notifications to connected SuperAdmin and tenant sessions
      for (const n of [saRegNotification, hotelWelcomeNotification]) {
        const clean = sanitizeNotificationForClient(n);
        broadcastSseEventToAuthorized("notification", clean, (client) =>
          isNotificationAuthorizedForCaller(clean, client.role, client.hotelId)
        );
      }

      // Non-blocking transactional email dispatch: #2 Hotel Owner Welcome + #1 SuperAdmin Onboarding Alert
      const recipientEmail = String(newHotel.emailAddress || newHotel.email || "").trim();
      const saAlertEmail = String(
        process.env.SUPERADMIN_ALERT_EMAIL || getEmailProviderConfig().smtpUser || "mail@directstay.online"
      ).trim();

      const ownerEmailPayload = getHotelOnboardingEmail({
        name: String(name || "DirectStay Hotel"),
        ownerName: String(newHotel.ownerName || newHotel.contactPerson || "Hotel Owner"),
        phone: String(newHotel.phoneNumber || newHotel.phone || ""),
        email: recipientEmail,
        city: String(newHotel.city || newHotel.address || "India"),
        roomsCount: taggedRooms.length || 10,
        planName: String(normalizedPlan || "Trial"),
      });

      const saAlertPayload = getSuperAdminOnboardingAlertEmail({
        name: String(name || "DirectStay Hotel"),
        ownerName: String(newHotel.ownerName || newHotel.contactPerson || "Hotel Owner"),
        phone: String(newHotel.phoneNumber || newHotel.phone || ""),
        email: recipientEmail || "Not provided",
        city: String(newHotel.city || newHotel.address || "India"),
        roomsCount: taggedRooms.length || 10,
        planName: String(normalizedPlan || "Trial"),
        superAdminUrl: "https://directstay.online/superadmin",
      });

      const ownerEmailPromise = recipientEmail
        ? dispatchEmailNotification({
            hotelId,
            eventType: "hotel_onboarding",
            recipientEmail,
            subject: ownerEmailPayload.subject,
            textBody: ownerEmailPayload.text,
            htmlBody: ownerEmailPayload.html,
            dedupeKey: `email:registration:${hotelId}`,
          })
        : Promise.resolve({ delivered: false, status: "skipped_unconfigured" });

      const saAlertPromise = saAlertEmail
        ? dispatchEmailNotification({
            hotelId,
            eventType: "superadmin_onboarding_alert",
            recipientEmail: saAlertEmail,
            subject: saAlertPayload.subject,
            textBody: saAlertPayload.text,
            htmlBody: saAlertPayload.html,
            dedupeKey: `email:sa-registration:${hotelId}`,
          })
        : Promise.resolve({ delivered: false, status: "skipped_unconfigured" });

      const [emailResult] = await Promise.all([ownerEmailPromise, saAlertPromise]);

      const { password: _pw, ownerPassword: _opw, ...sanitizedHotel } = newHotel;
      return res.status(201).json({
        success: true,
        hotelId,
        hotel: sanitizedHotel,
        roomsCreated: taggedRooms.length,
        emailNotification: emailResult,
        message: `Property "${name}" onboarded and persisted to MongoDB Atlas.`,
      });
    } catch (err: any) {
      console.error("Onboarding persistence error:", err.message);
      return res.status(500).json({
        success: false,
        error: "Failed to onboard hotel property.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10480
  // =========================================================================
  // PUBLIC QR DIGITAL MENU & ROOM ORDERING APIs
  // =========================================================================
  app.get("/api/public/digital-menu", async (req, res) => {
    const targetHotelId = String(req.query.hotelId || "hotel-1").trim();
    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const hotels: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
      const matchedHotel =
        hotels.find((h) => h && h.id === targetHotelId) || hotels[0] || null;
      const hotelName =
        matchedHotel?.name ||
        currentState.hotelSettings?.name ||
        "Hotel Room Service";

      const allPosItems: any[] = Array.isArray(currentState.posItems)
        ? currentState.posItems
        : [];
      const items = allPosItems.filter(
        (i) => i && ((i.hotelId || "hotel-1") === targetHotelId || !i.hotelId)
      );

      const allRooms: any[] = Array.isArray(currentState.rooms)
        ? currentState.rooms
        : [];
      const rooms = allRooms.filter(
        (r) => r && ((r.hotelId || "hotel-1") === targetHotelId || !r.hotelId)
      );

      return res.json({
        success: true,
        hotelId: targetHotelId,
        hotelName,
        isGstEnabled: matchedHotel?.isGstEnabled !== false,
        foodGstRate: matchedHotel?.isGstEnabled === false ? 0 : Number(matchedHotel?.foodGstRate ?? matchedHotel?.defaultGstRate ?? 5),
        items,
        rooms,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to fetch digital menu",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10527
  app.post("/api/public/digital-menu/order", async (req, res) => {
    const { hotelId, order, idempotencyKey } = req.body || {};
    const targetHotelId = String(hotelId || order?.hotelId || "").trim();
    if (!targetHotelId) {
      return res.status(400).json({ success: false, error: "Hotel ID is required." });
    }
    try {
      const db = await getMongoDatabase();
      const out = await executeAuthoritativeDigitalMenuOrder(buildStayOpsDeps(db), {
        targetHotelId,
        order,
        idempotencyKey: idempotencyKey || (req.headers["x-idempotency-key"] as string | undefined),
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return res.status(err instanceof IdempotencyConflictError ? 409 : 500).json({
        success: false,
        error: err?.message || "Failed to save digital menu order",
      });
    }
  });
  }
}
