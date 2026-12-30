// HTTP routes of the "ota" area — thin route registration delegating to modular OTA controllers.
import type { Express } from "express";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { createOtaChannelsController } from "./ota.channels.controller";
import { createOtaInventoryController } from "./ota.inventory.controller";
import { createOtaSyncController } from "./ota.sync.controller";
import { createOtaWebhookController } from "./ota.webhook.controller";
import { createOtaAiosellController } from "./ota.aiosell.controller";
import { createOtaRateCalendarController } from "./ota.rateCalendar.controller";

export function registerOtaRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot !== "main") return;
  const channels = createOtaChannelsController(legacyCtx);
  const inventory = createOtaInventoryController(legacyCtx);
  const sync = createOtaSyncController(legacyCtx);
  const webhook = createOtaWebhookController(legacyCtx);
  const aiosell = createOtaAiosellController(legacyCtx);
  const rateCalendar = createOtaRateCalendarController(legacyCtx);

  app.post("/api/ota/sandbox-partner/:channel/:action", channels.sandboxPartner);
  app.get("/api/ota/state", channels.getOtaState);
  app.get("/api/ota/fetch-room-types/:channelBadge", channels.fetchRoomTypes);
  app.post("/api/ota/credentials", channels.saveCredentials);
  app.post("/api/ota/test-connection", channels.testConnection);
  app.post("/api/ota/toggle-connection", inventory.toggleConnection);
  app.post("/api/ota/mappings", inventory.saveMapping);
  app.delete("/api/ota/mappings/:id", inventory.deleteMapping);
  app.post("/api/ota/rates", inventory.saveRates);
  app.post("/api/ota/rates/bulk", inventory.saveBulkRates);
  app.post("/api/ota/inventory/allocation", inventory.saveInventoryAllocation);
  app.get("/api/ota/calendar-rates", rateCalendar.getCalendarRatesForDate);
  app.post("/api/ota/rate-calendar", rateCalendar.saveRateCalendar);
  app.post("/api/ota/rate-plans", rateCalendar.saveRatePlans);
  app.post("/api/ota/push", sync.pushOtaInventory);
  app.post("/api/ota/logs/:logId/retry", sync.retryOtaLog);
  app.post("/api/webhooks/ota/:channel", webhook.handleOtaWebhook);
  app.post("/api/ota/settlements", sync.saveSettlement);
  app.get("/api/ota/aiosell/config", aiosell.getAiosellConfig);
  app.post("/api/ota/aiosell/config", aiosell.saveAiosellConfig);
  app.post("/api/ota/aiosell/fetch", aiosell.fetchAiosell);
  app.post("/api/ota/aiosell/push", aiosell.pushAiosell);
  app.get(["/api/ota/aiosell/webhook", "/api/webhooks/aiosell"], aiosell.getAiosellWebhookInfo);
  app.post(["/api/ota/aiosell/webhook", "/api/webhooks/aiosell"], aiosell.handleAiosellWebhook);
}
