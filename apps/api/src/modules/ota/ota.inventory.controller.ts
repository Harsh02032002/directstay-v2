import type { Request, Response } from "express";
import { decryptOtaCredential, getMongoDatabase, sanitizeOtaChannelForResponse, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createOtaInventoryController(legacyCtx: LegacyRouteContext) {
  const { computeHotelInventoryMatrix, ensureHotelOtaChannels, resolveCallerIdentity } = legacyCtx;

  const toggleConnection = async (req: Request, res: Response) => {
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
  };

  const saveMapping = async (req: Request, res: Response) => {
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
  };

  const deleteMapping = async (req: Request, res: Response) => {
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
  };

  const saveRates = async (req: Request, res: Response) => {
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
  };

  const saveBulkRates = async (req: Request, res: Response) => {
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
  };

  const saveInventoryAllocation = async (req: Request, res: Response) => {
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
          // Rates set on the rate calendar live on the same row; a Stop Sell change keeps them.
          ...(existingIdx >= 0 && rawAllocs[existingIdx]?.rates ? { rates: rawAllocs[existingIdx].rates } : {}),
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
  };

  return { toggleConnection, saveMapping, deleteMapping, saveRates, saveBulkRates, saveInventoryAllocation };
}
