// HTTP routes of the "tenant" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { awaitPendingStateFlush } from "../../db/statePersistence";
import { mysqlPoolFromDb, queryTenantRecordsSql } from "../../db/mysql/mysqlReadRepositories";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerTenantRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 8618
  // Backend Role & Tenant Isolation Guard Endpoint
  app.get("/api/tenant/:hotelId/records", async (req, res) => {
    const requestedHotelId = req.params.hotelId;
    const caller = resolveCallerIdentity(req);

    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Missing or invalid authentication session.",
      });
    }

    // Strict tenant isolation: non-SuperAdmin users cannot query another hotel's records
    if (caller.role !== "SuperAdmin" && caller.hotelId !== requestedHotelId) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Tenant isolation violation. Role "${caller.rawRole || caller.role}" assigned to "${caller.hotelId}" cannot access records of "${requestedHotelId}".`,
      });
    }

    try {
      const db = await getMongoDatabase();
      const pool = mysqlPoolFromDb(db);
      const { rooms, bookings, invoices, expenses, staff } = pool
        ? (await awaitPendingStateFlush(), await queryTenantRecordsSql(pool, requestedHotelId))
        : await (async () => {
            const [r, b, inv, exp, stf] = await Promise.all([
              db.collection("rooms").find({ hotelId: requestedHotelId }).toArray(),
              db.collection("bookings").find({ hotelId: requestedHotelId }).toArray(),
              db.collection("invoices").find({ hotelId: requestedHotelId }).toArray(),
              db.collection("expenses").find({ hotelId: requestedHotelId }).toArray(),
              db
                .collection("staff")
                .find({ hotelId: requestedHotelId }, { projection: { password: 0 } })
                .toArray(),
            ]);
            return { rooms: r, bookings: b, invoices: inv, expenses: exp, staff: stf };
          })();

      return res.json({
        success: true,
        hotelId: requestedHotelId,
        counts: {
          rooms: rooms.length,
          bookings: bookings.length,
          invoices: invoices.length,
          expenses: expenses.length,
          staff: staff.length,
        },
        data: { rooms, bookings, invoices, expenses, staff },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to fetch tenant records",
      });
    }
  });
  }
}
