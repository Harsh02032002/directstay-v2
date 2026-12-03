// HTTP routes of the "state" area — thin route registration delegating to state controllers.
import type { Express } from "express";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { createStateController } from "./state.controller";
import { createStateSyncController } from "./state.sync.controller";

export function registerStateRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "early") {
    const ctrl = createStateController(legacyCtx);
    app.get("/api/db/status", ctrl.getDbStatus);
    app.post("/api/db/test", ctrl.testDbConnection);
    app.get("/api/db/state", ctrl.getDbState);
  }
  if (slot === "main") {
    const syncCtrl = createStateSyncController(legacyCtx);
    const ctrl = createStateController(legacyCtx);
    app.post("/api/db/sync", syncCtrl.syncDbState);
    app.get("/api/db/revision", ctrl.getDbRevision);
  }
}
