// HTTP routes of the "grc" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerGrcRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { allocateAtomicGrcFromDb, parseGrcSeqNumber, resolveCallerIdentity, resolveFinancialYearParts } = legacyCtx;
    // ---- moved from legacy/server.ts line 3510
  // Atomic GRC Number Allocation API (concurrency-safe across simultaneous requests & tabs)
  app.post("/api/grc/allocate", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Valid authentication session required to allocate GRC numbers.",
      });
    }

    const body = req.body || {};
    const requestedHotelId = String(body.hotelId || "").trim();
    const hotelId =
      caller.role === "SuperAdmin" && requestedHotelId
        ? requestedHotelId
        : String(caller.hotelId || requestedHotelId || "hotel-1");

    if (
      requestedHotelId &&
      caller.role !== "SuperAdmin" &&
      caller.hotelId &&
      caller.hotelId !== requestedHotelId
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cannot allocate GRC number for another property.",
      });
    }

    const checkinId = String(body.checkinId || "").trim() || null;
    const bookingId = String(body.bookingId || "").trim() || null;

    try {
      const db = await getMongoDatabase();
      const stateDoc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const stateData = stateDoc && stateDoc.data ? stateDoc.data : {};

      const checkinsArr: any[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
      const bookingsArr: any[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
      const hotelsArr: any[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
      const hotelObj = hotelsArr.find((h: any) => h && h.id === hotelId);

      // Idempotency: If this check-in or booking already has an issued GRC, preserve it (never renumber silently)
      if (checkinId || bookingId) {
        const existingChk = checkinsArr.find(
          (c: any) =>
            c &&
            String(c.hotelId || "hotel-1") === hotelId &&
            ((checkinId && String(c.id || "") === checkinId) ||
              (bookingId && (String(c.id || "") === bookingId || String(c.bookingId || "") === bookingId))) &&
            String(c.grcNumber || "").trim()
        );
        if (existingChk?.grcNumber) {
          return res.json({
            success: true,
            grcNumber: String(existingChk.grcNumber).trim(),
            sequence: parseGrcSeqNumber(existingChk.grcNumber),
            alreadyAssigned: true,
          });
        }
        const existingBkg = bookingsArr.find(
          (b: any) =>
            b &&
            String(b.hotelId || "hotel-1") === hotelId &&
            ((bookingId && String(b.id || "") === bookingId) ||
              (checkinId && String(b.id || "") === checkinId)) &&
            String(b.grcNumber || "").trim()
        );
        if (existingBkg?.grcNumber) {
          return res.json({
            success: true,
            grcNumber: String(existingBkg.grcNumber).trim(),
            sequence: parseGrcSeqNumber(existingBkg.grcNumber),
            alreadyAssigned: true,
          });
        }
      }

      const fyParts = resolveFinancialYearParts(
        new Date(),
        body.financialYear || body.year || null
      );
      const existingUsedSet = new Set<string>();
      let existingMaxSeq = 0;
      const fySuffixRe = new RegExp(`/${fyParts.fyShortYear}(?:-\\d{2})?$`, "i");
      for (const rec of [...checkinsArr, ...bookingsArr]) {
        if (!rec || String(rec.hotelId || "hotel-1") !== hotelId) continue;
        const g = String(rec.grcNumber || "").trim();
        if (!g) continue;
        existingUsedSet.add(g.toUpperCase());
        if (fySuffixRe.test(g)) {
          const s = parseGrcSeqNumber(g);
          if (s > existingMaxSeq) existingMaxSeq = s;
        }
      }

      const prefix = String(body.prefix || hotelObj?.grcPrefix || "GRC").replace(/[-/\s]+$/, "") || "GRC";
      const allocated = await allocateAtomicGrcFromDb(db, {
        hotelId,
        prefix,
        financialYear: fyParts.fyLabel,
        yr2: fyParts.fyShortYear,
        existingMaxSeq,
        minSeq: Number(hotelObj?.nextGrcSequence || 1),
        checkinId,
        bookingId,
        existingUsedSet,
      });

      return res.json({
        success: true,
        grcNumber: allocated.grcNumber,
        sequence: allocated.sequence,
        financialYear: allocated.financialYear,
        alreadyAssigned: false,
      });
    } catch (err: any) {
      console.error("[GRC Allocate] Error:", err);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to allocate GRC number.",
      });
    }
  });
  }
}
