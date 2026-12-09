// HTTP routes of the "bookings" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { getGuestBookingConfirmationEmail } from "../email/email.service";
import { awaitPendingStateFlush } from "../../db/statePersistence";
import { mysqlPoolFromDb, queryBookingsPageSql } from "../../db/mysql/mysqlReadRepositories";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function registerBookingsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { dispatchEmailNotification, isCallerAuthorizedForHotel, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 8967
  // 3B. Dedicated Booking Email Dispatch & Tenant-Isolated Email Audit Logs
  app.post("/api/bookings/send-email", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required to dispatch booking emails.",
      });
    }

    const {
      hotelId,
      hotelName,
      eventType = "booking_confirmation",
      bookingId,
      guestName,
      recipientEmail,
      roomNumber,
      roomType,
      checkInDate,
      checkOutDate,
      nights,
      totalAmount,
      advanceAmount,
      pendingAmount,
      status,
      cancellationReason,
      dryRun,
      forceResend,
    } = req.body || {};

    const cleanBookingId = String(bookingId || "").trim();
    const cleanGuestName = String(guestName || "").trim();
    const cleanEmail = String(recipientEmail || "").trim();

    if (!cleanBookingId || !cleanGuestName || !cleanEmail) {
      return res.status(400).json({
        success: false,
        error: "bookingId, guestName, and recipientEmail are required.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: "Invalid recipientEmail format.",
      });
    }

    const targetHotelId = String(hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "").trim();
    if (!targetHotelId) {
      return res.status(400).json({
        success: false,
        error: "Target hotelId is required.",
      });
    }

    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Role "${caller.role}" (${caller.hotelId}) cannot send booking emails for hotel "${targetHotelId}".`,
      });
    }

    const resolvedHotelName = String(hotelName || "DirectStay Partner Hotel").trim();
    const bookingMailPayload = getGuestBookingConfirmationEmail({
      hotelName: resolvedHotelName,
      eventType: String(eventType),
      bookingId: cleanBookingId,
      guestName: cleanGuestName,
      roomNumber: roomNumber ? String(roomNumber) : undefined,
      roomType: roomType ? String(roomType) : undefined,
      checkInDate: checkInDate ? String(checkInDate) : "TBD",
      checkOutDate: checkOutDate ? String(checkOutDate) : undefined,
      nights: nights !== undefined ? Number(nights) : undefined,
      totalAmount: totalAmount !== undefined ? Number(totalAmount) : undefined,
      advanceAmount: advanceAmount !== undefined ? Number(advanceAmount) : undefined,
      pendingAmount: pendingAmount !== undefined ? Number(pendingAmount) : undefined,
      status: status ? String(status) : undefined,
      cancellationReason: cancellationReason ? String(cancellationReason) : undefined,
    });

    const headerDryRun =
      String(req.headers["x-email-dry-run"] || "").toLowerCase() === "true" ||
      String(req.headers["x-email-dry-run"] || "") === "1";

    const result = await dispatchEmailNotification({
      hotelId: targetHotelId,
      bookingId: cleanBookingId,
      guestName: cleanGuestName,
      roomNumber: roomNumber ? String(roomNumber) : undefined,
      checkInDate: checkInDate ? String(checkInDate) : undefined,
      checkOutDate: checkOutDate ? String(checkOutDate) : undefined,
      totalAmount: totalAmount !== undefined ? Number(totalAmount) : undefined,
      eventType: String(eventType),
      recipientEmail: cleanEmail,
      subject: bookingMailPayload.subject,
      textBody: bookingMailPayload.text,
      htmlBody: bookingMailPayload.html,
      dedupeKey: `bkg-email:${targetHotelId}:${cleanBookingId}:${eventType}:${cleanEmail}`,
      dryRun: Boolean(dryRun || headerDryRun),
      forceResend: Boolean(forceResend),
    });

    return res.status(200).json({
      success: true,
      delivered: result.delivered,
      dryRun: Boolean(result.dryRun),
      status: result.status,
      reason: result.reason,
      log: result.entry || null,
    });
  });
    // ---- moved from legacy/server.ts line 11977
  // =========================================================================
  // PAGINATED BOOKINGS API (/api/bookings) & UNIFIED PMS MODULE REST APIs
  // Supports server-side paginated queries with status filtering & search
  // =========================================================================
  app.get("/api/bookings", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const targetHotelId = String(req.query.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "hotel-1").trim();
    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot access bookings for hotel "${targetHotelId}".`,
      });
    }
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "10"), 10) || 10));
    const tab = String(req.query.tab || "all").toLowerCase();
    const search = String(req.query.search || "").trim().toLowerCase();
    const selectedDate = String(req.query.date || getTodayIst());

    try {
      const db = await getMongoDatabase();
      const pool = mysqlPoolFromDb(db);
      if (pool) {
        await awaitPendingStateFlush();
        const sqlRes = await queryBookingsPageSql(pool, {
          hotelId: targetHotelId,
          page,
          limit,
          tab,
          search,
          selectedDate,
        });
        const total = sqlRes.total;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        return res.json({
          success: true,
          data: sqlRes.items,
          bookings: sqlRes.items,
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasPrevPage: page > 1,
            hasNextPage: page < totalPages,
            counts: sqlRes.counts,
          },
        });
      }
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const rawBookings: any[] = Array.isArray(doc?.data?.bookings) ? doc.data.bookings : [];
      const hotelBookings = rawBookings.filter((b) => b && (!b.hotelId || b.hotelId === targetHotelId));

      const todayCount = hotelBookings.length;
      const upcomingCount = hotelBookings.filter((b) => !b.isCheckedIn && b.status === "Confirmed").length;
      const inHouseCount = hotelBookings.filter((b) => b.isCheckedIn && !b.isCheckedOut).length;
      const checkoutCount = hotelBookings.filter((b) => b.isCheckedOut || b.checkOutDate === selectedDate).length;

      let filtered = hotelBookings;
      if (tab === "upcoming") {
        filtered = filtered.filter((b) => !b.isCheckedIn && b.status === "Confirmed");
      } else if (tab === "checkin" || tab === "inhouse") {
        filtered = filtered.filter((b) => b.isCheckedIn && !b.isCheckedOut);
      } else if (tab === "checkout" || tab === "departures") {
        filtered = filtered.filter((b) => b.isCheckedOut || b.checkOutDate === selectedDate);
      }

      if (search) {
        filtered = filtered.filter((b) => {
          const name = String(b.customerName || "").toLowerCase();
          const bNo = String(b.bookingNo || "").toLowerCase();
          const mob = String(b.mobile || "");
          const rNo = String(b.roomNumber || "");
          const rNums = Array.isArray(b.roomNumbers) ? b.roomNumbers.map((r: any) => String(r)) : [];
          return name.includes(search) || bNo.includes(search) || mob.includes(search) || rNo.includes(search) || rNums.some((rn: string) => rn.includes(search));
        });
      }

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const skip = (page - 1) * limit;
      const items = filtered.slice(skip, skip + limit);

      return res.json({
        success: true,
        data: items,
        bookings: items,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasPrevPage: page > 1,
          hasNextPage: page < totalPages,
          counts: {
            today: todayCount,
            upcoming: upcomingCount,
            checkin: inHouseCount,
            checkout: checkoutCount,
            all: hotelBookings.length,
          },
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch paginated bookings" });
    }
  });
  }
}
