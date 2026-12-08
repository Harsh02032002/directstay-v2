import type { Request, Response } from "express";
import { getMongoDatabase, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import { isProductionMode } from "../../legacy/sandbox";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import {
  allocateRoomsForAiosellBooking,
  normalizeAiosellChannelSource,
  parseAiosellPropertyDetails,
  resolveAiosellWebhookHotel,
  resolveEffectiveAiosellMappings,
  sanitizeAiosellConfigForClient,
  sanitizeAiosellWebhookForLog,
  verifyAiosellWebhookAuth,
} from "./aiosell.service";
import { executeAiosellAriPush } from "./aiosellAutoSync";

const SUPPORTED_NO_SHOW_CHANNELS = new Set(["booking.com", "gommt"]);

export function createOtaAiosellController(legacyCtx: LegacyRouteContext) {
  const {
    computeHotelInventoryMatrix,
    isCallerAuthorizedForHotel,
    resolveCallerIdentity,
    resolveHotelAiosellConfig,
  } = legacyCtx;

  const getAiosellConfig = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const db = await getMongoDatabase();
    const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
    const prevData = prevDoc?.data || {};
    const targetHotelId = String(req.query.hotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
    if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot access Aiosell config for hotel "${targetHotelId}".`,
      });
    }
    const cfg = resolveHotelAiosellConfig(prevData, targetHotelId);
    const hotelRooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter(
      (r: any) => r && r.hotelId === targetHotelId
    );
    const tab2Mappings = (Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : []).filter(
      (m: any) => m && m.hotelId === targetHotelId
    );
    const effectiveMappings = resolveEffectiveAiosellMappings({
      savedMappings: cfg.roomMappings,
      tab2Mappings,
      hotelRooms,
    });
    return res.json({
      success: true,
      hotelId: targetHotelId,
      config: sanitizeAiosellConfigForClient(cfg, effectiveMappings),
      webhookUrl: `${req.protocol}://${req.get("host")}/api/ota/aiosell/webhook`,
      productionWebhookUrl: "https://directstay.online/api/ota/aiosell/webhook",
    });
  };

  const saveAiosellConfig = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      enabled,
      autoSyncInventory,
      baseUrl,
      pmsSlug,
      hotelCode,
      username,
      password,
      webhookUsername,
      webhookPassword,
      connectedChannels,
      roomMappings,
    } = req.body || {};

    try {
      const saved = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
        if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
          const err: any = new Error(`Forbidden: Cannot modify Aiosell config for hotel "${targetHotelId}".`);
          err.statusCode = 403;
          throw err;
        }
        const nextCfg = resolveHotelAiosellConfig(prevData, targetHotelId, {
          ...(enabled !== undefined ? { enabled: Boolean(enabled) } : {}),
          ...(autoSyncInventory !== undefined ? { autoSyncInventory: Boolean(autoSyncInventory) } : {}),
          baseUrl,
          pmsSlug,
          hotelCode,
          username,
          ...(password && password !== "••••••••" ? { password } : {}),
          ...(webhookUsername !== undefined ? { webhookUsername } : {}),
          ...(webhookPassword && webhookPassword !== "••••••••" ? { webhookPassword } : {}),
          ...(Array.isArray(connectedChannels) ? { connectedChannels } : {}),
          ...(Array.isArray(roomMappings) ? { roomMappings } : {}),
        });
        prevData.hotels = (prevData.hotels || []).map((h: any) =>
          h && h.id === targetHotelId ? { ...h, aiosellHotelCode: nextCfg.hotelCode, aiosellConfig: nextCfg } : h
        );
        const nowIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["hotels"]));
        const hotelRooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter(
          (r: any) => r && r.hotelId === targetHotelId
        );
        const tab2Mappings = (Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : []).filter(
          (m: any) => m && m.hotelId === targetHotelId
        );
        const effectiveMappings = resolveEffectiveAiosellMappings({
          savedMappings: nextCfg.roomMappings,
          tab2Mappings,
          hotelRooms,
        });
        return sanitizeAiosellConfigForClient(nextCfg, effectiveMappings);
      });
      return res.json({ success: true, config: saved });
    } catch (err: any) {
      const code = Number(err?.statusCode) || 500;
      return res.status(code).json({ success: false, error: err?.message || "Failed to save Aiosell config" });
    }
  };

  const fetchAiosell = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    try {
      const db = await getMongoDatabase();
      const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const prevData = prevDoc?.data || {};
      const targetHotelId = String(req.body?.hotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
      if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
        return res.status(403).json({
          success: false,
          error: `Forbidden: Cannot fetch Aiosell data for hotel "${targetHotelId}".`,
        });
      }
      const cfg = resolveHotelAiosellConfig(prevData, targetHotelId, req.body?.config);
      const todayStr = new Date().toISOString().slice(0, 10);
      const nextWeek = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
      const startDate = String(req.body?.startDate || todayStr).slice(0, 10);
      const endDate = String(req.body?.endDate || nextWeek).slice(0, 10);
      const fetchType = String(req.body?.type || "all").toLowerCase();
      const authHeader = "Basic " + Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");

      // Official Step 1: GET /property_details/{hotelCode}?partnerId={pms}
      if (fetchType === "property_details") {
        const propUrl = `${cfg.baseUrl}/property_details/${encodeURIComponent(cfg.hotelCode)}?partnerId=${encodeURIComponent(cfg.pmsSlug)}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        try {
          const r = await fetch(propUrl, {
            method: "GET",
            headers: { Authorization: authHeader },
            signal: controller.signal,
          });
          const txt = await r.text();
          let raw: any = txt;
          try {
            raw = JSON.parse(txt);
          } catch {}
          if (!r.ok || raw?.success === false) {
            return res.status(r.status >= 400 ? r.status : 502).json({
              success: false,
              error: raw?.message || `Aiosell property_details returned HTTP ${r.status}`,
              httpStatus: r.status,
              response: raw,
            });
          }
          const parsed = parseAiosellPropertyDetails(raw);
          return res.json({
            success: true,
            hotelCode: cfg.hotelCode,
            pmsSlug: cfg.pmsSlug,
            parsed,
            data: { property_details: raw },
          });
        } finally {
          clearTimeout(timer);
        }
      }

      const url = `${cfg.baseUrl}/data/${encodeURIComponent(cfg.pmsSlug)}`;
      const typesToRun =
        fetchType === "all"
          ? ["inventory", "rates"]
          : ["inventory", "rates", "reservation"].includes(fetchType)
          ? [fetchType]
          : ["inventory", "rates"];

      const out: Record<string, any> = {};
      let hadError = false;
      let lastErrorMessage = "";
      for (const t of typesToRun) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        try {
          const r = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: authHeader },
            body: JSON.stringify({ hotelCode: cfg.hotelCode, startDate, endDate, type: t }),
            signal: controller.signal,
          });
          const txt = await r.text();
          let parsed: any = txt;
          try {
            parsed = JSON.parse(txt);
          } catch {}
          out[t] = parsed;
          if (!r.ok || parsed?.success === false) {
            hadError = true;
            lastErrorMessage = parsed?.message || `Aiosell fetch(${t}) returned HTTP ${r.status}`;
          }
        } finally {
          clearTimeout(timer);
        }
      }
      return res.json({
        success: !hadError,
        ...(hadError ? { error: lastErrorMessage } : {}),
        hotelCode: cfg.hotelCode,
        pmsSlug: cfg.pmsSlug,
        startDate,
        endDate,
        data: out,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch from Aiosell" });
    }
  };

  const pushAiosell = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    try {
      const db = await getMongoDatabase();
      const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const prevData = prevDoc?.data || {};
      const targetHotelId = String(req.body?.hotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
      if (!isCallerAuthorizedForHotel(caller, targetHotelId)) {
        return res.status(403).json({
          success: false,
          error: `Forbidden: Cannot push Aiosell ARI for hotel "${targetHotelId}".`,
        });
      }
      const cfg = resolveHotelAiosellConfig(prevData, targetHotelId, req.body?.config);
      const rawMode = String(req.body?.mode || "FULL_ARI").toUpperCase();
      const authHeader = "Basic " + Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");

      // Official Mark No-Show API (Hard Rule 14: only "booking.com" and "gommt", field name `channel`)
      if (rawMode === "MARK_NO_SHOW") {
        const bookingId = String(req.body?.bookingId || "").trim();
        const channel = String(req.body?.channel || "").trim().toLowerCase();
        if (!bookingId || !SUPPORTED_NO_SHOW_CHANNELS.has(channel)) {
          return res.status(400).json({
            success: false,
            error: 'bookingId and channel ("booking.com" or "gommt") are required for Mark No Show.',
          });
        }
        const url = `${cfg.baseUrl}/marknoshow/${encodeURIComponent(cfg.pmsSlug)}`;
        const payload = { hotelCode: cfg.hotelCode, bookingId, channel };
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify(payload),
        });
        const txt = await r.text();
        let parsed: any = txt;
        try {
          parsed = JSON.parse(txt);
        } catch {}
        const ok = r.ok && parsed?.success !== false;
        return res.status(ok ? 200 : r.status >= 400 ? r.status : 502).json({
          success: ok,
          ...(ok ? {} : { error: parsed?.message || `Aiosell marknoshow returned HTTP ${r.status}` }),
          steps: [{ step: "MARK_NO_SHOW", url, status: r.status, ok, payload, response: parsed }],
        });
      }

      // Official Channel Multiplier API (POST /channel_multiplier/{pms})
      if (rawMode === "CHANNEL_MULTIPLIER") {
        const multiplier = Number(req.body?.multiplier);
        const channels: string[] = Array.isArray(req.body?.channels)
          ? req.body.channels.map((c: any) => String(c).trim()).filter(Boolean)
          : [];
        if (!Number.isFinite(multiplier) || multiplier <= 0 || channels.length === 0) {
          return res.status(400).json({
            success: false,
            error: "A positive numeric multiplier and non-empty channels array are required.",
          });
        }
        const url = `${cfg.baseUrl}/channel_multiplier/${encodeURIComponent(cfg.pmsSlug)}`;
        const payload = { hotelCode: cfg.hotelCode, multiplier, channels };
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify(payload),
        });
        const txt = await r.text();
        let parsed: any = txt;
        try {
          parsed = JSON.parse(txt);
        } catch {}
        const ok = r.ok && parsed?.status !== false && parsed?.success !== false;
        return res.status(ok ? 200 : r.status >= 400 ? r.status : 502).json({
          success: ok,
          ...(ok ? {} : { error: parsed?.message || `Aiosell channel_multiplier returned HTTP ${r.status}` }),
          steps: [{ step: "CHANNEL_MULTIPLIER", url, status: r.status, ok, payload, response: parsed }],
        });
      }

      const pushMode = (
        ["INVENTORY", "RATES", "RESTRICTIONS", "RATE_RESTRICTIONS", "FULL_ARI"].includes(rawMode) ? rawMode : "FULL_ARI"
      ) as "INVENTORY" | "RATES" | "RESTRICTIONS" | "RATE_RESTRICTIONS" | "FULL_ARI";

      const todayStr = new Date().toISOString().slice(0, 10);
      const startDate = String(req.body?.startDate || todayStr).slice(0, 10);
      const endDate = String(req.body?.endDate || startDate).slice(0, 10);
      const toChannels =
        Array.isArray(req.body?.toChannels) && req.body.toChannels.length > 0 ? req.body.toChannels : undefined;

      const useDynamic = Boolean(req.body?.useDynamicMappings);
      const manualRooms =
        !useDynamic && Array.isArray(req.body?.rooms) && req.body.rooms.length > 0 ? req.body.rooms : undefined;
      const manualRates =
        !useDynamic && Array.isArray(req.body?.rates) && req.body.rates.length > 0 ? req.body.rates : undefined;

      const outcome = await executeAiosellAriPush({
        hotelId: targetHotelId,
        prevData,
        cfg,
        computeHotelInventoryMatrix,
        mode: pushMode,
        startDate,
        endDate,
        manualRooms,
        manualRates,
        restrictions: req.body?.restrictions,
        restrictionRooms: Array.isArray(req.body?.restrictionRooms) ? req.body.restrictionRooms : undefined,
        toChannels,
      });

      const failedStep = outcome.steps.find((s) => !s.ok);
      const errorMsg = failedStep
        ? failedStep.response?.message || failedStep.response?.error || `Aiosell ${failedStep.step} returned HTTP ${failedStep.status}`
        : undefined;

      await withStateWriteLock(async () => {
        const freshDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const freshData = freshDoc?.data || {};
        const nowIso = new Date().toISOString();
        const logEntry = {
          id: `OTALOG-AIO-${Date.now()}`,
          hotelId: targetHotelId,
          channelId: "ota-aiosell",
          channelName: "Aiosell Channel Manager",
          channelBadge: "AIOSELL",
          direction: "OUTBOUND_PUSH",
          eventType: pushMode,
          endpoint: outcome.steps[0]?.url || `${cfg.baseUrl}/update/${cfg.pmsSlug}`,
          status: outcome.ok ? "SUCCESS" : "FAILED",
          httpStatus: outcome.steps[0]?.status || 200,
          message: `Aiosell ${pushMode} (${outcome.startDate} -> ${outcome.endDate}) on hotelCode="${cfg.hotelCode}": ${outcome.steps.map((s) => `${s.step}=${s.status}`).join(", ")}`,
          payload: JSON.stringify(outcome.steps.map((s) => ({ step: s.step, status: s.status }))).slice(0, 500),
          payloadPreview: JSON.stringify(outcome.steps.map((s) => ({ step: s.step, response: s.response }))).slice(0, 500),
          timestamp: nowIso,
          createdAt: nowIso,
        };
        freshData.otaSyncLogs = [logEntry, ...(Array.isArray(freshData.otaSyncLogs) ? freshData.otaSyncLogs : [])].slice(
          0,
          300
        );
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: freshData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, freshData, new Set(["otaSyncLogs"]));
      });

      return res.json({
        success: outcome.ok,
        ...(errorMsg ? { error: errorMsg, message: errorMsg } : {}),
        hotelCode: cfg.hotelCode,
        pmsSlug: cfg.pmsSlug,
        startDate: outcome.startDate,
        endDate: outcome.endDate,
        steps: outcome.steps,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Aiosell push failed" });
    }
  };

  const getAiosellWebhookInfo = (_req: Request, res: Response) => {
    return res.json({
      success: true,
      service: "DirectStay PMS - Aiosell Reservation Webhook",
      status: "ready",
      supportedActions: ["book", "modify", "cancel"],
    });
  };

  const handleAiosellWebhook = async (req: Request, res: Response) => {
    const rawBody = req.body;
    const payloads: any[] = Array.isArray(rawBody) ? rawBody : rawBody ? [rawBody] : [];
    if (payloads.length === 0) {
      return res.status(400).json({ success: false, message: "Empty reservation payload" });
    }

    const caller = resolveCallerIdentity(req);
    const authHdr = String(req.headers.authorization || "");

    try {
      const outcome = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const hotelsList: any[] = Array.isArray(prevData.hotels) ? prevData.hotels : [];
        const bookingsList: any[] = Array.isArray(prevData.bookings) ? prevData.bookings : [];
        const roomsList: any[] = Array.isArray(prevData.rooms) ? prevData.rooms : [];
        const roomBlocksList: any[] = Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : [];
        const tab2AllMappings: any[] = Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : [];
        const nowIso = new Date().toISOString();
        const todayStr = nowIso.slice(0, 10);
        const results: any[] = [];
        const actionsSeen = new Set<string>();
        let mutatedState = false;

        for (const item of payloads) {
          const resBlock = item.reservation && typeof item.reservation === "object" ? item.reservation : item;
          const action = String(item.action || resBlock.action || "book").toLowerCase().trim();
          actionsSeen.add(action);
          const hotelCode = String(item.hotelCode || resBlock.hotelCode || "").trim();
          const reqHotelId = String(req.query.hotelId || item.hotelId || "").trim();
          const otaBookingId = String(item.bookingId || resBlock.bookingId || item.cmBookingId || `AIO-${Date.now()}`).trim();
          const cmBookingId = item.cmBookingId ?? resBlock.cmBookingId ?? null;

          // 1. Strict multi-tenant hotel resolution (never falls back to another hotel)
          const matchedHotel = resolveAiosellWebhookHotel({
            hotelsList,
            hotelCode,
            reqHotelId,
            caller,
            isCallerAuthorizedForHotel,
          });

          // 2. Verify authentication (constant-time Basic Auth or authenticated PMS admin self-test)
          const authCheck = verifyAiosellWebhookAuth({
            authHeader: authHdr,
            caller,
            targetHotel: matchedHotel,
            isCallerAuthorizedForHotel,
            isProductionMode,
            envUser: process.env.AIOSELL_WEBHOOK_USER,
            envPassword: process.env.AIOSELL_PASSWORD,
          });

          if (!authCheck.ok) {
            return {
              httpStatus: 401,
              body: { success: false, code: "UNAUTHORIZED", message: authCheck.reason || "Unauthorized webhook request" },
            };
          }

          if (!matchedHotel) {
            return {
              httpStatus: 404,
              body: {
                success: false,
                code: "UNKNOWN_HOTEL_CODE",
                message: `No DirectStay hotel is configured for Aiosell hotelCode "${hotelCode || "(missing)"}". Configure the hotel's Aiosell Hotel Code in Channel Manager first.`,
              },
            };
          }

          const targetHotelId = String(matchedHotel.id);
          const hotelRooms = roomsList.filter((r) => r && r.hotelId === targetHotelId);
          const hotelBookings = bookingsList.filter((b) => b && b.hotelId === targetHotelId);
          const hotelBlocks = roomBlocksList.filter((b) => b && b.hotelId === targetHotelId);
          const hotelTab2Mappings = tab2AllMappings.filter((m) => m && m.hotelId === targetHotelId);
          const hotelCfg = resolveHotelAiosellConfig(prevData, targetHotelId);
          const effectiveMappings = resolveEffectiveAiosellMappings({
            savedMappings: hotelCfg.roomMappings,
            tab2Mappings: hotelTab2Mappings,
            hotelRooms,
          });

          const existingIdx = bookingsList.findIndex(
            (b) =>
              b &&
              b.hotelId === targetHotelId &&
              (String(b.otaBookingId || "") === otaBookingId ||
                String(b.sourceBookingId || "") === otaBookingId ||
                String(b.id || "") === otaBookingId)
          );

          const safeItemForLog = sanitizeAiosellWebhookForLog(item);

          if (action === "cancel" || action === "cancelled") {
            if (existingIdx !== -1) {
              const prevBkg = bookingsList[existingIdx];
              const cancelReason =
                resBlock.cancellationReason || item.cancellationReason || "Cancelled via Aiosell OTA Webhook";
              const historyEntry = {
                id: `CHG-AIO-${Date.now()}`,
                timestamp: nowIso,
                eventType: "CANCELLED",
                actor: "Aiosell Webhook",
                summary: cancelReason,
              };
              bookingsList[existingIdx] = {
                ...prevBkg,
                status: "Cancelled",
                cancellationReason: cancelReason,
                changeHistory: [historyEntry, ...(Array.isArray(prevBkg.changeHistory) ? prevBkg.changeHistory : [])],
                updatedAt: nowIso,
              };
              const relRooms =
                Array.isArray(prevBkg.roomNumbers) && prevBkg.roomNumbers.length > 0
                  ? prevBkg.roomNumbers.map((n: any) => String(n).trim()).filter(Boolean)
                  : String(prevBkg.roomNumber || "")
                      .split(",")
                      .map((s: string) => s.trim())
                      .filter(Boolean);
              for (let ri = 0; ri < roomsList.length; ri++) {
                if (
                  roomsList[ri]?.hotelId === targetHotelId &&
                  relRooms.includes(String(roomsList[ri].number || roomsList[ri].roomNumber)) &&
                  roomsList[ri].status === "Reserved"
                ) {
                  roomsList[ri] = { ...roomsList[ri], status: "Available" };
                }
              }
              mutatedState = true;
              results.push({ bookingId: otaBookingId, pmsReservationId: prevBkg.id, action: "cancel", status: "Cancelled" });
            } else {
              results.push({ bookingId: otaBookingId, action: "cancel", status: "NotFoundIgnored" });
            }
          } else {
            // "book" or "modify" (Hard Rule 9: modify represents FULL new state, not a diff)
            const checkInDate = String(resBlock.checkin || resBlock.checkInDate || todayStr).slice(0, 10);
            const rawCheckOut = String(resBlock.checkout || resBlock.checkOutDate || todayStr).slice(0, 10);
            const checkOutDate =
              rawCheckOut > checkInDate
                ? rawCheckOut
                : new Date(new Date(`${checkInDate}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
            const nights = Math.max(
              1,
              Math.round(
                (new Date(`${checkOutDate}T00:00:00Z`).getTime() - new Date(`${checkInDate}T00:00:00Z`).getTime()) /
                  86_400_000
              ) || 1
            );

            // Idempotent duplicate guard for repeated "book" deliveries
            if (action === "book" && existingIdx !== -1) {
              const prevBkg = bookingsList[existingIdx];
              if (prevBkg.status !== "Cancelled") {
                results.push({
                  bookingId: otaBookingId,
                  pmsReservationId: prevBkg.id,
                  action: "book",
                  roomNumber: prevBkg.roomNumber,
                  status: prevBkg.status,
                  idempotentDuplicate: true,
                });
                prevData.otaSyncLogs = [
                  {
                    id: `OTALOG-AIOWH-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    hotelId: targetHotelId,
                    channelId: "ota-aiosell",
                    channelName: "Aiosell Channel Manager",
                    channelBadge: "AIOSELL",
                    direction: "INBOUND_WEBHOOK",
                    eventType: "NEW_BOOKING_DUPLICATE",
                    endpoint: "/api/ota/aiosell/webhook",
                    status: "SUCCESS",
                    httpStatus: 200,
                    message: `Aiosell duplicate [BOOK] Booking #${otaBookingId} ignored idempotently (existing #${prevBkg.id})`,
                    payload: JSON.stringify({ bookingId: otaBookingId, pmsId: prevBkg.id, duplicate: true }),
                    payloadPreview: JSON.stringify({ bookingId: otaBookingId, pmsId: prevBkg.id }).slice(0, 500),
                    timestamp: nowIso,
                    createdAt: nowIso,
                  },
                  ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
                ].slice(0, 300);
                mutatedState = true;
                continue;
              }
            }

            // Hard Rule 11: every guest.* field & rooms[].guestName is OPTIONAL/NULLABLE (never fabricate fake phone or fail)
            const guestObj = resBlock.guest && typeof resBlock.guest === "object" ? resBlock.guest : {};
            const reqRooms: any[] = Array.isArray(resBlock.rooms) ? resBlock.rooms : [];
            const fullGuestName =
              [guestObj.firstName, guestObj.lastName]
                .map((s: any) => (s ? String(s).trim() : ""))
                .filter(Boolean)
                .join(" ") ||
              String(reqRooms[0]?.guestName || resBlock.guestName || "").trim() ||
              "OTA Guest";
            const mobile = String(guestObj.phone ?? guestObj.mobile ?? resBlock.phone ?? "").trim();
            const email = String(guestObj.email ?? resBlock.email ?? "").trim();
            const addrObj = guestObj.address && typeof guestObj.address === "object" ? guestObj.address : {};
            const address = [addrObj.line1, addrObj.city, addrObj.state, addrObj.country, addrObj.zipCode]
              .map((s: any) => (s ? String(s).trim() : ""))
              .filter(Boolean)
              .join(", ");

            // Hard Rule 12: specialRequests stored verbatim as plain text (do not parse into fields)
            const specialRequests =
              resBlock.specialRequests !== null && resBlock.specialRequests !== undefined
                ? String(resBlock.specialRequests)
                : "";

            const rawChannel = String(resBlock.channel || item.channel || "OTA").trim();
            const normSource = normalizeAiosellChannelSource(rawChannel);

            // Exact amount breakdown including commission, tcs, tds (nullable per Aiosell spec)
            const amtObj = resBlock.amount || reqRooms[0]?.amount || {};
            const amountAfterTax = Number(amtObj.amountAfterTax ?? amtObj.total ?? resBlock.totalAmount ?? 0);
            const taxVal = Math.max(0, Number(amtObj.tax ?? 0));
            const amountBeforeTax =
              amtObj.amountBeforeTax !== null && amtObj.amountBeforeTax !== undefined
                ? Number(amtObj.amountBeforeTax)
                : Math.max(0, amountAfterTax - taxVal);
            const commissionVal =
              amtObj.commission !== null && amtObj.commission !== undefined && Number.isFinite(Number(amtObj.commission))
                ? Number(amtObj.commission)
                : null;
            const tcsVal =
              amtObj.tcs !== null && amtObj.tcs !== undefined && Number.isFinite(Number(amtObj.tcs))
                ? Number(amtObj.tcs)
                : null;
            const tdsVal =
              amtObj.tds !== null && amtObj.tds !== undefined && Number.isFinite(Number(amtObj.tds))
                ? Number(amtObj.tds)
                : null;
            const computedCommissionPct =
              commissionVal !== null && amountBeforeTax > 0
                ? Math.round((commissionVal / amountBeforeTax) * 10000) / 100
                : undefined;

            // Hard Rule 10: pah boolean strictly governs Pay-At-Hotel vs Prepaid (never infer from amount)
            const isPayAtHotel = Boolean(resBlock.pah ?? item.pah ?? false);
            const advancePaid = isPayAtHotel ? 0 : amountAfterTax;

            const prevExistingBkg = existingIdx !== -1 ? bookingsList[existingIdx] : null;
            const prevRoomNumbers = prevExistingBkg
              ? Array.isArray(prevExistingBkg.roomNumbers) && prevExistingBkg.roomNumbers.length > 0
                ? prevExistingBkg.roomNumbers.map((n: any) => String(n).trim())
                : String(prevExistingBkg.roomNumber || "")
                    .split(",")
                    .map((s: string) => s.trim())
                    .filter(Boolean)
              : [];

            const alloc = allocateRoomsForAiosellBooking({
              hotelRooms,
              existingBookings: hotelBookings,
              roomBlocks: hotelBlocks,
              aiosellMappings: effectiveMappings,
              tab2Mappings: hotelTab2Mappings,
              requestedRooms: reqRooms,
              checkInDate,
              checkOutDate,
              excludeBookingId: prevExistingBkg?.id || otaBookingId,
              existingRoomNumbers: prevRoomNumbers,
            });

            const totalAdults = reqRooms.reduce((s, rm) => s + Number(rm.occupancy?.adults ?? rm.adults ?? 2), 0) || 2;
            const totalChildren = reqRooms.reduce((s, rm) => s + Number(rm.occupancy?.children ?? rm.children ?? 0), 0) || 0;
            const pmsId = prevExistingBkg ? prevExistingBkg.id : `AIO-${otaBookingId}`;
            const ratePlanLabel = reqRooms[0]?.rateplanCode || reqRooms[0]?.ratePlanCode || "";
            const nightlyPrices = reqRooms.flatMap((rm) =>
              Array.isArray(rm?.prices)
                ? rm.prices.map((p: any) => ({
                    roomCode: String(rm.roomCode || ""),
                    date: String(p?.date || ""),
                    sellRate: Number(p?.sellRate ?? 0),
                  }))
                : []
            );

            const historyEntry = {
              id: `CHG-AIO-${Date.now()}`,
              timestamp: nowIso,
              eventType: action === "modify" ? "MODIFIED" : "CREATED",
              actor: `Aiosell (${rawChannel})`,
              summary: `${action === "modify" ? "Modified" : "Booked"} ${checkInDate} → ${checkOutDate} • Room ${alloc.roomNumberDisplay}${alloc.allocationNote ? ` • ⚠️ ${alloc.allocationNote}` : ""}`,
            };

            // Full state replacement on modify (preserving only PMS-owned check-in/completion/history state)
            const bkgRecord: Record<string, any> = {
              id: pmsId,
              hotelId: targetHotelId,
              otaBookingId,
              sourceBookingId: otaBookingId,
              cmBookingId,
              guestName: fullGuestName,
              mobile,
              email,
              address,
              checkInDate,
              checkOutDate,
              nights,
              adults: totalAdults,
              children: totalChildren,
              roomType: alloc.primaryCategory,
              roomNumber: alloc.roomNumberDisplay,
              roomNumbers: alloc.roomNumbers,
              bookingSource: normSource,
              otaChannelName: rawChannel,
              otaSegment: String(resBlock.segment || "OTA"),
              status: prevExistingBkg?.isCheckedIn ? prevExistingBkg.status : "Confirmed",
              isCheckedIn: prevExistingBkg ? Boolean(prevExistingBkg.isCheckedIn) : false,
              isCompleted: prevExistingBkg ? Boolean(prevExistingBkg.isCompleted) : false,
              bookingAmount: amountBeforeTax > 0 ? amountBeforeTax : amountAfterTax,
              totalAmount: amountAfterTax > 0 ? amountAfterTax : amountBeforeTax + taxVal,
              gstAmount: taxVal,
              roomTaxAmount: taxVal,
              gstRate: taxVal > 0 && amountBeforeTax > 0 ? Math.round((taxVal / amountBeforeTax) * 100) : 0,
              isWithoutGst: taxVal <= 0,
              otaCommissionAmount: commissionVal,
              ...(computedCommissionPct !== undefined ? { otaCommissionPercent: computedCommissionPct } : {}),
              otaTcsAmount: tcsVal,
              otaTdsAmount: tdsVal,
              otaCurrency: String(amtObj.currency || "INR"),
              isPayAtHotel,
              advanceAmount: advancePaid,
              paymentMethod: isPayAtHotel ? "Cash" : "Online",
              paymentStatus:
                advancePaid >= amountAfterTax && amountAfterTax > 0
                  ? "Fully Paid"
                  : advancePaid > 0
                  ? "Partially Paid"
                  : "Unpaid",
              hasEncryptedCardOnChannel: Boolean(resBlock.creditCard || item.creditCard),
              specialRequests,
              nightlyPrices,
              overbookingAlert: alloc.overbookingAlert,
              notes: [
                `Aiosell ${rawChannel} Booking #${otaBookingId}`,
                ratePlanLabel ? `RatePlan: ${ratePlanLabel}` : "",
                alloc.allocationNote ? `⚠️ ${alloc.allocationNote}` : "",
                specialRequests,
              ]
                .filter(Boolean)
                .join(" • "),
              bookingDate: String(resBlock.bookedOn || todayStr).slice(0, 10),
              changeHistory: [
                historyEntry,
                ...(Array.isArray(prevExistingBkg?.changeHistory) ? prevExistingBkg.changeHistory : []),
              ],
              updatedAt: nowIso,
            };

            if (existingIdx !== -1) {
              bookingsList[existingIdx] = bkgRecord;
            } else {
              bookingsList.unshift(bkgRecord);
            }

            if (checkInDate === todayStr && alloc.roomNumbers.length > 0) {
              for (const rn of alloc.roomNumbers) {
                const rIdx = roomsList.findIndex(
                  (r) => r && r.hotelId === targetHotelId && String(r.number || r.roomNumber) === rn
                );
                if (rIdx !== -1 && roomsList[rIdx].status === "Available") {
                  roomsList[rIdx] = { ...roomsList[rIdx], status: "Reserved" };
                }
              }
            }

            prevData.notifications = [
              {
                id: `NOTIF-AIO-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                hotelId: targetHotelId,
                type: alloc.overbookingAlert ? "warning" : "booking",
                title: `${alloc.overbookingAlert ? "⚠️ Overbooking Alert — " : ""}Aiosell ${action === "modify" ? "Modified" : "New"} Booking (${rawChannel})`,
                message: `${fullGuestName} • Room ${alloc.roomNumberDisplay} (${checkInDate} → ${checkOutDate}) • ₹${amountAfterTax}`,
                read: false,
                createdAt: nowIso,
              },
              ...(Array.isArray(prevData.notifications) ? prevData.notifications : []),
            ].slice(0, 200);

            mutatedState = true;
            results.push({
              bookingId: otaBookingId,
              pmsReservationId: pmsId,
              action,
              roomNumber: alloc.roomNumberDisplay,
              roomNumbers: alloc.roomNumbers,
              overbookingAlert: alloc.overbookingAlert,
              status: bkgRecord.status,
            });
          }

          prevData.otaSyncLogs = [
            {
              id: `OTALOG-AIOWH-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              hotelId: targetHotelId,
              channelId: "ota-aiosell",
              channelName: "Aiosell Channel Manager",
              channelBadge: "AIOSELL",
              direction: "INBOUND_WEBHOOK",
              eventType: action === "cancel" ? "BOOKING_CANCELLED" : action === "modify" ? "BOOKING_MODIFIED" : "NEW_BOOKING",
              endpoint: "/api/ota/aiosell/webhook",
              status: "SUCCESS",
              httpStatus: 200,
              message: `Aiosell Webhook [${action.toUpperCase()}] Booking #${otaBookingId} (hotelCode=${hotelCode || matchedHotel.id})`,
              payload: JSON.stringify({ action, bookingId: otaBookingId, hotelCode: hotelCode || matchedHotel.id }),
              payloadPreview: JSON.stringify(safeItemForLog).slice(0, 500),
              timestamp: nowIso,
              createdAt: nowIso,
            },
            ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
          ].slice(0, 300);
          mutatedState = true;
        }

        if (mutatedState) {
          prevData.bookings = bookingsList;
          prevData.rooms = roomsList;
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
            { upsert: true }
          );
          await syncAllDomainCollections(db, prevData, new Set(["bookings", "rooms", "otaSyncLogs", "notifications"]));
        }

        const successMessage =
          actionsSeen.size === 1 && (actionsSeen.has("cancel") || actionsSeen.has("cancelled"))
            ? "Reservation Cancelled Successfully"
            : actionsSeen.size === 1 && actionsSeen.has("modify")
            ? "Reservation Modified Successfully"
            : "Reservation Updated Successfully";

        return {
          httpStatus: 200,
          body: {
            success: true,
            message: successMessage,
            results,
          },
        };
      });

      return res.status(outcome.httpStatus).json(outcome.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || "Failed to process Aiosell reservation webhook",
      });
    }
  };

  return { getAiosellConfig, saveAiosellConfig, fetchAiosell, pushAiosell, getAiosellWebhookInfo, handleAiosellWebhook };
}
