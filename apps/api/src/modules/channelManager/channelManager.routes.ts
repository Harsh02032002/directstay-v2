// Channel Manager add-on: a hotel without Channel Manager in its plan can ask to buy it (₹12,000 incl. GST) by
// sending its UPI / bank reference; SuperAdmin verifies it from the renewal payments list (verify-payment), which
// turns Channel Manager on. A hotel with Channel Manager fills in the property details DirectStay needs to set the
// property up on the channel manager.
import type { Express } from "express";
import { getMongoDatabase, syncCollectionDocs, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";
import {
  channelManagerAddonPricing,
  hotelHasChannelManager,
  sanitizeChannelManagerDetails,
} from "@directstay/shared/billing/channelManagerAddon";

export const CHANNEL_MANAGER_ADDON_KIND = "ChannelManagerAddon";

export function registerChannelManagerRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { persistNotificationsBatch, resolveCallerIdentity } = legacyCtx;

  const callerHotel = (req: any) => {
    const caller = resolveCallerIdentity(req);
    if (!caller?.authenticated || !caller.role) return { error: { status: 401, msg: "Please sign in again." } } as const;
    if (caller.role === "SuperAdmin") return { error: { status: 403, msg: "Open this from the hotel login." } } as const;
    const hotelId = String(caller.hotelId || "").trim();
    if (!hotelId) return { error: { status: 400, msg: "Hotel not found for this login." } } as const;
    const isOwnerOrAdmin = ["Admin", "HotelOwner", "Manager"].includes(String(caller.role));
    if (!isOwnerOrAdmin) return { error: { status: 403, msg: "Only the hotel owner, admin or manager can do this." } } as const;
    return { caller, hotelId } as const;
  };

  const loadState = async () => {
    const db = await getMongoDatabase();
    const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
    return { db, state: (doc && doc.data) || {} };
  };
  const saveState = async (db: any, state: any) => {
    await db.collection("pms_app_state").replaceOne(
      { _id: "FULL_PMS_BACKUP" as any },
      { _id: "FULL_PMS_BACKUP" as any, data: state, updatedAt: new Date().toISOString() },
      { upsert: true }
    );
    await syncCollectionDocs(db, "hotels", state.hotels);
  };

  const statusOf = (hotel: any, packages: any[]) => {
    const payments: any[] = Array.isArray(hotel?.subscriptionPayments) ? hotel.subscriptionPayments : [];
    const pending = payments.find((p) => p && p.kind === CHANNEL_MANAGER_ADDON_KIND && p.status === "Pending");
    return {
      hasChannelManager: hotelHasChannelManager(hotel, packages),
      pricing: channelManagerAddonPricing(),
      pendingRequest: pending
        ? { id: pending.id, utrNumber: pending.utrNumber, date: pending.date, totalAmount: pending.totalAmount }
        : null,
      details: hotel?.channelManagerDetails || null,
    };
  };

  app.get("/api/channel-manager/status", async (req, res) => {
    const who = callerHotel(req);
    if ("error" in who && who.error) return res.status(who.error.status).json({ success: false, error: who.error.msg });
    try {
      const { state } = await loadState();
      const hotel = (state.hotels || []).find((h: any) => h && h.id === who.hotelId);
      if (!hotel) return res.status(404).json({ success: false, error: "Hotel not found." });
      return res.json({ success: true, ...statusOf(hotel, state.packages || []) });
    } catch {
      return res.status(500).json({ success: false, error: "Could not read Channel Manager status." });
    }
  });

  app.post("/api/channel-manager/purchase-request", async (req, res) => {
    const who = callerHotel(req);
    if ("error" in who && who.error) return res.status(who.error.status).json({ success: false, error: who.error.msg });
    const utr = String(req.body?.utrNumber || "").trim();
    if (utr.length < 6 || utr.length > 60) {
      return res.status(400).json({ success: false, error: "Enter the UTR / payment reference (at least 6 characters)." });
    }
    const paymentMethod = String(req.body?.paymentMethod || "UPI").slice(0, 40);
    try {
      const result = await withStateWriteLock(async () => {
        const { db, state } = await loadState();
        const hotels: any[] = Array.isArray(state.hotels) ? state.hotels : [];
        const hotel = hotels.find((h) => h && h.id === who.hotelId);
        if (!hotel) return { status: 404, body: { success: false, error: "Hotel not found." } };
        if (hotelHasChannelManager(hotel, state.packages || [])) {
          return { status: 409, body: { success: false, error: "Channel Manager is already active for this hotel." } };
        }
        const sameRef = (p: any) => String(p?.utrNumber || p?.referenceNo || "").trim().toLowerCase() === utr.toLowerCase();
        const usedRef =
          (Array.isArray(state.ownerPayments) ? state.ownerPayments : []).some(sameRef) ||
          hotels.some((h) => Array.isArray(h?.subscriptionPayments) && h.subscriptionPayments.some(sameRef));
        if (usedRef) return { status: 409, body: { success: false, error: `Payment reference "${utr}" was already submitted.` } };
        const prev: any[] = Array.isArray(hotel.subscriptionPayments) ? hotel.subscriptionPayments : [];
        if (prev.some((p) => p && p.kind === CHANNEL_MANAGER_ADDON_KIND && p.status === "Pending")) {
          return { status: 409, body: { success: false, error: "A Channel Manager payment is already waiting for verification." } };
        }

        const price = channelManagerAddonPricing();
        const payment = {
          id: `CM-PAY-${Date.now()}`,
          kind: CHANNEL_MANAGER_ADDON_KIND,
          hotelId: hotel.id,
          hotelName: hotel.name || hotel.id,
          date: getTodayIst(),
          directorName: hotel.ownerName || who.caller.username || "Hotel Owner",
          type: "Channel Manager Add-on",
          plan: "Channel Manager",
          packageName: "Channel Manager Add-on",
          baseAmount: price.baseAmount,
          gstRate: price.gstRate,
          gstAmount: price.gstAmount,
          cgstAmount: price.cgstAmount,
          sgstAmount: price.sgstAmount,
          amount: price.totalAmount,
          totalAmount: price.totalAmount,
          paymentMethod,
          utrNumber: utr,
          referenceNo: utr,
          status: "Pending",
          requestedBy: who.caller.username || "",
          notes: `Channel Manager add-on ₹${price.totalAmount.toLocaleString("en-IN")} (incl. ${price.gstRate}% GST) • UTR: ${utr}`,
        };
        state.hotels = hotels.map((h) => (h && h.id === hotel.id ? { ...h, subscriptionPayments: [payment, ...prev] } : h));
        await saveState(db, state);
        await persistNotificationsBatch(db, [
          {
            id: `NTF-CM-REQ-${payment.id}`,
            hotelId: "SUPERADMIN",
            recipientRole: "SuperAdmin",
            title: `Channel Manager payment: ${payment.hotelName}`,
            message: `${payment.hotelName} paid ₹${price.totalAmount.toLocaleString("en-IN")} (incl. GST) for Channel Manager. UTR: ${utr}. Verify it in Renewal Payments.`,
            type: "subscription",
            severity: "info",
            linkPath: "/superadmin/subscriptions",
            entityId: payment.id,
            dedupeKey: `SUPERADMIN:cm_req:${utr}`,
          },
        ]);
        return { status: 201, body: { success: true, payment } };
      });
      return res.status(result.status).json(result.body);
    } catch {
      return res.status(500).json({ success: false, error: "Could not submit the Channel Manager payment." });
    }
  });

  app.post("/api/channel-manager/details", async (req, res) => {
    const who = callerHotel(req);
    if ("error" in who && who.error) return res.status(who.error.status).json({ success: false, error: who.error.msg });
    const clean = sanitizeChannelManagerDetails(req.body || {});
    if (!clean.details) return res.status(400).json({ success: false, error: clean.error });
    try {
      const result = await withStateWriteLock(async () => {
        const { db, state } = await loadState();
        const hotels: any[] = Array.isArray(state.hotels) ? state.hotels : [];
        const hotel = hotels.find((h) => h && h.id === who.hotelId);
        if (!hotel) return { status: 404, body: { success: false, error: "Hotel not found." } };
        if (!hotelHasChannelManager(hotel, state.packages || [])) {
          return { status: 403, body: { success: false, error: "Channel Manager is not active for this hotel yet." } };
        }
        const details = {
          ...clean.details!,
          submittedAt: new Date().toISOString(),
          submittedBy: who.caller.username || "",
        };
        state.hotels = hotels.map((h) => (h && h.id === hotel.id ? { ...h, channelManagerDetails: details } : h));
        await saveState(db, state);
        await persistNotificationsBatch(db, [
          {
            id: `NTF-CM-DET-${hotel.id}-${Date.now()}`,
            hotelId: "SUPERADMIN",
            recipientRole: "SuperAdmin",
            title: `Channel Manager details: ${hotel.name || hotel.id}`,
            message: `${hotel.name || hotel.id} sent its Channel Manager property details.`,
            type: "system",
            severity: "info",
            linkPath: "/superadmin/hotels",
            entityId: hotel.id,
            dedupeKey: `SUPERADMIN:cm_details:${hotel.id}:${details.submittedAt}`,
          },
        ]);
        return { status: 200, body: { success: true, details } };
      });
      return res.status(result.status).json(result.body);
    } catch {
      return res.status(500).json({ success: false, error: "Could not save the details." });
    }
  });
}
