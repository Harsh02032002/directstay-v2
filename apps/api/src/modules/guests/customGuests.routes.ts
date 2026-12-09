// HTTP routes of the "guests" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { offloadAndPersist } from "../media/media.repository";
import { listCustomGuests, upsertCustomGuests, updateCustomGuest, deleteCustomGuest } from "./customGuests.repository";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function registerCustomGuestsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { pendingHotelCustomGuests, resolveAuthorizedHotelRequest } = legacyCtx;
    // ---- moved from legacy/server.ts line 5779
  app.get("/api/custom-guests", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const stored = await listCustomGuests(db, ctx.effectiveHotelId);
      const seen = new Set(stored.map((g) => String(g.id)));
      const pending = pendingHotelCustomGuests(ctx.effectiveHotelId).filter((g) => g && !seen.has(String(g.id)));
      return res.json({ success: true, hotelId: ctx.effectiveHotelId, guests: [...pending, ...stored] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to load guests" });
    }
  });
    // ---- moved from legacy/server.ts line 5793
  app.post("/api/custom-guests", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    const body = req.body || {};
    const incoming: any[] = Array.isArray(body.guests) ? body.guests : body.guest ? [body.guest] : [];
    if (incoming.length === 0 || incoming.some((g) => !g || !(String(g.name || "").trim() || String(g.mobile || "").trim()))) {
      return res.status(400).json({ success: false, error: "Guest name or mobile is required." });
    }
    try {
      const db = await getMongoDatabase();
      // ID proof photos go to the durable media store; the profile keeps only /api/media URLs (keeps lists light).
      // If storing a photo fails, the original data is kept so nothing is lost.
      const withMediaUrls = (await offloadAndPersist(db, incoming)).value;
      const saved = await upsertCustomGuests(
        db,
        ctx.effectiveHotelId,
        withMediaUrls.map((g: any) => ({ createdAt: getTodayIst(), ...g })),
        "replace"
      );
      return res.status(201).json({ success: true, guests: saved, guest: saved[0] || null });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to save guest" });
    }
  });
    // ---- moved from legacy/server.ts line 5818
  app.put("/api/custom-guests/:id", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const guestId = String(req.params.id || "").trim();
      let updated = await updateCustomGuest(db, ctx.effectiveHotelId, guestId, req.body?.guest || req.body || {});
      if (!updated) {
        // Not migrated yet (still on the hotel record): store it now with the edits applied
        const pending = pendingHotelCustomGuests(ctx.effectiveHotelId).find((g) => String(g?.id) === guestId);
        if (!pending) return res.status(404).json({ success: false, error: "Guest not found." });
        const { hotelId: _ignored, ...edits } = req.body?.guest || req.body || {};
        updated = (await upsertCustomGuests(db, ctx.effectiveHotelId, [{ ...pending, ...edits, id: guestId }], "replace"))[0];
      }
      return res.json({ success: true, guest: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to update guest" });
    }
  });
    // ---- moved from legacy/server.ts line 5838
  app.delete("/api/custom-guests/:id", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    try {
      const db = await getMongoDatabase();
      const deleted = await deleteCustomGuest(db, ctx.effectiveHotelId, String(req.params.id || "").trim());
      return res.json({ success: true, deleted });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to delete guest" });
    }
  });
  }
}
