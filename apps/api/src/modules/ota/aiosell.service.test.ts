import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateRoomsForAiosellBooking,
  buildAiosellAriPayloads,
  constantTimeEqual,
  parseAiosellPropertyDetails,
  resolveAiosellWebhookHotel,
  resolveEffectiveAiosellMappings,
  sanitizeAiosellConfigForClient,
  sanitizeAiosellWebhookForLog,
  verifyAiosellWebhookAuth,
  type AiosellHotelConfig,
} from "./aiosell.service";
import { executeAiosellAriPush, startAiosellAutoSyncWatcher } from "./aiosellAutoSync";
import { createServerDomainHelpers } from "../../legacy/serverDomainHelpers";

const { computeHotelInventoryMatrix } = createServerDomainHelpers({
  resolveCallerIdentity: () => ({ authenticated: false }),
  buildStayOpsDeps: () => ({}),
  handleStayOpsHttpError: () => {},
});

test("resolveEffectiveAiosellMappings derives real PMS categories instead of untouched sandbox executive/suite defaults", () => {
  const untouchedSandbox = [
    { pmsCategory: "Executive", roomCode: "executive", ratePlans: ["executive-s-ep"] },
    { pmsCategory: "Suite", roomCode: "suite", ratePlans: ["suite-s-cp"] },
  ];
  const hotelRooms = [
    { id: "r1", hotelId: "h1", number: "101", category: "Deluxe AC", rate: 3200, status: "Available" },
    { id: "r2", hotelId: "h1", number: "201", category: "Family Suite", rate: 5500, status: "Available" },
  ];
  const tab2Mappings = [
    {
      hotelId: "h1",
      pmsCategoryName: "Deluxe AC",
      otaRoomTypeCode: "dlx-ac",
      ratePlanCode: "dlx-ac-cp",
      mealPlan: "CP",
      status: "Active",
    },
  ];

  const mapped = resolveEffectiveAiosellMappings({
    savedMappings: untouchedSandbox,
    tab2Mappings,
    hotelRooms,
  });

  assert.equal(mapped.length, 1); // Tab 2 explicit mapping took precedence cleanly
  assert.equal(mapped[0].pmsCategory, "Deluxe AC");
  assert.equal(mapped[0].roomCode, "dlx-ac");
  assert.equal(mapped[0].ratePlans[0].rateplanCode, "dlx-ac-cp");

  // With no Tab 2 mappings, auto-derives all real PMS categories
  const derived = resolveEffectiveAiosellMappings({
    savedMappings: untouchedSandbox,
    tab2Mappings: [],
    hotelRooms,
  });
  assert.deepEqual(
    derived.map((m) => ({ cat: m.pmsCategory, code: m.roomCode })),
    [
      { cat: "Deluxe AC", code: "deluxe-ac" },
      { cat: "Family Suite", code: "family-suite" },
    ]
  );
});

test("resolveEffectiveAiosellMappings keeps real categories deliberately mapped to sandbox rooms (demo)", () => {
  const demo = [
    { pmsCategory: "Deluxe", roomCode: "executive", ratePlans: [{ rateplanCode: "executive-s-ep", mealPlan: "EP", baseRate: 2000 }] },
    { pmsCategory: "Family Room", roomCode: "suite", ratePlans: [{ rateplanCode: "suite-s-cp", mealPlan: "CP", baseRate: 5000 }] },
  ];
  const hotelRooms = [
    { id: "r1", hotelId: "h1", number: "101", category: "Deluxe", rate: 2000 },
    { id: "r2", hotelId: "h1", number: "102", category: "Family Room", rate: 5000 },
  ];
  const mapped = resolveEffectiveAiosellMappings({ savedMappings: demo, tab2Mappings: [], hotelRooms });
  assert.deepEqual(
    mapped.map((m) => `${m.pmsCategory}->${m.roomCode}/${m.ratePlans[0].rateplanCode}`),
    ["Deluxe->executive/executive-s-ep", "Family Room->suite/suite-s-cp"]
  );
});

test("sanitizeAiosellConfigForClient never leaks plaintext password or webhookPassword", () => {
  const cfg: AiosellHotelConfig = {
    enabled: true,
    autoSyncInventory: true,
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "directstay-prod",
    hotelCode: "jaipur-palace-01",
    username: "ds_prod",
    password: "SUPER_SECRET_PASSWORD",
    webhookUsername: "wh_user",
    webhookPassword: "SUPER_SECRET_WEBHOOK_PASSWORD",
    roomMappings: [],
  };

  const sanitized = sanitizeAiosellConfigForClient(cfg);
  const json = JSON.stringify(sanitized);
  assert.equal(json.includes("SUPER_SECRET_PASSWORD"), false);
  assert.equal(json.includes("SUPER_SECRET_WEBHOOK_PASSWORD"), false);
  assert.equal(sanitized.hasPassword, true);
  assert.equal(sanitized.hasWebhookPassword, true);
  assert.equal(sanitized.isSandbox, false);
});

test("buildAiosellAriPayloads reflects real bookings, stop-sell, weekday/weekend rates, and merges contiguous dates", () => {
  const cfg: AiosellHotelConfig = {
    enabled: true,
    autoSyncInventory: true,
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "directstay-prod",
    hotelCode: "jaipur-palace-01",
    username: "ds_prod",
    password: "secret",
    roomMappings: [
      {
        pmsCategory: "Deluxe",
        roomCode: "deluxe",
        ratePlans: [{ rateplanCode: "deluxe-ep", baseRate: 3000 }],
      },
    ],
  };

  // 2026-12-10 is Thu (weekday), 2026-12-11 is Fri (weekend), 2026-12-12 is Sat (weekend)
  const prevData = {
    rooms: [
      { id: "r1", hotelId: "h1", number: "101", category: "Deluxe", rate: 3000, status: "Available" },
      { id: "r2", hotelId: "h1", number: "102", category: "Deluxe", rate: 3000, status: "Available" },
    ],
    bookings: [
      {
        id: "bk1",
        hotelId: "h1",
        roomNumber: "101",
        checkInDate: "2026-12-10",
        checkOutDate: "2026-12-11",
        status: "Confirmed",
      },
    ],
    roomBlocks: [],
    otaInventoryAllocations: [
      { hotelId: "h1", pmsCategoryName: "Deluxe", date: "2026-12-12", stopSell: true, allocatedRooms: 0 },
    ],
    otaRoomMappings: [],
    otaRateRules: [
      {
        hotelId: "h1",
        pmsCategoryName: "Deluxe",
        otaBasePrice: 3100,
        weekdayRate: 3100,
        weekendRate: 3800,
        minStayNights: 2,
        maxStayNights: 10,
      },
    ],
  };

  const built = buildAiosellAriPayloads({
    hotelId: "h1",
    prevData,
    cfg,
    computeHotelInventoryMatrix,
    startDate: "2026-12-10",
    endDate: "2026-12-12",
  });

  // Day 1 (10th): 1 booked -> 1 available; Day 2 (11th): 0 booked -> 2 available; Day 3 (12th): stopSell -> 0 available
  assert.deepEqual(built.inventoryUpdates, [
    { startDate: "2026-12-10", endDate: "2026-12-10", rooms: [{ roomCode: "deluxe", available: 1 }] },
    { startDate: "2026-12-11", endDate: "2026-12-11", rooms: [{ roomCode: "deluxe", available: 2 }] },
    { startDate: "2026-12-12", endDate: "2026-12-12", rooms: [{ roomCode: "deluxe", available: 0 }] },
  ]);

  // Thu = 3100; Fri+Sat merged into one contiguous weekend range = 3800
  assert.deepEqual(built.rateUpdates, [
    {
      startDate: "2026-12-10",
      endDate: "2026-12-10",
      rates: [{ roomCode: "deluxe", rateplanCode: "deluxe-ep", rate: 3100 }],
    },
    {
      startDate: "2026-12-11",
      endDate: "2026-12-12",
      rates: [{ roomCode: "deluxe", rateplanCode: "deluxe-ep", rate: 3800 }],
    },
  ]);

  // Restrictions use mapped "deluxe" roomCode (not hardcoded executive/suite) + stopSell on 12th + minStay=2
  assert.equal(built.restrictionUpdates.length, 2);
  assert.equal(built.restrictionUpdates[0].startDate, "2026-12-10");
  assert.equal(built.restrictionUpdates[0].endDate, "2026-12-11");
  assert.equal(built.restrictionUpdates[0].rooms[0].roomCode, "deluxe");
  assert.equal(built.restrictionUpdates[0].rooms[0].restrictions.stopSell, false);
  assert.equal(built.restrictionUpdates[0].rooms[0].restrictions.minimumStay, 2);
  assert.equal(built.restrictionUpdates[1].startDate, "2026-12-12");
  assert.equal(built.restrictionUpdates[1].rooms[0].restrictions.stopSell, true);
});

test("buildAiosellAriPayloads sends the rate calendar rate of the matching meal plan first", () => {
  const cfg: AiosellHotelConfig = {
    enabled: true,
    autoSyncInventory: true,
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "directstay-prod",
    hotelCode: "jaipur-palace-01",
    username: "ds_prod",
    password: "secret",
    roomMappings: [
      {
        pmsCategory: "Deluxe",
        roomCode: "deluxe",
        ratePlans: [
          { rateplanCode: "deluxe-s-ep", baseRate: 3000 },
          { rateplanCode: "deluxe-s-cp", baseRate: 3000 },
        ],
      },
    ],
  };
  const prevData = {
    rooms: [{ id: "r1", hotelId: "h1", number: "101", category: "Deluxe", rate: 3000, status: "Available" }],
    bookings: [],
    roomBlocks: [],
    otaInventoryAllocations: [
      // Thu 10th: EP set on the calendar, CP not set (falls back to the weekday rule rate)
      { hotelId: "h1", pmsCategoryName: "Deluxe", channelId: "ALL", date: "2026-12-10", stopSell: false, allocatedRooms: 0, rates: { EP: { base: 4200 } } },
      // another hotel's calendar row must not leak in
      { hotelId: "h2", pmsCategoryName: "Deluxe", channelId: "ALL", date: "2026-12-10", stopSell: false, allocatedRooms: 0, rates: { CP: { base: 9999 } } },
    ],
    otaRoomMappings: [],
    otaRateRules: [{ hotelId: "h1", pmsCategoryName: "Deluxe", otaBasePrice: 3100, weekdayRate: 3100, weekendRate: 3800 }],
  };
  const built = buildAiosellAriPayloads({
    hotelId: "h1",
    prevData,
    cfg,
    computeHotelInventoryMatrix,
    startDate: "2026-12-10",
    endDate: "2026-12-10",
  });
  assert.deepEqual(built.rateUpdates, [
    {
      startDate: "2026-12-10",
      endDate: "2026-12-10",
      rates: [
        { roomCode: "deluxe", rateplanCode: "deluxe-s-ep", rate: 4200 },
        { roomCode: "deluxe", rateplanCode: "deluxe-s-cp", rate: 3100 },
      ],
    },
  ]);
});

test("verifyAiosellWebhookAuth rejects missing auth header and rejects sandbox defaults in production", () => {
  const hotel = {
    id: "h1",
    aiosellConfig: { username: "prod_user", password: "prod_password" },
  };

  // Missing Authorization header must NEVER pass silently
  assert.equal(
    verifyAiosellWebhookAuth({ authHeader: "", targetHotel: hotel, isProductionMode: false }).ok,
    false
  );
  assert.equal(
    verifyAiosellWebhookAuth({ authHeader: "", targetHotel: hotel, isProductionMode: true }).ok,
    false
  );

  // Sandbox credentials rejected in production mode
  const sandboxHdr = "Basic " + Buffer.from("sandboxpms:sandboxpms").toString("base64");
  assert.equal(
    verifyAiosellWebhookAuth({ authHeader: sandboxHdr, targetHotel: hotel, isProductionMode: true }).ok,
    false
  );
  assert.equal(
    verifyAiosellWebhookAuth({ authHeader: sandboxHdr, targetHotel: hotel, isProductionMode: false }).ok,
    true
  );

  // Per-hotel credentials accepted in production mode
  const prodHdr = "Basic " + Buffer.from("prod_user:prod_password").toString("base64");
  assert.equal(
    verifyAiosellWebhookAuth({ authHeader: prodHdr, targetHotel: hotel, isProductionMode: true }).ok,
    true
  );
});

test("resolveAiosellWebhookHotel never leaks unknown hotelCode into another tenant hotel", () => {
  const hotelsList = [
    { id: "hotel-A", aiosellConfig: { hotelCode: "JAIPUR-01" } },
    { id: "hotel-B", aiosellConfig: { hotelCode: "GOA-02" } },
  ];

  const matched = resolveAiosellWebhookHotel({ hotelsList, hotelCode: "goa-02" });
  assert.equal(matched?.id, "hotel-B");

  const unknown = resolveAiosellWebhookHotel({ hotelsList, hotelCode: "UNKNOWN-HOTEL-99" });
  assert.equal(unknown, null);

  // Unauthenticated query hotelId must NOT override hotelCode matching
  const unauthOverride = resolveAiosellWebhookHotel({
    hotelsList,
    hotelCode: "UNKNOWN-HOTEL-99",
    reqHotelId: "hotel-A",
    caller: { authenticated: false },
    isCallerAuthorizedForHotel: () => false,
  });
  assert.equal(unauthOverride, null);
});

test("allocateRoomsForAiosellBooking respects room mappings, date overlaps, blocks, multi-room, and overbooking alerts", () => {
  const hotelRooms = [
    { id: "r1", number: "101", category: "Deluxe", status: "Available" },
    { id: "r2", number: "102", category: "Deluxe", status: "Available" },
    { id: "r3", number: "201", category: "Suite", status: "Available" },
  ];
  const existingBookings = [
    { id: "bk1", roomNumber: "101", checkInDate: "2026-12-10", checkOutDate: "2026-12-13", status: "Confirmed" },
  ];
  const aiosellMappings = [
    { pmsCategory: "Deluxe", roomCode: "dlx", ratePlans: [{ rateplanCode: "dlx-ep" }] },
    { pmsCategory: "Suite", roomCode: "ste", ratePlans: [{ rateplanCode: "ste-cp" }] },
  ];

  // Room 101 is occupied Dec 10–13, so dlx booking for Dec 11–12 must pick 102
  const alloc1 = allocateRoomsForAiosellBooking({
    hotelRooms,
    existingBookings,
    roomBlocks: [],
    aiosellMappings,
    tab2Mappings: [],
    requestedRooms: [{ roomCode: "dlx" }],
    checkInDate: "2026-12-11",
    checkOutDate: "2026-12-12",
  });
  assert.deepEqual(alloc1.roomNumbers, ["102"]);
  assert.equal(alloc1.primaryCategory, "Deluxe");
  assert.equal(alloc1.overbookingAlert, false);

  // If 102 is also blocked on Dec 11–12, a dlx booking falls back to free Suite 201 and flags overbookingAlert
  const alloc2 = allocateRoomsForAiosellBooking({
    hotelRooms,
    existingBookings,
    roomBlocks: [{ roomNumber: "102", startDate: "2026-12-11", endDate: "2026-12-12" }],
    aiosellMappings,
    tab2Mappings: [],
    requestedRooms: [{ roomCode: "dlx" }],
    checkInDate: "2026-12-11",
    checkOutDate: "2026-12-12",
  });
  assert.deepEqual(alloc2.roomNumbers, ["201"]);
  assert.equal(alloc2.overbookingAlert, true);

  // Non-overlapping dates (Dec 13–15) can reuse 101 cleanly (checkout on Dec 13 frees the night of Dec 13)
  const alloc3 = allocateRoomsForAiosellBooking({
    hotelRooms,
    existingBookings,
    roomBlocks: [],
    aiosellMappings,
    tab2Mappings: [],
    requestedRooms: [{ roomCode: "dlx" }, { roomCode: "dlx" }],
    checkInDate: "2026-12-13",
    checkOutDate: "2026-12-15",
  });
  assert.deepEqual(alloc3.roomNumbers, ["101", "102"]);
  assert.equal(alloc3.overbookingAlert, false);
});

test("startAiosellAutoSyncWatcher debounces inventory changes, ignores disabled hotels, and retries once on transient 502", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  let currentSnap: { data: Record<string, any> } = {
    data: {
      hotels: [
        {
          id: "h-enabled",
          aiosellConfig: {
            enabled: true,
            autoSyncInventory: true,
            baseUrl: "https://live.aiosell.com/api/v2/cm",
            pmsSlug: "directstay-prod",
            hotelCode: "JAIPUR-01",
            username: "u",
            password: "p",
            roomMappings: [{ pmsCategory: "Deluxe", roomCode: "deluxe", ratePlans: [{ rateplanCode: "deluxe-ep" }] }],
          },
        },
        {
          id: "h-disabled",
          aiosellConfig: { enabled: false, autoSyncInventory: false, hotelCode: "DISABLED-01" },
        },
      ],
      rooms: [
        { id: "r1", hotelId: "h-enabled", number: "101", category: "Deluxe", rate: 3000, status: "Available" },
        { id: "r2", hotelId: "h-disabled", number: "101", category: "Deluxe", rate: 3000, status: "Available" },
      ],
      bookings: [],
      roomBlocks: [],
      otaInventoryAllocations: [],
    },
  };

  let fetchCalls = 0;
  const loggedEntries: any[] = [];
  const fakeFetch = (async () => {
    fetchCalls += 1;
    if (fetchCalls === 1) {
      return new Response(JSON.stringify({ success: false, error: "Temporary gateway error" }), { status: 502 });
    }
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  }) as unknown as typeof fetch;

  const watcher = startAiosellAutoSyncWatcher({
    getSnapshot: () => currentSnap,
    resolveHotelAiosellConfig: (d, hid) => {
      const h = (d.hotels || []).find((x: any) => x.id === hid);
      return h?.aiosellConfig || { enabled: false, autoSyncInventory: false };
    },
    computeHotelInventoryMatrix,
    recordSyncLog: async (_hid, entry) => {
      loggedEntries.push(entry);
    },
    fetchImpl: fakeFetch,
    pollIntervalMs: 20,
    debounceMs: 30,
    retryDelayMs: 40,
    horizonDays: 3,
  });

  try {
    // Mutate booking on BOTH disabled and enabled hotels
    currentSnap = {
      data: {
        ...currentSnap.data,
        bookings: [
          {
            id: "bk-new-1",
            hotelId: "h-enabled",
            roomNumber: "101",
            checkInDate: today,
            checkOutDate: tomorrow,
            status: "Confirmed",
          },
          {
            id: "bk-new-2",
            hotelId: "h-disabled",
            roomNumber: "101",
            checkInDate: today,
            checkOutDate: tomorrow,
            status: "Confirmed",
          },
        ],
      },
    };

    // Wait deterministically for poll + debounce + 1st failed attempt + retry attempt (no flakiness under CPU load)
    const deadline = Date.now() + 1500;
    while (loggedEntries.length < 2 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 25));
    }

    assert.equal(fetchCalls, 2); // 1 initial (502) + 1 retry (200); disabled hotel skipped!
    assert.equal(loggedEntries.length, 2);
    assert.equal(loggedEntries[0].hotelId, "h-enabled");
    assert.equal(loggedEntries[0].status, "FAILED");
    assert.equal(loggedEntries[1].hotelId, "h-enabled");
    assert.equal(loggedEntries[1].status, "SUCCESS");
    assert.equal(loggedEntries[1].retryCount, 1);
  } finally {
    watcher.stop();
  }
});

test("parseAiosellPropertyDetails extracts rooms, rateplans, and connected_channels from Aiosell spec payload", () => {
  const sample = {
    hotel_id: "sandbox-pms",
    hotel_name: "Sandbox PMS",
    currency: "INR",
    rooms: [
      {
        room_id: "executive",
        room_name: "EXECUTIVE",
        active: true,
        rateplans: [
          { rateplan_id: "executive-s-ep", rateplan_name: "Room Only", no_of_meals: 0 },
          { rateplan_id: "executive-d-cp", rateplan_name: "Breakfast", no_of_meals: 2 },
        ],
      },
    ],
    connected_channels: [
      { operation: "inventory", partner_id: "agoda", hotel_code: "452981" },
      { operation: "rates", partner_id: "gommt", hotel_code: "7734215690" },
      { operation: "reservation", partner_id: "agoda", hotel_code: "452981" },
    ],
  };

  const parsed = parseAiosellPropertyDetails(sample);
  assert.equal(parsed.hotelId, "sandbox-pms");
  assert.equal(parsed.roomMappings.length, 1);
  assert.equal(parsed.roomMappings[0].roomCode, "executive");
  assert.deepEqual(
    parsed.roomMappings[0].ratePlans.map((r) => r.rateplanCode),
    ["executive-s-ep", "executive-d-cp"]
  );
  assert.deepEqual(parsed.connectedChannels, ["agoda", "gommt"]);
});

test("sanitizeAiosellWebhookForLog redacts creditCard block (PCI-DSS) and constantTimeEqual validates secrets", () => {
  const safe = sanitizeAiosellWebhookForLog({
    action: "book",
    bookingId: "BDC5238846",
    creditCard: { cardNumber: "bc38e089", cvv: "eb263b0a" },
  });
  assert.equal(safe.creditCard, "[REDACTED_PCI]");
  assert.equal(JSON.stringify(safe).includes("bc38e089"), false);

  assert.equal(constantTimeEqual("secret123", "secret123"), true);
  assert.equal(constantTimeEqual("secret123", "secret124"), false);
  assert.equal(constantTimeEqual("short", "muchlonger"), false);
});

test("executeAiosellAriPush sends required toChannels & explicit null restriction keys per official Aiosell spec", async () => {
  const calls: Array<{ url: string; body: any }> = [];
  const fakeFetch = (async (url: string, init?: any) => {
    calls.push({ url, body: JSON.parse(String(init?.body || "{}")) });
    return new Response(JSON.stringify({ success: true, message: "Inventory Updated Successfully" }), { status: 200 });
  }) as unknown as typeof fetch;

  const cfg: AiosellHotelConfig = {
    enabled: true,
    autoSyncInventory: false,
    baseUrl: "https://live.aiosell.com/api/v2/cm",
    pmsSlug: "directstay-pms",
    hotelCode: "JAIPUR-01",
    username: "u",
    password: "p",
    connectedChannels: ["agoda", "booking.com"],
    roomMappings: [{ pmsCategory: "Deluxe", roomCode: "deluxe", ratePlans: [{ rateplanCode: "deluxe-ep", baseRate: 3000 }] }],
  };

  const outcome = await executeAiosellAriPush({
    hotelId: "h1",
    prevData: {
      rooms: [{ id: "r1", hotelId: "h1", number: "101", category: "Deluxe", rate: 3000, status: "Available" }],
      bookings: [],
      roomBlocks: [],
      otaInventoryAllocations: [],
    },
    cfg,
    computeHotelInventoryMatrix,
    mode: "RESTRICTIONS",
    startDate: "2026-12-10",
    endDate: "2026-12-10",
    restrictions: { stopSell: true, minimumStay: 2, maximumStay: null },
    fetchImpl: fakeFetch,
  });

  assert.equal(outcome.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://live.aiosell.com/api/v2/cm/update/directstay-pms");
  assert.deepEqual(calls[0].body.toChannels, ["agoda", "booking.com"]);
  const restr = calls[0].body.updates[0].rooms[0].restrictions;
  assert.equal(restr.stopSell, true);
  assert.equal(restr.minimumStay, 2);
  assert.equal(restr.maximumStay, null);
  assert.equal(restr.exactStayArrival, null);
  assert.equal("minimumAdvanceReservation" in restr && restr.minimumAdvanceReservation === null, true);
});
