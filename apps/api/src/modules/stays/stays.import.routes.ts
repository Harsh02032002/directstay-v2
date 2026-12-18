import type { Express } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { executeReservationImport } from "./stays.import.service";
import { executeBulkImport, IMPORT_KINDS, type ImportKind } from "./stays.importMore.service";

const IMPORT_ROLES = new Set(["superadmin", "admin", "owner", "manager", "hotelowner"]);

/** POST /api/import/reservations  { rows: [...], dryRun?: boolean } — preview (dryRun) or save Excel reservations. */
export function registerReservationImportRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { buildStayOpsDeps, resolveAuthorizedHotelRequest } = legacyCtx as any;
  app.post("/api/import/reservations", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    const role = String(ctx.caller?.role || "").toLowerCase().replace(/[\s_-]/g, "");
    if (!IMPORT_ROLES.has(role)) {
      return res.status(403).json({ success: false, error: "Only the hotel owner, admin or manager can import reservations." });
    }
    try {
      const db = await getMongoDatabase();
      const out = await executeReservationImport(buildStayOpsDeps(db), {
        hotelId: ctx.effectiveHotelId,
        rows: Array.isArray(req.body?.rows) ? req.body.rows : [],
        dryRun: req.body?.dryRun !== false,
        actorName: String(ctx.caller?.username || ctx.caller?.name || "Staff"),
        actorRole: String(ctx.caller?.role || ""),
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Import failed" });
    }
  });

  /** POST /api/import/:kind  (menu | posOrders | rooms | expenses | inventory | vendors)  { rows, dryRun? } */
  app.post("/api/import/:kind", async (req, res) => {
    const kind = String(req.params.kind || "") as ImportKind;
    if (!IMPORT_KINDS.includes(kind)) return res.status(404).json({ success: false, error: "Unknown import type." });
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    const role = String(ctx.caller?.role || "").toLowerCase().replace(/[\s_-]/g, "");
    if (!IMPORT_ROLES.has(role)) {
      return res.status(403).json({ success: false, error: "Only the hotel owner, admin or manager can import data." });
    }
    try {
      const db = await getMongoDatabase();
      const out = await executeBulkImport(buildStayOpsDeps(db), {
        kind,
        hotelId: ctx.effectiveHotelId,
        rows: Array.isArray(req.body?.rows) ? req.body.rows : [],
        dryRun: req.body?.dryRun !== false,
        caller: ctx.caller,
        actorName: String(ctx.caller?.username || ctx.caller?.name || "Staff"),
        actorRole: String(ctx.caller?.role || ""),
      });
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Import failed" });
    }
  });
}
