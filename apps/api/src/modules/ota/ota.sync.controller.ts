import type { Request, Response } from "express";
import crypto from "crypto";
import { decryptOtaCredential, getMongoDatabase, sanitizeOtaChannelForResponse, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createOtaSyncController(legacyCtx: LegacyRouteContext) {
  const { PORT, computeHotelInventoryMatrix, ensureHotelOtaChannels, redactOtaLogPayload, resolveCallerIdentity } = legacyCtx;

  const pushOtaInventory = async (req: Request, res: Response) => {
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
  };

  const retryOtaLog = async (req: Request, res: Response) => {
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
  };

  const saveSettlement = async (req: Request, res: Response) => {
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
  };

  return { pushOtaInventory, retryOtaLog, saveSettlement };
}
