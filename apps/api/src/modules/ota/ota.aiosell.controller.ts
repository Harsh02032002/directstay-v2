import type { Request, Response } from "express";
import { getMongoDatabase, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createOtaAiosellController(legacyCtx: LegacyRouteContext) {
  const { isCallerAuthorizedForHotel, resolveCallerIdentity, resolveHotelAiosellConfig } = legacyCtx;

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
    return res.json({
      success: true,
      hotelId: targetHotelId,
      config: { ...cfg, passwordMasked: cfg.password ? "••••••••" : "" },
      webhookUrl: `${req.protocol}://${req.get("host")}/api/ota/aiosell/webhook`,
      productionWebhookUrl: "https://directstay.online/api/ota/aiosell/webhook",
    });
  };

  const saveAiosellConfig = async (req: Request, res: Response) => {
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
  };

  return { getAiosellConfig, saveAiosellConfig, fetchAiosell, pushAiosell, getAiosellWebhookInfo, handleAiosellWebhook };
}
