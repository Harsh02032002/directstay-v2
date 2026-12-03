// HTTP routes of the "reports" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { buildAuthoritativeDailyCollectionReport } from "../finance/finance.service";
import { dispatchDailySalesReportForHotel, getClockPartsInTimeZone, normalizeDailySalesSchedule } from "../../jobs/dailySalesEmail.job";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerReportsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { SALES_EMAIL_ADMIN_ROLES, buildStayOpsDeps, dispatchEmailNotification, handleClosingRoute, handleSaveDailySalesSchedule, verifyFinanceAccess } = legacyCtx;
    // ---- moved from legacy/server.ts line 10730
  app.get("/api/reports/daily-collection", async (req, res) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const report = await buildAuthoritativeDailyCollectionReport(db, {
        hotelId: auth.effectiveHotelId,
        selectedDate: req.query.date ? String(req.query.date) : undefined,
        fromDate: req.query.fromDate ? String(req.query.fromDate) : undefined,
        toDate: req.query.toDate ? String(req.query.toDate) : undefined,
        searchTerm: req.query.search ? String(req.query.search) : "",
      });
      return res.status(200).json({ success: true, ...report });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to generate Daily Collection report",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10777
  app.post("/api/reports/daily-closing", handleClosingRoute("daily_closing"));
    // ---- moved from legacy/server.ts line 10778
  app.post("/api/reports/night-audit", handleClosingRoute("night_audit"));
    // ---- moved from legacy/server.ts line 10783
  app.get("/api/reports/daily-sales-email/schedule", async (req, res) => {
    const auth = verifyFinanceAccess(req, SALES_EMAIL_ADMIN_ROLES);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const doc: any = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const hotelsList: any[] = Array.isArray(doc?.data?.hotels) ? doc.data.hotels : [];
      const hotel = hotelsList.find((h) => h && String(h.id) === auth.effectiveHotelId);
      if (!hotel) {
        return res.status(404).json({ success: false, error: "Hotel property not found." });
      }
      const schedule = normalizeDailySalesSchedule(hotel.dailySalesReportSchedule, hotel);
      const serverClock = getClockPartsInTimeZone(new Date(), schedule.timeZone || "Asia/Kolkata");
      return res.status(200).json({
        success: true,
        hotelId: auth.effectiveHotelId,
        schedule,
        serverClock,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load daily sales email schedule.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10829
  app.put("/api/reports/daily-sales-email/schedule", handleSaveDailySalesSchedule);
    // ---- moved from legacy/server.ts line 10830
  app.post("/api/reports/daily-sales-email/schedule", handleSaveDailySalesSchedule);
    // ---- moved from legacy/server.ts line 10832
  app.post("/api/reports/daily-sales-email/send-now", async (req, res) => {
    const auth = verifyFinanceAccess(req, SALES_EMAIL_ADMIN_ROLES);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const doc: any = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const stateData: any = doc?.data || {};
      const hotelsList: any[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
      const hotel = hotelsList.find((h) => h && String(h.id) === auth.effectiveHotelId);
      if (!hotel) {
        return res.status(404).json({ success: false, error: "Hotel property not found." });
      }
      const out = await dispatchDailySalesReportForHotel({
        deps: buildStayOpsDeps(db),
        dispatchEmail: dispatchEmailNotification,
        hotel,
        stateData,
        dateYmd: req.body?.date ? String(req.body.date).slice(0, 10) : undefined,
        recipientEmailOverride: req.body?.recipientEmail ? String(req.body.recipientEmail) : undefined,
        triggerSource: "manual",
      });
      return res.status(out.status || (out.ok ? 200 : 400)).json({ success: out.ok, ...out });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to send Daily Sales Report email.",
      });
    }
  });
  }
}
