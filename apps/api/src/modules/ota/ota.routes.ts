// HTTP routes of the "ota" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import crypto from "crypto";
import { decryptOtaCredential, encryptOtaCredential, getMongoDatabase, maskOtaCredential, sanitizeOtaChannelForResponse, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerOtaRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { OTA_ROOM_TYPE_CATALOG, PORT, computeHotelInventoryMatrix, ensureHotelOtaChannels, isCallerAuthorizedForHotel, redactOtaLogPayload, resolveCallerIdentity, resolveHotelAiosellConfig } = legacyCtx;
    // ---- moved from legacy/server.ts line 12594
  // Built-in RFC/HTNG-compliant OTA Sandbox Partner Server Endpoint (for real HTTP roundtrip verification & Test A/C/D/J)
  app.post("/api/ota/sandbox-partner/:channel/:action", (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 12656
  // 1. GET /api/ota/state — Complete OTA Channel Manager State & Live Date-Wise Inventory
  app.get("/api/ota/state", async (req, res) => {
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
        7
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
        roomTypeCatalog: OTA_ROOM_TYPE_CATALOG,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load OTA Channel Manager state",
      });
    }
  });
    // ---- moved from legacy/server.ts line 12738
  // 2. GET /api/ota/fetch-room-types/:channelBadge — Fetch supported OTA Room Types
  app.get("/api/ota/fetch-room-types/:channelBadge", (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 12753
  // 3. POST /api/ota/credentials — Save & Encrypt OTA API Key, Secret & Webhook Config (Admin-only)
  app.post("/api/ota/credentials", async (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 12937
  // 4. POST /api/ota/test-connection — Real Outbound Handshake Verification (No Fake Success)
  app.post("/api/ota/test-connection", async (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 13161
  // 5. POST /api/ota/toggle-connection — Connect or Disconnect Channel Safely
  app.post("/api/ota/toggle-connection", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const { hotelId: reqHotelId, channelId } = req.body || {};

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

        let toggledChannel: any = null;
        const nextHotelChannels = hotelChannels.map((ch: any) => {
          if (ch.id !== channelId) return ch;
          if (ch.connected) {
            toggledChannel = {
              ...ch,
              connected: false,
              status: "Disconnected",
            };
            return toggledChannel;
          }
          const hasKey = Boolean(decryptOtaCredential(ch.encryptedApiKey || ch.apiKey || ""));
          const hasSecret = Boolean(decryptOtaCredential(ch.encryptedApiSecret || ch.apiSecret || ""));
          if (!ch.hotelCode || !hasKey || !hasSecret) {
            toggledChannel = {
              ...ch,
              connected: false,
              status: "Pending Configuration",
              lastSyncError: "Cannot connect without valid Hotel Code, API Key, and API Secret.",
            };
            return toggledChannel;
          }
          if (!ch.apiEndpointUrl) {
            toggledChannel = {
              ...ch,
              connected: false,
              status: "Pending Official OTA Endpoint",
              lastSyncError: "Credentials saved, awaiting official OTA API endpoint or Sandbox Gateway verification.",
            };
            return toggledChannel;
          }
          toggledChannel = {
            ...ch,
            connected: true,
            status: "Healthy",
            lastSyncError: "",
          };
          return toggledChannel;
        });

        prevData.otaChannels = [...otherHotelChannels, ...nextHotelChannels];
        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaChannels"]));

        return {
          channel: sanitizeOtaChannelForResponse(toggledChannel),
          channels: nextHotelChannels.map(sanitizeOtaChannelForResponse),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to toggle OTA connection",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13246
  // 6. POST /api/ota/mappings & DELETE /api/ota/mappings/:id — Room Mapping Management
  app.post("/api/ota/mappings", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      id,
      hotelId: reqHotelId,
      channelId,
      channelName,
      pmsCategoryId,
      pmsCategoryName,
      otaRoomTypeCode,
      otaRoomTypeName,
      standardOccupancy,
      maxOccupancy,
      mealPlan,
      ratePlanCode,
      status,
    } = req.body || {};

    const cleanCat = String(pmsCategoryName || "").trim();
    const cleanOtaCode = String(otaRoomTypeCode || "").trim();
    const cleanOtaName = String(otaRoomTypeName || "").trim();
    const cleanMealPlan = String(mealPlan || "EP (Room Only)").trim();

    if (!channelId || !cleanCat || !cleanOtaCode || !cleanOtaName) {
      return res.status(400).json({
        success: false,
        error: "Channel, PMS Room Category, and OTA Room Type are required.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawMappings: any[] = Array.isArray(prevData.otaRoomMappings)
          ? prevData.otaRoomMappings
          : [];
        const hotelMappings = rawMappings.filter((m) => m && m.hotelId === targetHotelId);

        // Prevent duplicate mapping for the same (channelId + pmsCategoryName + mealPlan) or (channelId + otaRoomTypeCode + mealPlan)
        const duplicate = hotelMappings.find(
          (m) =>
            m.id !== id &&
            m.channelId === channelId &&
            m.mealPlan === cleanMealPlan &&
            (m.pmsCategoryName.toLowerCase() === cleanCat.toLowerCase() ||
              m.otaRoomTypeCode.toLowerCase() === cleanOtaCode.toLowerCase())
        );
        if (duplicate) {
          throw new Error(
            `Duplicate mapping prevented: "${cleanCat}" or OTA Room Type "${cleanOtaName}" (${cleanMealPlan}) is already mapped for ${channelName || channelId}.`
          );
        }

        const mappingRecord = {
          id: id || `MAP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          channelId,
          channelName: channelName || "OTA",
          pmsCategoryId: pmsCategoryId || `grp-${cleanCat.toLowerCase().replace(/\s+/g, "-")}`,
          pmsCategoryName: cleanCat,
          otaRoomTypeCode: cleanOtaCode,
          otaRoomTypeName: cleanOtaName,
          standardOccupancy: Math.max(1, Number(standardOccupancy) || 2),
          maxOccupancy: Math.max(1, Number(maxOccupancy) || 3),
          mealPlan: cleanMealPlan,
          ratePlanCode: String(ratePlanCode || `${cleanOtaCode}-${cleanMealPlan.slice(0, 2).toUpperCase()}`).trim(),
          status: status || "Active",
          updatedAt: new Date().toISOString(),
        };

        const exists = rawMappings.some((m) => m && m.id === mappingRecord.id);
        prevData.otaRoomMappings = exists
          ? rawMappings.map((m) => (m && m.id === mappingRecord.id ? mappingRecord : m))
          : [mappingRecord, ...rawMappings];

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaRoomMappings"]));

        return {
          mapping: mappingRecord,
          roomMappings: prevData.otaRoomMappings.filter(
            (m: any) => m && m.hotelId === targetHotelId
          ),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to save room mapping",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13353
  app.delete("/api/ota/mappings/:id", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const mappingId = String(req.params.id || "").trim();
    const targetHotelId = String(
      req.query.hotelId || req.headers["x-target-hotel-id"] || caller.hotelId || "hotel-1"
    ).trim();

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const rawMappings: any[] = Array.isArray(prevData.otaRoomMappings)
          ? prevData.otaRoomMappings
          : [];
        prevData.otaRoomMappings = rawMappings.filter((m) => m && m.id !== mappingId);

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaRoomMappings"]));

        return {
          roomMappings: prevData.otaRoomMappings.filter(
            (m: any) => m && m.hotelId === targetHotelId
          ),
        };
      });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to delete room mapping",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13397
  // 7. POST /api/ota/rates & POST /api/ota/rates/bulk — OTA Rate Management
  app.post("/api/ota/rates", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      id,
      hotelId: reqHotelId,
      channelId,
      channelName,
      pmsCategoryName,
      pmsBasePrice,
      otaBasePrice,
      weekdayRate,
      weekendRate,
      extraPersonCharge,
      mealPlan,
      mealPlanAddonPrice,
      ratePlanCode,
      minStayNights,
      maxStayNights,
      closedToArrival,
      closedToDeparture,
      seasonalOverrides,
    } = req.body || {};

    const cleanCat = String(pmsCategoryName || "").trim();
    if (!channelId || !cleanCat) {
      return res.status(400).json({
        success: false,
        error: "OTA Channel and PMS Room Category are required.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawRates: any[] = Array.isArray(prevData.otaRateRules) ? prevData.otaRateRules : [];
        const existingRule = rawRates.find(
          (r) =>
            r &&
            r.hotelId === targetHotelId &&
            (r.id === id ||
              (r.channelId === channelId &&
                String(r.pmsCategoryName).toLowerCase() === cleanCat.toLowerCase() &&
                String(r.mealPlan || "EP (Room Only)") === String(mealPlan || "EP (Room Only)")))
        );

        const baseOta = Math.max(0, Number(otaBasePrice) || Number(pmsBasePrice) || 2000);
        const ruleRecord = {
          id: existingRule?.id || id || `RATE-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          channelId,
          channelName: channelName || existingRule?.channelName || "OTA",
          pmsCategoryName: cleanCat,
          pmsBasePrice: Math.max(0, Number(pmsBasePrice) || existingRule?.pmsBasePrice || 2000),
          otaBasePrice: baseOta,
          weekdayRate: Math.max(0, Number(weekdayRate) || baseOta),
          weekendRate: Math.max(0, Number(weekendRate) || Math.round(baseOta * 1.1)),
          extraPersonCharge: Math.max(0, Number(extraPersonCharge ?? existingRule?.extraPersonCharge ?? 500)),
          mealPlan: String(mealPlan || existingRule?.mealPlan || "EP (Room Only)"),
          mealPlanAddonPrice: Math.max(0, Number(mealPlanAddonPrice ?? existingRule?.mealPlanAddonPrice ?? 0)),
          ratePlanCode: String(
            ratePlanCode || existingRule?.ratePlanCode || `RP-${cleanCat.slice(0, 3).toUpperCase()}`
          ),
          minStayNights: Math.max(1, Number(minStayNights) || 1),
          maxStayNights: Math.max(1, Number(maxStayNights) || 30),
          closedToArrival: Boolean(closedToArrival),
          closedToDeparture: Boolean(closedToDeparture),
          seasonalOverrides: Array.isArray(seasonalOverrides)
            ? seasonalOverrides
            : existingRule?.seasonalOverrides || [],
          updatedAt: new Date().toISOString(),
        };

        const exists = rawRates.some((r) => r && r.id === ruleRecord.id);
        prevData.otaRateRules = exists
          ? rawRates.map((r) => (r && r.id === ruleRecord.id ? ruleRecord : r))
          : [ruleRecord, ...rawRates];

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaRateRules"]));

        return {
          rateRule: ruleRecord,
          rateRules: prevData.otaRateRules.filter((r: any) => r && r.hotelId === targetHotelId),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to save OTA rate rule",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13505
  // Bulk Seasonal / Date-Range Price Update across selected channels & categories
  app.post("/api/ota/rates/bulk", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      channelIds,
      pmsCategoryName,
      label,
      startDate,
      endDate,
      price,
      minStayNights,
    } = req.body || {};

    if (!pmsCategoryName || !startDate || !endDate || !price) {
      return res.status(400).json({
        success: false,
        error: "Category, Start Date, End Date, and Price are required for bulk rate update.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const hotelChannels = ensureHotelOtaChannels(
          Array.isArray(prevData.otaChannels) ? prevData.otaChannels : [],
          targetHotelId
        );
        const targetChIds: string[] =
          Array.isArray(channelIds) && channelIds.length > 0
            ? channelIds
            : hotelChannels.map((c) => c.id);

        const rawRates: any[] = Array.isArray(prevData.otaRateRules) ? prevData.otaRateRules : [];
        const newOverride = {
          id: `SEAS-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          label: String(label || "Seasonal / Date Override").trim(),
          startDate,
          endDate,
          price: Number(price),
          minStayNights: Math.max(1, Number(minStayNights) || 1),
        };

        const updatedRules = [...rawRates];
        for (const chId of targetChIds) {
          const chObj = hotelChannels.find((c) => c.id === chId);
          const idx = updatedRules.findIndex(
            (r) =>
              r &&
              r.hotelId === targetHotelId &&
              r.channelId === chId &&
              String(r.pmsCategoryName).toLowerCase() === String(pmsCategoryName).toLowerCase()
          );
          if (idx >= 0) {
            const existingOverrides = Array.isArray(updatedRules[idx].seasonalOverrides)
              ? updatedRules[idx].seasonalOverrides
              : [];
            updatedRules[idx] = {
              ...updatedRules[idx],
              seasonalOverrides: [newOverride, ...existingOverrides],
              updatedAt: new Date().toISOString(),
            };
          } else {
            updatedRules.unshift({
              id: `RATE-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              hotelId: targetHotelId,
              channelId: chId,
              channelName: chObj?.name || "OTA",
              pmsCategoryName,
              pmsBasePrice: Number(price),
              otaBasePrice: Number(price),
              weekdayRate: Number(price),
              weekendRate: Number(price),
              extraPersonCharge: 500,
              mealPlan: "EP (Room Only)",
              mealPlanAddonPrice: 0,
              ratePlanCode: `RP-${String(pmsCategoryName).slice(0, 3).toUpperCase()}`,
              minStayNights: Math.max(1, Number(minStayNights) || 1),
              maxStayNights: 30,
              closedToArrival: false,
              closedToDeparture: false,
              seasonalOverrides: [newOverride],
              updatedAt: new Date().toISOString(),
            });
          }
        }

        prevData.otaRateRules = updatedRules;
        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaRateRules"]));

        return {
          rateRules: prevData.otaRateRules.filter((r: any) => r && r.hotelId === targetHotelId),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to apply bulk OTA rate update",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13622
  // 8. POST /api/ota/inventory/allocation — Date-Wise Inventory Allocation & Stop-Sell
  app.post("/api/ota/inventory/allocation", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      pmsCategoryName,
      channelId,
      channelName,
      date,
      allocatedRooms,
      stopSell,
    } = req.body || {};

    if (!pmsCategoryName || !date) {
      return res.status(400).json({
        success: false,
        error: "Category and Date are required for inventory allocation.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawAllocs: any[] = Array.isArray(prevData.otaInventoryAllocations)
          ? prevData.otaInventoryAllocations
          : [];
        const existingIdx = rawAllocs.findIndex(
          (a) =>
            a &&
            a.hotelId === targetHotelId &&
            a.pmsCategoryName === pmsCategoryName &&
            a.date === date &&
            (a.channelId || "ALL") === (channelId || "ALL")
        );

        const allocRecord = {
          id:
            existingIdx >= 0
              ? rawAllocs[existingIdx].id
              : `INVALLOC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          pmsCategoryName,
          channelId: channelId || "ALL",
          channelName: channelName || "All Connected OTAs",
          date,
          allocatedRooms: Math.max(0, Number(allocatedRooms) || 0),
          stopSell: Boolean(stopSell),
          updatedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          rawAllocs[existingIdx] = allocRecord;
        } else {
          rawAllocs.unshift(allocRecord);
        }
        prevData.otaInventoryAllocations = rawAllocs;

        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaInventoryAllocations"]));

        const hotelRooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter(
          (r: any) => r && r.hotelId === targetHotelId
        );
        const hotelBookings = (Array.isArray(prevData.bookings) ? prevData.bookings : []).filter(
          (b: any) => b && b.hotelId === targetHotelId
        );
        const hotelBlocks = (Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : []).filter(
          (b: any) => b && b.hotelId === targetHotelId
        );
        const hotelAllocs = prevData.otaInventoryAllocations.filter(
          (a: any) => a && a.hotelId === targetHotelId
        );

        return {
          allocation: allocRecord,
          inventoryAllocations: hotelAllocs,
          inventoryMatrix: computeHotelInventoryMatrix(
            hotelRooms,
            hotelBookings,
            hotelBlocks,
            hotelAllocs
          ),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to update OTA inventory allocation",
      });
    }
  });
    // ---- moved from legacy/server.ts line 13728
  // 9. POST /api/ota/push — Real 2-Way PMS → OTA Rate & Inventory Synchronization
  app.post("/api/ota/push", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      channelId,
      pushType = "FULL_ARI", // 'RATES' | 'INVENTORY' | 'FULL_ARI'
      categoryFilter,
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

        const targetChannels = channelId
          ? hotelChannels.filter((c) => c.id === channelId)
          : hotelChannels.filter((c) => c.connected || c.hotelCode);

        if (targetChannels.length === 0) {
          throw new Error(
            "No connected or configured OTA channels found to push Rates & Inventory. Configure an OTA channel first."
          );
        }

        const hotelRooms = (Array.isArray(prevData.rooms) ? prevData.rooms : []).filter(
          (r: any) => r && r.hotelId === targetHotelId
        );
        const hotelBookings = (Array.isArray(prevData.bookings) ? prevData.bookings : []).filter(
          (b: any) => b && b.hotelId === targetHotelId
        );
        const hotelBlocks = (Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : []).filter(
          (b: any) => b && b.hotelId === targetHotelId
        );
        const hotelMappings = (
          Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : []
        ).filter((m: any) => m && m.hotelId === targetHotelId);
        const hotelRates = (Array.isArray(prevData.otaRateRules) ? prevData.otaRateRules : []).filter(
          (r: any) => r && r.hotelId === targetHotelId
        );
        const hotelAllocs = (
          Array.isArray(prevData.otaInventoryAllocations) ? prevData.otaInventoryAllocations : []
        ).filter((a: any) => a && a.hotelId === targetHotelId);

        const matrix = computeHotelInventoryMatrix(
          hotelRooms,
          hotelBookings,
          hotelBlocks,
          hotelAllocs
        );

        const newLogs: any[] = [];
        const channelResults: any[] = [];
        const updatedChannelsMap = new Map<string, any>();

        for (const ch of targetChannels) {
          const startTime = Date.now();
          const plainKey = decryptOtaCredential(ch.encryptedApiKey || ch.apiKey || "");
          const plainSecret = decryptOtaCredential(ch.encryptedApiSecret || ch.apiSecret || "");
          const chMappings = hotelMappings.filter((m: any) => m.channelId === ch.id);
          const chRates = hotelRates.filter((r: any) => r.channelId === ch.id);

          const categoriesToPush = categoryFilter
            ? matrix.dateWiseByCategory.filter((c) => c.categoryName === categoryFilter)
            : matrix.dateWiseByCategory;

          const outboundPayload = {
            hotelCode: ch.hotelCode,
            channel: ch.name,
            pushType,
            mappingsCount: chMappings.length,
            rates:
              pushType === "INVENTORY"
                ? []
                : categoriesToPush.map((cat) => {
                    const rule = chRates.find(
                      (r: any) =>
                        String(r.pmsCategoryName).toLowerCase() === cat.categoryName.toLowerCase()
                    );
                    const mapping = chMappings.find(
                      (m: any) =>
                        String(m.pmsCategoryName).toLowerCase() === cat.categoryName.toLowerCase()
                    );
                    const computedOtaPrice =
                      rule?.otaBasePrice ||
                      Math.round(cat.basePrice * (1 + (Number(ch.markupPercent) || 15) / 100));
                    return {
                      pmsCategory: cat.categoryName,
                      otaRoomTypeCode: mapping?.otaRoomTypeCode || "UNMAPPED",
                      basePrice: computedOtaPrice,
                      weekdayRate: rule?.weekdayRate || computedOtaPrice,
                      weekendRate: rule?.weekendRate || Math.round(computedOtaPrice * 1.1),
                      extraPersonCharge: rule?.extraPersonCharge ?? cat.extraPersonCharge,
                      mealPlan: rule?.mealPlan || mapping?.mealPlan || "EP (Room Only)",
                      minStayNights: rule?.minStayNights || 1,
                      maxStayNights: rule?.maxStayNights || 30,
                    };
                  }),
            inventory:
              pushType === "RATES"
                ? []
                : categoriesToPush.map((cat) => ({
                    pmsCategory: cat.categoryName,
                    dailyAvailability: cat.daily.map((d) => ({
                      date: d.date,
                      availableRooms: d.availableRooms,
                      stopSell: d.stopSell,
                    })),
                  })),
          };

          let httpStatus = 0;
          let pushSuccess = false;
          let errorMessage = "";
          let endpointUsed = ch.apiEndpointUrl || "";

          if (!ch.hotelCode || !plainKey || !plainSecret) {
            httpStatus = 401;
            pushSuccess = false;
            errorMessage = `Cannot push to ${ch.name}: API Key/Secret or Hotel Code not configured.`;
          } else if (!endpointUsed) {
            httpStatus = 202;
            pushSuccess = false;
            errorMessage = `ARI payload prepared for ${ch.name} (${ch.hotelCode}), but channel is Pending Official OTA Endpoint configuration.`;
          } else {
            try {
              const ariUrl = endpointUsed.replace(/\/ping$/, "/ari-push");
              const fullUrl = ariUrl.startsWith("http")
                ? ariUrl
                : `http://localhost:${PORT}${ariUrl.startsWith("/") ? "" : "/"}${ariUrl}`;
              endpointUsed = fullUrl;
              const hmacSig = crypto
                .createHmac("sha256", plainSecret)
                .update(`${ch.hotelCode}:${plainKey}`)
                .digest("hex");

              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), 5000);
              const resp = await fetch(fullUrl, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-ota-hotel-code": ch.hotelCode,
                  "x-ota-api-key": plainKey,
                  "x-ota-signature": hmacSig,
                  ...(simulateFail ? { "x-simulate-fail": "true" } : {}),
                },
                body: JSON.stringify({
                  ...outboundPayload,
                  simulateFail: Boolean(simulateFail),
                }),
                signal: controller.signal,
              });
              clearTimeout(timer);
              httpStatus = resp.status;
              const respJson: any = await resp.json().catch(() => ({}));
              if (resp.ok && respJson?.success !== false) {
                pushSuccess = true;
              } else {
                pushSuccess = false;
                errorMessage =
                  respJson?.error || `OTA Partner endpoint returned HTTP ${resp.status}.`;
              }
            } catch (err: any) {
              httpStatus = 502;
              pushSuccess = false;
              errorMessage = `Failed to push ARI to ${ch.name}: ${err?.message || "Gateway error"}`;
            }
          }

          const latencyMs = Math.max(1, Date.now() - startTime);
          const nowStr = new Date().toLocaleString("en-IN");

          const updatedCh = {
            ...ch,
            status: pushSuccess
              ? "Healthy"
              : !endpointUsed
              ? "Pending Official OTA Endpoint"
              : "Sync Failed",
            lastSync: pushSuccess ? `${nowStr} (${pushType})` : ch.lastSync,
            lastSyncError: pushSuccess ? "" : errorMessage,
          };
          updatedChannelsMap.set(ch.id, updatedCh);

          const eventType =
            pushType === "RATES"
              ? "RATE_PUSH"
              : pushType === "INVENTORY"
              ? "INVENTORY_PUSH"
              : "FULL_ARI_PUSH";

          const logRecord = {
            id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: targetHotelId,
            timestamp: new Date().toISOString(),
            channelId: ch.id,
            channelName: ch.name,
            eventType,
            direction: "OUTBOUND_PUSH",
            endpoint: endpointUsed || "UNCONFIGURED_OTA_ENDPOINT",
            httpStatus,
            status: pushSuccess
              ? "SUCCESS"
              : !endpointUsed
              ? "PENDING_ENDPOINT"
              : "FAILED",
            latencyMs,
            errorMessage: pushSuccess ? undefined : errorMessage,
            sanitizedPayload: redactOtaLogPayload(outboundPayload),
            retryPayload: pushSuccess
              ? undefined
              : {
                  action: "ARI_PUSH",
                  channelId: ch.id,
                  pushType,
                  categoryFilter,
                },
            retryCount: 0,
          };
          newLogs.push(logRecord);
          channelResults.push({
            channelId: ch.id,
            channelName: ch.name,
            success: pushSuccess,
            httpStatus,
            errorMessage: pushSuccess ? undefined : errorMessage,
          });
        }

        const nextHotelChannels = hotelChannels.map((ch) =>
          updatedChannelsMap.has(ch.id) ? updatedChannelsMap.get(ch.id) : ch
        );
        prevData.otaChannels = [...otherHotelChannels, ...nextHotelChannels];
        prevData.otaSyncLogs = [
          ...newLogs,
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
          results: channelResults,
          channels: nextHotelChannels.map(sanitizeOtaChannelForResponse),
          syncLogs: prevData.otaSyncLogs
            .filter((l: any) => l && l.hotelId === targetHotelId)
            .slice(0, 150),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to execute OTA rate & inventory push",
      });
    }
  });
    // ---- moved from legacy/server.ts line 14009
  // 10. POST /api/ota/logs/:logId/retry — Retry a Failed OTA API Sync or Handshake Request (Test J)
  app.post("/api/ota/logs/:logId/retry", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const logId = String(req.params.logId || "").trim();
    const { hotelId: reqHotelId } = req.body || {};

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawLogs: any[] = Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : [];
        const targetLog = rawLogs.find((l) => l && l.id === logId);
        if (!targetLog) {
          throw new Error("Sync log entry not found.");
        }

        const rawChannels = Array.isArray(prevData.otaChannels) ? prevData.otaChannels : [];
        const otherHotelChannels = rawChannels.filter(
          (c: any) => c && c.hotelId && c.hotelId !== targetHotelId
        );
        const hotelChannels = ensureHotelOtaChannels(rawChannels, targetHotelId);
        const ch = hotelChannels.find((c) => c.id === targetLog.channelId) || hotelChannels[0];
        if (!ch) {
          throw new Error("Associated OTA channel not found.");
        }

        const plainKey = decryptOtaCredential(ch.encryptedApiKey || ch.apiKey || "");
        const plainSecret = decryptOtaCredential(ch.encryptedApiSecret || ch.apiSecret || "");
        const badgeLower = String(ch.logoBadge || "mmt").toLowerCase();
        const fallbackSandboxUrl =
          targetLog.eventType === "API_TEST" || targetLog.eventType === "AUTH_ERROR"
            ? `http://localhost:${PORT}/api/ota/sandbox-partner/${badgeLower}/ping`
            : `http://localhost:${PORT}/api/ota/sandbox-partner/${badgeLower}/ari-push`;
        const endpointUrl =
          ch.apiEndpointUrl && ch.apiEndpointUrl.startsWith("http")
            ? ch.apiEndpointUrl
            : fallbackSandboxUrl;

        const startTime = Date.now();
        let retrySuccess = false;
        let httpStatus = 0;
        let errorMessage = "";

        if (!ch.hotelCode || !plainKey || !plainSecret) {
          httpStatus = 401;
          errorMessage = "Missing Hotel Code, API Key, or Secret on retry.";
        } else {
          try {
            const hmacSig = crypto
              .createHmac("sha256", plainSecret)
              .update(`${ch.hotelCode}:${plainKey}`)
              .digest("hex");
            const resp = await fetch(endpointUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-ota-hotel-code": ch.hotelCode,
                "x-ota-api-key": plainKey,
                "x-ota-signature": hmacSig,
              },
              body: JSON.stringify({
                hotelCode: ch.hotelCode,
                channel: ch.name,
                retriedFromLogId: logId,
              }),
            });
            httpStatus = resp.status;
            const respJson: any = await resp.json().catch(() => ({}));
            if (resp.ok && respJson?.success !== false) {
              retrySuccess = true;
            } else {
              errorMessage = respJson?.error || `HTTP ${resp.status} on retry`;
            }
          } catch (err: any) {
            httpStatus = 502;
            errorMessage = err?.message || "Network error on retry";
          }
        }

        const latencyMs = Math.max(1, Date.now() - startTime);
        const nowStr = new Date().toLocaleString("en-IN");

        const nextLogs = rawLogs.map((l) => {
          if (!l || l.id !== logId) return l;
          return {
            ...l,
            timestamp: new Date().toISOString(),
            httpStatus,
            status: retrySuccess ? "RETRIED" : "FAILED",
            latencyMs,
            errorMessage: retrySuccess ? undefined : errorMessage,
            retryCount: (Number(l.retryCount) || 0) + 1,
          };
        });

        const nextHotelChannels = hotelChannels.map((c) => {
          if (c.id !== ch.id) return c;
          return {
            ...c,
            connected: retrySuccess ? true : c.connected,
            status: retrySuccess ? "Healthy" : "Sync Failed",
            apiEndpointUrl: c.apiEndpointUrl || endpointUrl,
            lastSync: retrySuccess ? `${nowStr} (Retry Succeeded)` : c.lastSync,
            lastSyncError: retrySuccess ? "" : errorMessage,
          };
        });

        prevData.otaChannels = [...otherHotelChannels, ...nextHotelChannels];
        prevData.otaSyncLogs = nextLogs;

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
          retrySuccess,
          httpStatus,
          log: nextLogs.find((l) => l && l.id === logId),
          channels: nextHotelChannels.map(sanitizeOtaChannelForResponse),
          syncLogs: nextLogs.filter((l: any) => l && l.hotelId === targetHotelId).slice(0, 150),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to retry OTA log entry",
      });
    }
  });
    // ---- moved from legacy/server.ts line 14155
  // 11. POST /api/webhooks/ota/:channel — Inbound OTA → PMS Webhook (New Booking, Modification, Cancellation)
  app.post("/api/webhooks/ota/:channel", async (req, res) => {
    const channelParam = String(req.params.channel || "mmt").toUpperCase();
    const {
      hotelId: bodyHotelId,
      eventType = "BOOKING_NEW", // 'BOOKING_NEW' | 'BOOKING_MODIFIED' | 'BOOKING_CANCELLED'
      otaBookingId,
      guestName,
      mobile,
      email,
      roomCategory,
      otaRoomTypeCode,
      checkInDate,
      checkOutDate,
      numGuests = 2,
      bookingAmount,
      paymentStatus = "Partially Paid",
      amountPaid,
      cancellationReason,
      authorizeRefund = false,
      refundAmount = 0,
    } = req.body || {};

    const cleanOtaBookingId = String(otaBookingId || "").trim();
    if (!cleanOtaBookingId) {
      return res.status(400).json({
        success: false,
        error: "otaBookingId is required for OTA webhook processing.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(
          req.query.hotelId || bodyHotelId || prevData.hotels?.[0]?.id || "hotel-1"
        ).trim();

        const channelMap: Record<string, string> = {
          MMT: "MakeMyTrip",
          MAKEMYTRIP: "MakeMyTrip",
          GOI: "Goibibo",
          GOIBIBO: "Goibibo",
          BDC: "Booking.com",
          "BOOKING.COM": "Booking.com",
          AGD: "Agoda",
          AGODA: "Agoda",
        };
        const resolvedChannelName = channelMap[channelParam] || channelParam;

        const hotelChannels = ensureHotelOtaChannels(
          Array.isArray(prevData.otaChannels) ? prevData.otaChannels : [],
          targetHotelId
        );
        const channelObj =
          hotelChannels.find(
            (c) =>
              c.logoBadge === channelParam ||
              String(c.name).toLowerCase() === resolvedChannelName.toLowerCase()
          ) || hotelChannels[0];
        const commPercent = Number(channelObj?.commissionPercent ?? 15);

        const allBookings: any[] = Array.isArray(prevData.bookings) ? prevData.bookings : [];
        const allRooms: any[] = Array.isArray(prevData.rooms) ? prevData.rooms : [];
        const hotelRooms = allRooms.filter((r) => r && r.hotelId === targetHotelId);
        const hotelBlocks = (Array.isArray(prevData.roomBlocks) ? prevData.roomBlocks : []).filter(
          (b: any) => b && b.hotelId === targetHotelId
        );
        const hotelMappings = (
          Array.isArray(prevData.otaRoomMappings) ? prevData.otaRoomMappings : []
        ).filter((m: any) => m && m.hotelId === targetHotelId);

        // Locate existing PMS booking by sourceBookingId or id
        const existingBkg = allBookings.find(
          (b) =>
            b &&
            b.hotelId === targetHotelId &&
            (b.sourceBookingId === cleanOtaBookingId || b.id === cleanOtaBookingId)
        );

        const nowIso = new Date().toISOString();

        // A. Idempotency check for duplicate BOOKING_NEW webhook (Test H)
        if (eventType === "BOOKING_NEW" && existingBkg) {
          const dupLog = {
            id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: targetHotelId,
            timestamp: nowIso,
            channelId: channelObj?.id || "ota-mmt",
            channelName: resolvedChannelName,
            eventType: "WEBHOOK_BOOKING_NEW",
            direction: "INBOUND_WEBHOOK",
            endpoint: `/api/webhooks/ota/${channelParam.toLowerCase()}`,
            httpStatus: 200,
            status: "SUCCESS",
            latencyMs: 12,
            sanitizedPayload: redactOtaLogPayload({
              otaBookingId: cleanOtaBookingId,
              idempotentDuplicateIgnored: true,
              existingPmsBookingId: existingBkg.id,
            }),
            retryCount: 0,
          };
          prevData.otaSyncLogs = [
            dupLog,
            ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
          ].slice(0, 300);
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
            { upsert: true }
          );
          await syncAllDomainCollections(db, prevData, new Set(["otaSyncLogs"]));
          return {
            idempotentDuplicate: true,
            booking: existingBkg,
            message: `Duplicate webhook event for ${cleanOtaBookingId} ignored idempotently; existing PMS reservation #${existingBkg.id} preserved.`,
          };
        }

        // B. Handle Cancellation (Test F)
        if (eventType === "BOOKING_CANCELLED") {
          if (!existingBkg) {
            throw new Error(`OTA Booking ${cleanOtaBookingId} not found for cancellation.`);
          }
          const cancelReasonClean = String(
            cancellationReason || `Cancelled via ${resolvedChannelName} Webhook`
          ).trim();
          const authorizedRefundAmt = authorizeRefund ? Math.max(0, Number(refundAmount) || 0) : 0;

          const historyEntry = {
            id: `CHG-${Date.now()}`,
            timestamp: nowIso,
            eventType: "CANCELLED",
            actor: `${resolvedChannelName} Webhook`,
            summary: `${cancelReasonClean}${
              authorizedRefundAmt > 0
                ? ` (Authorized refund: ₹${authorizedRefundAmt})`
                : " (No automatic refund issued per policy)"
            }`,
          };

          const updatedBkg = {
            ...existingBkg,
            status: "Cancelled",
            cancellationReason: cancelReasonClean,
            refundAmount: authorizedRefundAmt,
            paymentStatus: authorizedRefundAmt > 0 ? "Refunded" : existingBkg.paymentStatus,
            changeHistory: [historyEntry, ...(existingBkg.changeHistory || [])],
          };

          prevData.bookings = allBookings.map((b) =>
            b && b.id === existingBkg.id ? updatedBkg : b
          );

          // Restore room inventory back to Available
          const releasedRoomNums = Array.isArray(existingBkg.roomNumbers)
            ? existingBkg.roomNumbers
            : [existingBkg.roomNumber].filter(Boolean);
          prevData.rooms = allRooms.map((r) =>
            r && r.hotelId === targetHotelId && releasedRoomNums.includes(r.number)
              ? { ...r, status: "Available" }
              : r
          );

          const cancelLog = {
            id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: targetHotelId,
            timestamp: nowIso,
            channelId: channelObj?.id || "ota-mmt",
            channelName: resolvedChannelName,
            eventType: "WEBHOOK_BOOKING_CANCEL",
            direction: "INBOUND_WEBHOOK",
            endpoint: `/api/webhooks/ota/${channelParam.toLowerCase()}`,
            httpStatus: 200,
            status: "SUCCESS",
            latencyMs: 24,
            sanitizedPayload: redactOtaLogPayload({
              otaBookingId: cleanOtaBookingId,
              pmsBookingId: existingBkg.id,
              releasedRooms: releasedRoomNums,
              inventoryRestored: true,
            }),
            retryCount: 0,
          };
          prevData.otaSyncLogs = [
            cancelLog,
            ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
          ].slice(0, 300);

          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
            { upsert: true }
          );
          await syncAllDomainCollections(
            db,
            prevData,
            new Set(["bookings", "rooms", "otaSyncLogs"])
          );

          return {
            idempotentDuplicate: false,
            booking: updatedBkg,
            inventoryRestoredForRooms: releasedRoomNums,
          };
        }

        // Resolve mapped PMS Category if otaRoomTypeCode was sent
        let targetCategory = String(roomCategory || "").trim();
        if (!targetCategory && otaRoomTypeCode) {
          const foundMap = hotelMappings.find(
            (m: any) =>
              String(m.otaRoomTypeCode).toLowerCase() === String(otaRoomTypeCode).toLowerCase()
          );
          if (foundMap) targetCategory = foundMap.pmsCategoryName;
        }
        if (!targetCategory) {
          targetCategory = hotelRooms[0]?.category || "Standard";
        }

        const cIn = String(
          checkInDate || existingBkg?.checkInDate || new Date().toISOString().slice(0, 10)
        ).trim();
        const cOut = String(
          checkOutDate ||
            existingBkg?.checkOutDate ||
            new Date(Date.now() + 86400000).toISOString().slice(0, 10)
        ).trim();

        // C. Find available non-overlapping room in targetCategory (Overbooking Prevention)
        const candidateRooms = hotelRooms.filter(
          (r) =>
            String(r.category || "").toLowerCase() === targetCategory.toLowerCase() &&
            r.status !== "Maintenance" &&
            r.status !== "Blocked"
        );
        const poolToSearch = candidateRooms.length > 0 ? candidateRooms : hotelRooms.filter((r) => r.status !== "Maintenance" && r.status !== "Blocked");

        const availableRoom = poolToSearch.find((rm) => {
          const blockedOnDates = hotelBlocks.some(
            (blk: any) =>
              blk &&
              blk.roomNumber === rm.number &&
              blk.startDate < cOut &&
              blk.endDate >= cIn
          );
          if (blockedOnDates) return false;

          const overlappingBooking = allBookings.some((b) => {
            if (
              !b ||
              b.hotelId !== targetHotelId ||
              b.status === "Cancelled" ||
              b.status === "No-Show" ||
              b.isCompleted ||
              (existingBkg && b.id === existingBkg.id)
            ) {
              return false;
            }
            const bRooms = Array.isArray(b.roomNumbers)
              ? b.roomNumbers
              : [b.roomNumber].filter(Boolean);
            if (!bRooms.includes(rm.number)) return false;
            return b.checkInDate < cOut && b.checkOutDate > cIn;
          });
          return !overlappingBooking;
        });

        if (!availableRoom) {
          throw new Error(
            `Overbooking prevented: No available rooms in category "${targetCategory}" for dates ${cIn} to ${cOut}.`
          );
        }

        const nightsCount = Math.max(
          1,
          Math.round(
            (new Date(`${cOut}T00:00:00`).getTime() - new Date(`${cIn}T00:00:00`).getTime()) /
              86400000
          )
        );
        const grossAmt = Math.max(
          0,
          Number(bookingAmount ?? existingBkg?.bookingAmount ?? availableRoom.rate * nightsCount)
        );
        const commAmt = Math.round(((grossAmt * commPercent) / 100) * 100) / 100;

        // D. Handle Modification (Test G)
        if (eventType === "BOOKING_MODIFIED" && existingBkg) {
          const prevRoomNum = existingBkg.roomNumber;
          const newRoomNum = availableRoom.number;
          const modEntry = {
            id: `CHG-${Date.now()}`,
            timestamp: nowIso,
            eventType: "MODIFIED",
            actor: `${resolvedChannelName} Webhook`,
            summary: `Modified stay (${existingBkg.checkInDate}→${existingBkg.checkOutDate}, Rm ${prevRoomNum}, ₹${existingBkg.bookingAmount}) to (${cIn}→${cOut}, Rm ${newRoomNum}, ₹${grossAmt}, Guests: ${numGuests}).`,
            previousDates: `${existingBkg.checkInDate} → ${existingBkg.checkOutDate}`,
            newDates: `${cIn} → ${cOut}`,
            previousRoom: prevRoomNum,
            newRoom: newRoomNum,
            previousAmount: Number(existingBkg.bookingAmount) || 0,
            newAmount: grossAmt,
          };

          const updatedBkg = {
            ...existingBkg,
            guestName: String(guestName || existingBkg.guestName).trim(),
            mobile: String(mobile || existingBkg.mobile).trim(),
            email: String(email ?? existingBkg.email ?? "").trim(),
            roomNumber: newRoomNum,
            roomNumbers: [newRoomNum],
            bookedRooms: [
              {
                roomNumber: newRoomNum,
                roomType: availableRoom.category || targetCategory,
                rate: availableRoom.rate || 2000,
              },
            ],
            roomType: availableRoom.category || targetCategory,
            checkInDate: cIn,
            checkOutDate: cOut,
            nights: nightsCount,
            adults: Number(numGuests) || existingBkg.adults || 2,
            bookingAmount: grossAmt,
            otaCommissionPercent: commPercent,
            otaCommissionAmount: commAmt,
            changeHistory: [modEntry, ...(existingBkg.changeHistory || [])],
          };

          prevData.bookings = allBookings.map((b) =>
            b && b.id === existingBkg.id ? updatedBkg : b
          );

          const modLog = {
            id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hotelId: targetHotelId,
            timestamp: nowIso,
            channelId: channelObj?.id || "ota-mmt",
            channelName: resolvedChannelName,
            eventType: "WEBHOOK_BOOKING_MODIFY",
            direction: "INBOUND_WEBHOOK",
            endpoint: `/api/webhooks/ota/${channelParam.toLowerCase()}`,
            httpStatus: 200,
            status: "SUCCESS",
            latencyMs: 29,
            sanitizedPayload: redactOtaLogPayload({
              otaBookingId: cleanOtaBookingId,
              pmsBookingId: existingBkg.id,
              newDates: `${cIn}->${cOut}`,
              newRoom: newRoomNum,
              newAmount: grossAmt,
            }),
            retryCount: 0,
          };
          prevData.otaSyncLogs = [
            modLog,
            ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
          ].slice(0, 300);

          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
            { upsert: true }
          );
          await syncAllDomainCollections(
            db,
            prevData,
            new Set(["bookings", "otaSyncLogs"])
          );

          return {
            idempotentDuplicate: false,
            booking: updatedBkg,
          };
        }

        // E. Handle New Booking Creation (Test E)
        const pmsBookingId = `BKG-OTA-${Date.now().toString().slice(-6)}`;
        const paidAmt =
          amountPaid !== undefined
            ? Number(amountPaid)
            : paymentStatus === "Fully Paid"
            ? grossAmt
            : Math.round(grossAmt * 0.5);

        const newPmsBooking = {
          id: pmsBookingId,
          hotelId: targetHotelId,
          guestName: String(guestName || "OTA Guest").trim(),
          mobile: String(mobile || "9876543210").trim(),
          email: String(email || "").trim(),
          roomNumber: availableRoom.number,
          roomNumbers: [availableRoom.number],
          bookedRooms: [
            {
              roomNumber: availableRoom.number,
              roomType: availableRoom.category || targetCategory,
              rate: availableRoom.rate || 2000,
            },
          ],
          roomType: availableRoom.category || targetCategory,
          checkInDate: cIn,
          checkOutDate: cOut,
          nights: nightsCount,
          adults: Number(numGuests) || 2,
          children: 0,
          bookingAmount: grossAmt,
          advanceAmount: paidAmt,
          advancePayment: paidAmt,
          paymentMethod: "UPI",
          paymentStatus: paidAmt >= grossAmt ? "Fully Paid" : paidAmt > 0 ? "Partially Paid" : "Pending",
          bookingSource: resolvedChannelName,
          sourceBookingId: cleanOtaBookingId,
          otaCommissionPercent: commPercent,
          otaCommissionAmount: commAmt,
          status: "Confirmed",
          isCheckedIn: false,
          isCompleted: false,
          bookingDate: nowIso.slice(0, 10),
          receivedAt: nowIso,
          gstRate: 5,
          gstAmount: Math.round((grossAmt - grossAmt / 1.05) * 100) / 100,
          changeHistory: [
            {
              id: `CHG-${Date.now()}`,
              timestamp: nowIso,
              eventType: "CREATED",
              actor: `${resolvedChannelName} Webhook`,
              summary: `Created PMS reservation #${pmsBookingId} from ${resolvedChannelName} Ref #${cleanOtaBookingId} (Room ${availableRoom.number}, ₹${grossAmt}, Comm: ₹${commAmt}).`,
            },
          ],
        };

        prevData.bookings = [newPmsBooking, ...allBookings];

        const newLog = {
          id: `OTALOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          timestamp: nowIso,
          channelId: channelObj?.id || "ota-mmt",
          channelName: resolvedChannelName,
          eventType: "WEBHOOK_BOOKING_NEW",
          direction: "INBOUND_WEBHOOK",
          endpoint: `/api/webhooks/ota/${channelParam.toLowerCase()}`,
          httpStatus: 200,
          status: "SUCCESS",
          latencyMs: 31,
          sanitizedPayload: redactOtaLogPayload({
            otaBookingId: cleanOtaBookingId,
            pmsBookingId,
            assignedRoom: availableRoom.number,
            category: availableRoom.category,
            checkInDate: cIn,
            checkOutDate: cOut,
            grossAmount: grossAmt,
            commissionAmount: commAmt,
          }),
          retryCount: 0,
        };
        prevData.otaSyncLogs = [
          newLog,
          ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
        ].slice(0, 300);

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(
          db,
          prevData,
          new Set(["bookings", "otaSyncLogs"])
        );

        return {
          idempotentDuplicate: false,
          booking: newPmsBooking,
        };
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to process OTA webhook",
      });
    }
  });
    // ---- moved from legacy/server.ts line 14652
  // 12. POST /api/ota/settlements — Record Actual OTA Payout Settlement (Test I)
  app.post("/api/ota/settlements", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const {
      hotelId: reqHotelId,
      channelId,
      channelName,
      settlementRef,
      payoutDate,
      grossBookingValue,
      commissionDeducted,
      tdsOrTaxDeducted,
      netSettledAmount,
      bookingIds,
      notes,
    } = req.body || {};

    if (!channelName || !settlementRef || !netSettledAmount) {
      return res.status(400).json({
        success: false,
        error: "Channel Name, Settlement UTR/Reference, and Net Settled Amount are required.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();

        const rawSettlements: any[] = Array.isArray(prevData.otaSettlements)
          ? prevData.otaSettlements
          : [];
        const newSettlement = {
          id: `OTASET-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hotelId: targetHotelId,
          channelId: channelId || "ota-mmt",
          channelName: String(channelName).trim(),
          settlementRef: String(settlementRef).trim(),
          payoutDate: String(payoutDate || new Date().toISOString().slice(0, 10)),
          grossBookingValue: Math.max(0, Number(grossBookingValue) || 0),
          commissionDeducted: Math.max(0, Number(commissionDeducted) || 0),
          tdsOrTaxDeducted: Math.max(0, Number(tdsOrTaxDeducted) || 0),
          netSettledAmount: Math.max(0, Number(netSettledAmount) || 0),
          bookingIds: Array.isArray(bookingIds) ? bookingIds : [],
          notes: String(notes || "OTA Bank Payout Settlement").trim(),
          recordedBy: caller.username || "Admin",
        };

        prevData.otaSettlements = [newSettlement, ...rawSettlements];
        const updatedAtIso = new Date().toISOString();
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: updatedAtIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["otaSettlements"]));

        return {
          settlement: newSettlement,
          settlements: prevData.otaSettlements.filter(
            (s: any) => s && s.hotelId === targetHotelId
          ),
        };
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to record OTA payout settlement",
      });
    }
  });
    // ---- moved from legacy/server.ts line 14763
  // GET & POST /api/ota/aiosell/config — Read or save per-hotel Aiosell Sandbox/Live configuration
  app.get("/api/ota/aiosell/config", async (req, res) => {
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
    return res.json({
      success: true,
      hotelId: targetHotelId,
      config: { ...cfg, passwordMasked: cfg.password ? "••••••••" : "" },
      webhookUrl: `${req.protocol}://${req.get("host")}/api/ota/aiosell/webhook`,
      productionWebhookUrl: "https://directstay.online/api/ota/aiosell/webhook",
    });
  });
    // ---- moved from legacy/server.ts line 14788
  app.post("/api/ota/aiosell/config", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    const { hotelId: reqHotelId, baseUrl, pmsSlug, hotelCode, username, password, roomMappings } = req.body || {};
    try {
      const savedCfg = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const targetHotelId = String(reqHotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
        const nextCfg = resolveHotelAiosellConfig(prevData, targetHotelId, {
          baseUrl,
          pmsSlug,
          hotelCode,
          username,
          ...(password && password !== "••••••••" ? { password } : {}),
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
        return nextCfg;
      });
      return res.json({ success: true, config: savedCfg });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to save Aiosell config" });
    }
  });
    // ---- moved from legacy/server.ts line 14827
  // POST /api/ota/aiosell/fetch — Fetch live inventory, rates, or reservations directly from Aiosell
  app.post("/api/ota/aiosell/fetch", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    try {
      const db = await getMongoDatabase();
      const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const prevData = prevDoc?.data || {};
      const targetHotelId = String(req.body?.hotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
      const cfg = resolveHotelAiosellConfig(prevData, targetHotelId, req.body?.config);
      const todayStr = new Date().toISOString().slice(0, 10);
      const nextWeek = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
      const startDate = String(req.body?.startDate || todayStr).slice(0, 10);
      const endDate = String(req.body?.endDate || nextWeek).slice(0, 10);
      const fetchType = String(req.body?.type || "all").toLowerCase();
      const authHeader = "Basic " + Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
      const url = `${cfg.baseUrl}/data/${encodeURIComponent(cfg.pmsSlug)}`;

      const typesToRun = fetchType === "all" ? ["inventory", "rates"] : [fetchType];
      const out: Record<string, any> = {};
      for (const t of typesToRun) {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify({ hotelCode: cfg.hotelCode, startDate, endDate, type: t }),
        });
        const txt = await r.text();
        try {
          out[t] = JSON.parse(txt);
        } catch {
          out[t] = txt;
        }
      }
      return res.json({ success: true, hotelCode: cfg.hotelCode, pmsSlug: cfg.pmsSlug, startDate, endDate, data: out });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch from Aiosell" });
    }
  });
    // ---- moved from legacy/server.ts line 14868
  // POST /api/ota/aiosell/push — Push Inventory, Rates, Inventory Restrictions & Rate Restrictions to Aiosell
  app.post("/api/ota/aiosell/push", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized session" });
    }
    try {
      const db = await getMongoDatabase();
      const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const prevData = prevDoc?.data || {};
      const targetHotelId = String(req.body?.hotelId || caller.hotelId || prevData.hotels?.[0]?.id || "hotel-1").trim();
      const cfg = resolveHotelAiosellConfig(prevData, targetHotelId, req.body?.config);

      const pushMode = String(req.body?.mode || "FULL_ARI").toUpperCase(); // INVENTORY | RATES | RESTRICTIONS | FULL_ARI
      const todayStr = new Date().toISOString().slice(0, 10);
      const startDate = String(req.body?.startDate || todayStr).slice(0, 10);
      const endDate = String(req.body?.endDate || startDate).slice(0, 10);
      const toChannels = Array.isArray(req.body?.toChannels) && req.body.toChannels.length > 0 ? req.body.toChannels : undefined;
      const authHeader = "Basic " + Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");

      const steps: Array<{ step: string; url: string; status: number; ok: boolean; payload: any; response: any }> = [];

      // 1. Inventory Push
      if (pushMode === "INVENTORY" || pushMode === "FULL_ARI") {
        const roomsPayload = Array.isArray(req.body?.rooms) && req.body.rooms.length > 0
          ? req.body.rooms.map((rm: any) => ({
              roomCode: String(rm.roomCode).trim(),
              available: Math.max(0, Number(rm.available ?? 0)),
            }))
          : [
              { roomCode: "executive", available: 4 },
              { roomCode: "suite", available: 1 },
            ];
        const invBody: any = {
          hotelCode: cfg.hotelCode,
          ...(toChannels ? { toChannels } : {}),
          updates: [{ startDate, endDate, rooms: roomsPayload }],
        };
        const invUrl = `${cfg.baseUrl}/update/${encodeURIComponent(cfg.pmsSlug)}`;
        const r = await fetch(invUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify(invBody),
        });
        const txt = await r.text();
        let parsed: any = txt;
        try { parsed = JSON.parse(txt); } catch {}
        steps.push({ step: "INVENTORY_PUSH", url: invUrl, status: r.status, ok: r.ok && parsed?.success !== false, payload: invBody, response: parsed });
      }

      // 2. Rates Push
      if (pushMode === "RATES" || pushMode === "FULL_ARI") {
        const ratesPayload = Array.isArray(req.body?.rates) && req.body.rates.length > 0
          ? req.body.rates.map((rt: any) => ({
              roomCode: String(rt.roomCode).trim(),
              rateplanCode: String(rt.rateplanCode).trim(),
              rate: Math.max(0, Number(rt.rate ?? 0)),
            }))
          : [
              { roomCode: "executive", rateplanCode: "executive-s-ep", rate: 1300 },
              { roomCode: "executive", rateplanCode: "executive-d-ep", rate: 1300 },
              { roomCode: "suite", rateplanCode: "suite-s-cp", rate: 2499.9 },
              { roomCode: "suite", rateplanCode: "suite-d-cp", rate: 2499.9 },
            ];
        const rateBody: any = {
          hotelCode: cfg.hotelCode,
          ...(toChannels ? { toChannels } : {}),
          updates: [{ startDate, endDate, rates: ratesPayload }],
        };
        const rateUrl = `${cfg.baseUrl}/update-rates/${encodeURIComponent(cfg.pmsSlug)}`;
        const r = await fetch(rateUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify(rateBody),
        });
        const txt = await r.text();
        let parsed: any = txt;
        try { parsed = JSON.parse(txt); } catch {}
        steps.push({ step: "RATES_PUSH", url: rateUrl, status: r.status, ok: r.ok && parsed?.success !== false, payload: rateBody, response: parsed });
      }

      // 3. Restrictions Push (Room-level Inventory Restrictions)
      if (pushMode === "RESTRICTIONS" || (pushMode === "FULL_ARI" && req.body?.restrictions)) {
        const restr = req.body?.restrictions || {
          stopSell: false,
          minimumStay: 1,
          maximumStay: 14,
          closeOnArrival: false,
          closeOnDeparture: false,
        };
        const targetRoomCodes: string[] = Array.isArray(req.body?.restrictionRooms) && req.body.restrictionRooms.length > 0
          ? req.body.restrictionRooms
          : ["executive", "suite"];
        const restrBody: any = {
          hotelCode: cfg.hotelCode,
          ...(toChannels ? { toChannels } : {}),
          updates: [
            {
              startDate,
              endDate,
              rooms: targetRoomCodes.map((rc) => ({
                roomCode: rc,
                restrictions: {
                  stopSell: Boolean(restr.stopSell),
                  minimumStay: Number(restr.minimumStay || 1),
                  maximumStay: restr.maximumStay !== undefined && restr.maximumStay !== null ? Number(restr.maximumStay) : null,
                  closeOnArrival: Boolean(restr.closeOnArrival),
                  closeOnDeparture: Boolean(restr.closeOnDeparture),
                  minimumStayArrival: null,
                  maximumStayArrival: null,
                  exactStayArrival: null,
                  minimumAdvanceReservation: null,
                  maximumAdvanceReservation: null,
                },
              })),
            },
          ],
        };
        const restrUrl = `${cfg.baseUrl}/update/${encodeURIComponent(cfg.pmsSlug)}`;
        const r = await fetch(restrUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: authHeader },
          body: JSON.stringify(restrBody),
        });
        const txt = await r.text();
        let parsed: any = txt;
        try { parsed = JSON.parse(txt); } catch {}
        steps.push({ step: "RESTRICTIONS_PUSH", url: restrUrl, status: r.status, ok: r.ok && parsed?.success !== false, payload: restrBody, response: parsed });
      }

      const allOk = steps.every((s) => s.ok);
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
          status: allOk ? "SUCCESS" : "FAILED",
          httpStatus: steps[0]?.status || 200,
          message: `Aiosell ${pushMode} (${startDate} -> ${endDate}) on hotelCode="${cfg.hotelCode}": ${steps.map((s) => `${s.step}=${s.status}`).join(", ")}`,
          payloadPreview: JSON.stringify(steps.map((s) => ({ step: s.step, response: s.response }))).slice(0, 500),
          timestamp: nowIso,
          createdAt: nowIso,
        };
        freshData.otaSyncLogs = [logEntry, ...(Array.isArray(freshData.otaSyncLogs) ? freshData.otaSyncLogs : [])].slice(0, 300);
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: freshData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, freshData, new Set(["otaSyncLogs"]));
      });

      return res.json({ success: allOk, hotelCode: cfg.hotelCode, pmsSlug: cfg.pmsSlug, steps });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Aiosell push failed" });
    }
  });
    // ---- moved from legacy/server.ts line 15033
  // GET & POST /api/ota/aiosell/webhook (and /api/webhooks/aiosell) — Inbound Reservation Webhook for Aiosell
  app.get(["/api/ota/aiosell/webhook", "/api/webhooks/aiosell"], (_req, res) => {
    return res.json({
      success: true,
      service: "DirectStay PMS - Aiosell Reservation Webhook",
      status: "ready",
      supportedActions: ["book", "modify", "cancel"],
    });
  });
    // ---- moved from legacy/server.ts line 15042
  app.post(["/api/ota/aiosell/webhook", "/api/webhooks/aiosell"], async (req, res) => {
    // Validate Basic Auth if provided in Authorization header
    const authHdr = String(req.headers.authorization || "");
    if (authHdr.toLowerCase().startsWith("basic ")) {
      const decoded = Buffer.from(authHdr.slice(6).trim(), "base64").toString("utf8");
      const [u, p] = decoded.split(":");
      const expectedPass = process.env.AIOSELL_PASSWORD || "AIOsell@123";
      if (u && p && !(u === "aiosell" && p === expectedPass) && !(u === "sandboxpms" && p === "sandboxpms")) {
        return res.status(401).json({ success: false, message: "Invalid Basic Authentication credentials" });
      }
    }

    const rawBody = req.body;
    const payloads: any[] = Array.isArray(rawBody) ? rawBody : rawBody ? [rawBody] : [];
    if (payloads.length === 0) {
      return res.status(400).json({ success: false, message: "Empty reservation payload" });
    }

    try {
      const processed = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const prevDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const prevData = prevDoc?.data || {};
        const hotelsList: any[] = Array.isArray(prevData.hotels) ? prevData.hotels : [];
        const bookingsList: any[] = Array.isArray(prevData.bookings) ? prevData.bookings : [];
        const roomsList: any[] = Array.isArray(prevData.rooms) ? prevData.rooms : [];
        const nowIso = new Date().toISOString();
        const todayStr = nowIso.slice(0, 10);
        const results: any[] = [];

        for (const item of payloads) {
          const resBlock = item.reservation && typeof item.reservation === "object" ? item.reservation : item;
          const action = String(item.action || resBlock.action || "book").toLowerCase().trim();
          const hotelCode = String(item.hotelCode || resBlock.hotelCode || "sandbox-pms").trim();
          const otaBookingId = String(item.bookingId || resBlock.bookingId || item.cmBookingId || `AIO-${Date.now()}`).trim();
          const cmBookingId = item.cmBookingId || resBlock.cmBookingId || undefined;

          // Match DirectStay hotel by aiosellHotelCode / hotelCode / query param / fallback first hotel
          const reqHotelId = String(req.query.hotelId || item.hotelId || "").trim();
          const matchedHotel =
            (reqHotelId && hotelsList.find((h) => h && h.id === reqHotelId)) ||
            hotelsList.find(
              (h) =>
                h &&
                (String(h.aiosellHotelCode || "").toLowerCase() === hotelCode.toLowerCase() ||
                  String(h.aiosellConfig?.hotelCode || "").toLowerCase() === hotelCode.toLowerCase() ||
                  String(h.id || "").toLowerCase() === hotelCode.toLowerCase())
            ) ||
            hotelsList.find((h) => h && h.id === "hotel-1793642343134") ||
            hotelsList[0];
          const targetHotelId = matchedHotel?.id || "hotel-1";
          const hotelRooms = roomsList.filter((r) => r && r.hotelId === targetHotelId);

          const existingIdx = bookingsList.findIndex(
            (b) =>
              b &&
              b.hotelId === targetHotelId &&
              (String(b.otaBookingId || "") === otaBookingId || String(b.id || "") === otaBookingId)
          );

          if (action === "cancel" || action === "cancelled") {
            if (existingIdx !== -1) {
              const prevBkg = bookingsList[existingIdx];
              bookingsList[existingIdx] = {
                ...prevBkg,
                status: "Cancelled",
                cancellationReason: resBlock.cancellationReason || item.cancellationReason || "Cancelled via Aiosell OTA Webhook",
                updatedAt: nowIso,
              };
              const relRooms = String(prevBkg.roomNumber || "")
                .split(",")
                .map((s: string) => s.trim())
                .filter(Boolean);
              for (let ri = 0; ri < roomsList.length; ri++) {
                if (roomsList[ri]?.hotelId === targetHotelId && relRooms.includes(String(roomsList[ri].number)) && roomsList[ri].status === "Reserved") {
                  roomsList[ri] = { ...roomsList[ri], status: "Available" };
                }
              }
              results.push({ bookingId: otaBookingId, pmsReservationId: prevBkg.id, action: "cancel", status: "Cancelled" });
            } else {
              results.push({ bookingId: otaBookingId, action: "cancel", status: "NotFoundIgnored" });
            }
          } else {
            // "book" or "modify"
            const checkInDate = String(resBlock.checkin || resBlock.checkInDate || todayStr).slice(0, 10);
            const checkOutDate = String(resBlock.checkout || resBlock.checkOutDate || todayStr).slice(0, 10);
            const nights = Math.max(
              1,
              Math.round((new Date(checkOutDate + "T00:00:00").getTime() - new Date(checkInDate + "T00:00:00").getTime()) / 86400000) || 1
            );
            const guestObj = resBlock.guest || {};
            const reqRooms: any[] = Array.isArray(resBlock.rooms) ? resBlock.rooms : [];
            const fullGuestName =
              [guestObj.firstName, guestObj.lastName].filter(Boolean).join(" ").trim() ||
              reqRooms[0]?.guestName ||
              resBlock.guestName ||
              "OTA Guest";
            const mobile = String(guestObj.phone || guestObj.mobile || resBlock.phone || "9999999999").trim();
            const email = String(guestObj.email || resBlock.email || "").trim();
            const addrObj = guestObj.address && typeof guestObj.address === "object" ? guestObj.address : {};
            const address = [addrObj.line1, addrObj.city, addrObj.state, addrObj.country].filter(Boolean).join(", ");

            const rawChannel = String(resBlock.channel || item.channel || "OTA").trim();
            const normSource = (() => {
              const cl = rawChannel.toLowerCase();
              if (cl.includes("makemytrip") || cl === "mmt") return "MakeMyTrip";
              if (cl.includes("goibibo")) return "Goibibo";
              if (cl.includes("booking")) return "Booking.com";
              if (cl.includes("agoda")) return "Agoda";
              if (cl.includes("expedia")) return "Expedia";
              if (cl.includes("airbnb")) return "Airbnb";
              if (cl.includes("direct")) return "Direct";
              return "OTA";
            })();

            const amtObj = resBlock.amount || reqRooms[0]?.amount || {};
            const amountAfterTax = Number(amtObj.amountAfterTax ?? amtObj.total ?? resBlock.totalAmount ?? 0);
            const taxVal = Number(amtObj.tax ?? 0);
            const amountBeforeTax =
              amtObj.amountBeforeTax !== null && amtObj.amountBeforeTax !== undefined
                ? Number(amtObj.amountBeforeTax)
                : Math.max(0, amountAfterTax - taxVal);
            const isPayAtHotel = Boolean(resBlock.pah ?? item.pah ?? false);
            const advancePaid = isPayAtHotel ? 0 : amountAfterTax;

            const requestedRoomCode = String(reqRooms[0]?.roomCode || reqRooms[0]?.roomTypeCode || "").toLowerCase();
            const matchedRoom =
              hotelRooms.find(
                (r) =>
                  r.status === "Available" &&
                  String(r.category || "").toLowerCase().includes(requestedRoomCode || "___")
              ) ||
              hotelRooms.find((r) => r.status === "Available") ||
              hotelRooms[0];

            const allocatedRoomNumber =
              (existingIdx !== -1 ? bookingsList[existingIdx].roomNumber : undefined) ||
              matchedRoom?.number ||
              "101";
            const allocatedCategory = matchedRoom?.category || (requestedRoomCode ? requestedRoomCode.toUpperCase() : "Standard");
            const totalAdults = reqRooms.reduce((s, rm) => s + Number(rm.occupancy?.adults ?? rm.adults ?? 2), 0) || 2;
            const totalChildren = reqRooms.reduce((s, rm) => s + Number(rm.occupancy?.children ?? rm.children ?? 0), 0) || 0;
            const pmsId = existingIdx !== -1 ? bookingsList[existingIdx].id : `AIO-${otaBookingId}`;

            const bkgRecord = {
              ...(existingIdx !== -1 ? bookingsList[existingIdx] : {}),
              id: pmsId,
              hotelId: targetHotelId,
              otaBookingId,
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
              roomType: allocatedCategory,
              roomNumber: allocatedRoomNumber,
              bookingSource: normSource,
              otaChannelName: rawChannel,
              status: "Confirmed",
              isCheckedIn: existingIdx !== -1 ? Boolean(bookingsList[existingIdx].isCheckedIn) : false,
              isCompleted: false,
              bookingAmount: amountBeforeTax > 0 ? amountBeforeTax : amountAfterTax,
              gstAmount: taxVal,
              gstRate: taxVal > 0 && amountBeforeTax > 0 ? Math.round((taxVal / amountBeforeTax) * 100) : 0,
              isWithoutGst: taxVal <= 0,
              advanceAmount: advancePaid,
              paymentMethod: isPayAtHotel ? "Cash" : "Online",
              paymentStatus: advancePaid >= amountAfterTax && amountAfterTax > 0 ? "Fully Paid" : advancePaid > 0 ? "Partially Paid" : "Unpaid",
              notes: [
                `Aiosell ${rawChannel} Booking #${otaBookingId}`,
                reqRooms[0]?.rateplanCode ? `RatePlan: ${reqRooms[0].rateplanCode}` : "",
                resBlock.specialRequests || "",
              ]
                .filter(Boolean)
                .join(" • "),
              bookingDate: String(resBlock.bookedOn || todayStr).slice(0, 10),
              updatedAt: nowIso,
            };

            if (existingIdx !== -1) {
              bookingsList[existingIdx] = bkgRecord;
            } else {
              bookingsList.unshift(bkgRecord);
            }

            if (checkInDate === todayStr && matchedRoom) {
              const rIdx = roomsList.findIndex((r) => r && r.hotelId === targetHotelId && r.number === allocatedRoomNumber);
              if (rIdx !== -1 && roomsList[rIdx].status === "Available") {
                roomsList[rIdx] = { ...roomsList[rIdx], status: "Reserved" };
              }
            }

            prevData.notifications = [
              {
                id: `NOTIF-AIO-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                hotelId: targetHotelId,
                type: "booking",
                title: `Aiosell ${action === "modify" ? "Modified" : "New"} Booking (${rawChannel})`,
                message: `${fullGuestName} • Room ${allocatedRoomNumber} (${checkInDate} → ${checkOutDate}) • ₹${amountAfterTax}`,
                read: false,
                createdAt: nowIso,
              },
              ...(Array.isArray(prevData.notifications) ? prevData.notifications : []),
            ].slice(0, 200);

            results.push({ bookingId: otaBookingId, pmsReservationId: pmsId, action, roomNumber: allocatedRoomNumber, status: "Confirmed" });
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
              status: "SUCCESS",
              httpStatus: 200,
              message: `Aiosell Webhook [${action.toUpperCase()}] Booking #${otaBookingId} (hotelCode=${hotelCode})`,
              payloadPreview: JSON.stringify(item).slice(0, 500),
              timestamp: nowIso,
              createdAt: nowIso,
            },
            ...(Array.isArray(prevData.otaSyncLogs) ? prevData.otaSyncLogs : []),
          ].slice(0, 300);
        }

        prevData.bookings = bookingsList;
        prevData.rooms = roomsList;
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: prevData, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, prevData, new Set(["bookings", "rooms", "otaSyncLogs", "notifications"]));
        return results;
      });

      return res.json({
        success: true,
        message: "Reservation Updated Successfully",
        results: processed,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || "Failed to process Aiosell reservation webhook",
      });
    }
  });
  }
}
