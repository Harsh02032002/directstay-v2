import type { Request, Response } from "express";
import crypto from "crypto";
import { decryptOtaCredential, encryptOtaCredential, getMongoDatabase, maskOtaCredential, sanitizeOtaChannelForResponse, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { ratePlansOf } from "@directstay/shared/ota/rateCalendar";

export function createOtaChannelsController(legacyCtx: LegacyRouteContext) {
  const { OTA_ROOM_TYPE_CATALOG, PORT, computeHotelInventoryMatrix, ensureHotelOtaChannels, isCallerAuthorizedForHotel, redactOtaLogPayload, resolveCallerIdentity } = legacyCtx;

  const sandboxPartner = (req: Request, res: Response) => {
    const channel = String(req.params.channel || "").toUpperCase();
    const action = String(req.params.action || "").toLowerCase();
    const hotelCode = String(req.headers["x-ota-hotel-code"] || req.body?.hotelCode || "").trim();
    const apiKey = String(req.headers["x-ota-api-key"] || "").trim();
    const signature = String(req.headers["x-ota-signature"] || "").trim();
    const simulateFail =
      String(req.headers["x-simulate-fail"] || req.query.simulateFail || req.body?.simulateFail || "") ===
      "true";

    if (simulateFail) {
      return res.status(502).json({
        success: false,
        status: "PARTNER_GATEWAY_ERROR",
        error: `OTA Partner (${channel}) gateway rejected request or timed out (HTTP 502).`,
      });
    }

    if (!hotelCode || !apiKey || !signature || apiKey.length < 4) {
      return res.status(401).json({
        success: false,
        status: "AUTH_ERROR",
        error: `OTA Partner (${channel}) rejected authentication: Missing or invalid Hotel Code, API Key, or HMAC Signature.`,
      });
    }

    if (action === "ping") {
      return res.status(200).json({
        success: true,
        status: "CONNECTED",
        channel,
        hotelCode,
        protocolVersion: "OTA_HTNG_2026.1",
        verifiedAt: new Date().toISOString(),
        message: `Handshake verified with ${channel} Sandbox Gateway for Hotel Code ${hotelCode}.`,
      });
    }

    if (action === "ari-push") {
      const ratesCount = Array.isArray(req.body?.rates) ? req.body.rates.length : 0;
      const invCount = Array.isArray(req.body?.inventory) ? req.body.inventory.length : 0;
      return res.status(200).json({
        success: true,
        status: "ARI_ACCEPTED",
        channel,
        hotelCode,
        ratesAccepted: ratesCount,
        inventoryCategoriesAccepted: invCount,
        transactionId: `ARI-${channel}-${Date.now().toString().slice(-6)}`,
        processedAt: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      success: true,
      channel,
      action,
      processedAt: new Date().toISOString(),
    });
  };

  const getOtaState = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const targetHotelId = String(
      req.query.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || ""
    ).trim();
    if (targetHotelId && !isCallerAuthorizedForHotel(caller, targetHotelId)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot access OTA state for hotel "${targetHotelId}".`,
      });
    }
    const startDate = String(req.query.startDate || "").trim();
    // Calendar view asks for up to 31 days; everything else keeps the 7-day matrix.
    const requestedDays = Math.floor(Number(req.query.days) || 7);
    const matrixDays = Math.min(31, Math.max(1, requestedDays));

    try {
      const db = await getMongoDatabase();
      const doc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const data = doc?.data || {};
      const effectiveHotelId = targetHotelId || data.hotels?.[0]?.id || "hotel-1";

      const allChannels = Array.isArray(data.otaChannels) ? data.otaChannels : [];
      const hotelChannels = ensureHotelOtaChannels(allChannels, effectiveHotelId).map(
        sanitizeOtaChannelForResponse
      );

      const hotelRooms = (Array.isArray(data.rooms) ? data.rooms : []).filter(
        (r: any) => r && r.hotelId === effectiveHotelId
      );
      const hotelBookings = (Array.isArray(data.bookings) ? data.bookings : []).filter(
        (b: any) => b && b.hotelId === effectiveHotelId
      );
      const hotelBlocks = (Array.isArray(data.roomBlocks) ? data.roomBlocks : []).filter(
        (b: any) => b && b.hotelId === effectiveHotelId
      );
      const roomMappings = (Array.isArray(data.otaRoomMappings) ? data.otaRoomMappings : []).filter(
        (m: any) => m && m.hotelId === effectiveHotelId
      );
      const rateRules = (Array.isArray(data.otaRateRules) ? data.otaRateRules : []).filter(
        (r: any) => r && r.hotelId === effectiveHotelId
      );
      const inventoryAllocations = (
        Array.isArray(data.otaInventoryAllocations) ? data.otaInventoryAllocations : []
      ).filter((a: any) => a && a.hotelId === effectiveHotelId);
      const settlements = (Array.isArray(data.otaSettlements) ? data.otaSettlements : []).filter(
        (s: any) => s && s.hotelId === effectiveHotelId
      );
      const syncLogs = (Array.isArray(data.otaSyncLogs) ? data.otaSyncLogs : [])
        .filter((l: any) => l && l.hotelId === effectiveHotelId)
        .slice(0, 150);

      const inventoryMatrix = computeHotelInventoryMatrix(
        hotelRooms,
        hotelBookings,
        hotelBlocks,
        inventoryAllocations,
        startDate,
        matrixDays
      );

      return res.json({
        success: true,
        hotelId: effectiveHotelId,
        channels: hotelChannels,
        roomMappings,
        rateRules,
        inventoryAllocations,
        settlements,
        syncLogs,
        inventoryMatrix,
        ratePlans: ratePlansOf(inventoryAllocations, effectiveHotelId),
        roomTypeCatalog: OTA_ROOM_TYPE_CATALOG,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load OTA Channel Manager state",
      });
    }
  };

  const fetchRoomTypes = (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const badge = String(req.params.channelBadge || "MMT").toUpperCase();
    const roomTypes = OTA_ROOM_TYPE_CATALOG[badge] || OTA_ROOM_TYPE_CATALOG.MMT;
    return res.json({
      success: true,
      channelBadge: badge,
      roomTypes,
    });
  };

  const saveCredentials = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const rawRole = String(caller.rawRole || caller.role || "").toLowerCase();
    if (
      caller.role !== "Admin" &&
      caller.role !== "Owner" &&
      caller.role !== "SuperAdmin" &&
      !rawRole.includes("admin") &&
      !rawRole.includes("owner") &&
      !rawRole.includes("manager")
    ) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Only authorized administrators can manage OTA API credentials.",
      });
    }

    const {
      hotelId: reqHotelId,
      channelId,
      channelName,
      logoBadge,
      hotelCode,
      apiKey,
      apiSecret,
      authType,
      webhookUrl,
      apiEndpointUrl,
      commissionPercent,
      markupPercent,
    } = req.body || {};

    const cleanHotelCode = String(hotelCode || "").trim();
    if (!cleanHotelCode) {
      return res.status(400).json({
        success: false,
        error: "OTA Hotel ID / Hotel Code is required.",
      });
    }

    if (reqHotelId && !isCallerAuthorizedForHotel(caller, String(reqHotelId).trim())) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Cannot modify OTA credentials for hotel "${reqHotelId}".`,
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawChannels = Array.isArray(prevData.otaChannels) ? prevData.otaChannels : [];
        const otherHotelChannels = rawChannels.filter(
          (c: any) => c && c.hotelId && c.hotelId !== targetHotelId
        );
        const hotelChannels = ensureHotelOtaChannels(rawChannels, targetHotelId);

        let updatedChannel: any = null;
        const nextHotelChannels = hotelChannels.map((ch: any) => {
          const isMatch =
            ch.id === channelId ||
            (logoBadge && ch.logoBadge === logoBadge) ||
            (channelName && String(ch.name).toLowerCase() === String(channelName).toLowerCase());
          if (!isMatch) return ch;

          const newPlainKey =
            typeof apiKey === "string" && apiKey.trim() && !apiKey.includes("••••")
              ? apiKey.trim()
              : decryptOtaCredential(ch.encryptedApiKey || ch.apiKey || "");
          const newPlainSecret =
            typeof apiSecret === "string" && apiSecret.trim() && !apiSecret.includes("••••")
              ? apiSecret.trim()
              : decryptOtaCredential(ch.encryptedApiSecret || ch.apiSecret || "");

          const encKey = newPlainKey ? encryptOtaCredential(newPlainKey) : ch.encryptedApiKey || "";
          const encSecret = newPlainSecret
            ? encryptOtaCredential(newPlainSecret)
            : ch.encryptedApiSecret || "";
          const masked = newPlainKey ? maskOtaCredential(newPlainKey) : "Not Configured";
          const endpointClean =
            typeof apiEndpointUrl === "string" ? apiEndpointUrl.trim() : ch.apiEndpointUrl || "";

          // Do not fake Connected status when saving credentials; require Test API Connection or mark Pending Official OTA Endpoint
          const nextStatus =
            !newPlainKey || !newPlainSecret
              ? "Pending Configuration"
              : endpointClean
              ? "Pending Configuration"
              : "Pending Official OTA Endpoint";

          updatedChannel = {
            ...ch,
            hotelId: targetHotelId,
            hotelCode: cleanHotelCode,
            encryptedApiKey: encKey,
            encryptedApiSecret: encSecret,
            maskedApiKey: masked,
            hasSavedSecret: Boolean(newPlainSecret),
            authType: authType || ch.authType || "API Key + Secret",
            webhookUrl:
              webhookUrl ||
              ch.webhookUrl ||
              `/api/webhooks/ota/${String(ch.logoBadge || "mmt").toLowerCase()}?hotelId=${encodeURIComponent(targetHotelId)}`,
            apiEndpointUrl: endpointClean,
            commissionPercent:
              commissionPercent !== undefined ? Number(commissionPercent) : ch.commissionPercent,
            markupPercent: markupPercent !== undefined ? Number(markupPercent) : ch.markupPercent,
            connected: false,
            status: nextStatus,
            lastSyncError: endpointClean
              ? ""
              : "Credentials encrypted & saved. Live OTA activation is pending official OTA API endpoint or sandbox handshake verification.",
          };
          delete updatedChannel.apiKey;
          delete updatedChannel.apiSecret;
          return updatedChannel;
        });

        const logEntry = {
          id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          timestamp: new Date().toISOString(),
          channelId: updatedChannel?.id || channelId,
          channelName: updatedChannel?.name || channelName || "OTA",
          eventType: "CREDENTIAL_UPDATE",
          direction: "AUTH_CHECK",
          endpoint: "POST /api/ota/credentials",
          httpStatus: 200,
          status: "SUCCESS",
          latencyMs: 18,
          sanitizedPayload: redactOtaLogPayload({
            hotelCode: cleanHotelCode,
            authType: updatedChannel?.authType,
            maskedApiKey: updatedChannel?.maskedApiKey,
            hasSavedSecret: updatedChannel?.hasSavedSecret,
            status: updatedChannel?.status,
          }),
          retryCount: 0,
        };

        prevData.otaChannels = [...otherHotelChannels, ...nextHotelChannels];
        prevData.otaSyncLogs = [
          logEntry,
          ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
        ].slice(0, 300);

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(
          db,
          prevData,
          new Set(["otaChannels", "otaSyncLogs"])
        );

        return {
          channel: sanitizeOtaChannelForResponse(updatedChannel),
          channels: nextHotelChannels.map(sanitizeOtaChannelForResponse),
          logEntry,
        };
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to save OTA credentials",
      });
    }
  };

  const testConnection = async (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      channelId,
      hotelCode: bodyHotelCode,
      apiKey: bodyApiKey,
      apiSecret: bodyApiSecret,
      apiEndpointUrl: bodyEndpointUrl,
      useSandboxGateway,
      simulateFail,
    } = req.body || {};

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawChannels = Array.isArray(prevData.otaChannels) ? prevData.otaChannels : [];
        const otherHotelChannels = rawChannels.filter(
          (c: any) => c && c.hotelId && c.hotelId !== targetHotelId
        );
        const hotelChannels = ensureHotelOtaChannels(rawChannels, targetHotelId);
        const targetCh = hotelChannels.find((c: any) => c.id === channelId) || hotelChannels[0];

        if (!targetCh) {
          throw new Error("OTA Channel not found.");
        }

        const resolvedHotelCode = String(bodyHotelCode ?? targetCh.hotelCode ?? "").trim();
        const resolvedKey =
          typeof bodyApiKey === "string" && bodyApiKey.trim() && !bodyApiKey.includes("••••")
            ? bodyApiKey.trim()
            : decryptOtaCredential(targetCh.encryptedApiKey || targetCh.apiKey || "");
        const resolvedSecret =
          typeof bodyApiSecret === "string" && bodyApiSecret.trim() && !bodyApiSecret.includes("••••")
            ? bodyApiSecret.trim()
            : decryptOtaCredential(targetCh.encryptedApiSecret || targetCh.apiSecret || "");

        const badgeLower = String(targetCh.logoBadge || "mmt").toLowerCase();
        const sandboxUrl = `http://localhost:${PORT}/api/ota/sandbox-partner/${badgeLower}/ping`;
        const resolvedEndpoint =
          useSandboxGateway
            ? sandboxUrl
            : String(bodyEndpointUrl ?? targetCh.apiEndpointUrl ?? "").trim();

        const startTime = Date.now();
        let httpStatus = 0;
        let isSuccess = false;
        let nextStatus: string = "Pending Configuration";
        let statusMessage = "";
        let errorMessage = "";

        if (!resolvedHotelCode || !resolvedKey || !resolvedSecret) {
          httpStatus = 400;
          isSuccess = false;
          nextStatus = "Pending Configuration";
          errorMessage =
            "Missing Hotel Code, API Key, or API Secret. Please save complete credentials first.";
        } else if (!resolvedEndpoint) {
          // Honest reporting when no official external OTA API endpoint or sandbox endpoint is configured
          httpStatus = 202;
          isSuccess = false;
          nextStatus = "Pending Official OTA Endpoint";
          errorMessage = `Credentials saved & encrypted for ${targetCh.name} (${resolvedHotelCode}), but no live OTA partner endpoint URL is configured. Enable Sandbox Gateway or enter official ${targetCh.name} endpoint URL to verify connection.`;
        } else {
          try {
            const targetUrl = resolvedEndpoint.startsWith("http")
              ? resolvedEndpoint
              : `http://localhost:${PORT}${resolvedEndpoint.startsWith("/") ? "" : "/"}${resolvedEndpoint}`;
            const hmacSig = crypto
              .createHmac("sha256", resolvedSecret)
              .update(`${resolvedHotelCode}:${resolvedKey}`)
              .digest("hex");

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const resp = await fetch(targetUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-ota-hotel-code": resolvedHotelCode,
                "x-ota-api-key": resolvedKey,
                "x-ota-signature": hmacSig,
                ...(simulateFail ? { "x-simulate-fail": "true" } : {}),
              },
              body: JSON.stringify({
                channel: targetCh.name,
                hotelCode: resolvedHotelCode,
                authType: targetCh.authType || "API Key + Secret",
                simulateFail: Boolean(simulateFail),
              }),
              signal: controller.signal,
            });
            clearTimeout(timer);
            httpStatus = resp.status;
            const respJson: any = await resp.json().catch(() => ({}));
            if (resp.ok && respJson?.success !== false) {
              isSuccess = true;
              nextStatus = "Healthy";
              statusMessage =
                respJson?.message ||
                `Verified ${targetCh.name} API handshake (HTTP ${resp.status}).`;
            } else {
              isSuccess = false;
              nextStatus = resp.status === 401 || resp.status === 403 ? "Auth Error" : "Sync Failed";
              errorMessage =
                respJson?.error || `OTA endpoint returned HTTP ${resp.status}.`;
            }
          } catch (netErr: any) {
            httpStatus = 503;
            isSuccess = false;
            nextStatus = "Sync Failed";
            errorMessage = `Network/timeout error reaching OTA endpoint: ${netErr?.message || "Connection refused"}`;
          }
        }

        const latencyMs = Math.max(1, Date.now() - startTime);
        const nowFormatted = new Date().toLocaleString("en-IN");

        let updatedChannel: any = null;
        const nextHotelChannels = hotelChannels.map((ch: any) => {
          if (ch.id !== targetCh.id) return ch;
          updatedChannel = {
            ...ch,
            hotelCode: resolvedHotelCode || ch.hotelCode,
            encryptedApiKey: resolvedKey ? encryptOtaCredential(resolvedKey) : ch.encryptedApiKey,
            encryptedApiSecret: resolvedSecret
              ? encryptOtaCredential(resolvedSecret)
              : ch.encryptedApiSecret,
            maskedApiKey: resolvedKey ? maskOtaCredential(resolvedKey) : ch.maskedApiKey,
            hasSavedSecret: Boolean(resolvedSecret),
            apiEndpointUrl: resolvedEndpoint || ch.apiEndpointUrl || "",
            connected: isSuccess,
            status: nextStatus,
            lastSync: isSuccess ? `${nowFormatted} (Handshake Verified)` : ch.lastSync,
            lastSyncError: isSuccess ? "" : errorMessage,
          };
          delete updatedChannel.apiKey;
          delete updatedChannel.apiSecret;
          return updatedChannel;
        });

        const logEntry = {
          id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          timestamp: new Date().toISOString(),
          channelId: targetCh.id,
          channelName: targetCh.name,
          eventType: httpStatus === 401 || httpStatus === 403 ? "AUTH_ERROR" : "API_TEST",
          direction: "AUTH_CHECK",
          endpoint: resolvedEndpoint || "UNCONFIGURED_OTA_ENDPOINT",
          httpStatus,
          status: isSuccess
            ? "SUCCESS"
            : nextStatus === "Pending Official OTA Endpoint"
            ? "PENDING_ENDPOINT"
            : "FAILED",
          latencyMs,
          errorMessage: isSuccess ? undefined : errorMessage,
          sanitizedPayload: redactOtaLogPayload({
            channel: targetCh.name,
            hotelCode: resolvedHotelCode,
            endpoint: resolvedEndpoint || "none",
            maskedApiKey: maskOtaCredential(resolvedKey),
            resultStatus: nextStatus,
          }),
          retryPayload: isSuccess
            ? undefined
            : {
                action: "TEST_CONNECTION",
                channelId: targetCh.id,
                hotelCode: resolvedHotelCode,
                apiEndpointUrl: resolvedEndpoint || sandboxUrl,
              },
          retryCount: 0,
        };

        prevData.otaChannels = [...otherHotelChannels, ...nextHotelChannels];
        prevData.otaSyncLogs = [
          logEntry,
          ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
        ].slice(0, 300);

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(
          db,
          prevData,
          new Set(["otaChannels", "otaSyncLogs"])
        );

        return {
          verified: isSuccess,
          status: nextStatus,
          message: isSuccess ? statusMessage : errorMessage,
          channel: sanitizeOtaChannelForResponse(updatedChannel),
          channels: nextHotelChannels.map(sanitizeOtaChannelForResponse),
          logEntry,
        };
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to test OTA API connection",
      });
    }
  };

  return { sandboxPartner, getOtaState, fetchRoomTypes, saveCredentials, testConnection };
}
