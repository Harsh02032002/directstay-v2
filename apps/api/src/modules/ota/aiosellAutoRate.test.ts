import { test } from "node:test";
import assert from "node:assert/strict";
import { executeAiosellAriPush } from "./aiosellAutoSync";

const cfg: any = {
  enabled: true, autoSyncInventory: true, hotelCode: "H1", pmsSlug: "pms-directstay", baseUrl: "https://x/api/v2/cm",
  username: "u", password: "p", connectedChannels: ["agoda"],
  roomMappings: [{ pmsCategory: "Deluxe", roomCode: "deluxe", ratePlans: [{ rateplanCode: "deluxe-ep", mealPlan: "EP" }, { rateplanCode: "deluxe-cp", mealPlan: "CP" }] }],
};
const matrix = (_r: any, _b: any, _bl: any, _a: any, start: string, days = 7) => {
  const dates = Array.from({ length: days }, (_, i) => new Date(Date.parse(start + "T00:00:00Z") + i * 864e5).toISOString().slice(0, 10));
  return { dates, dateWiseByCategory: [{ categoryName: "Deluxe", totalRooms: 2, basePrice: 0, daily: dates.map((d) => ({ date: d, availableRooms: d === start ? 0 : 2, stopSell: false })) }] };
};
test("auto sync sends calendar rate only, no made-up 2000, 90 days", async () => {
  const calls: any[] = [];
  const fetchImpl: any = async (url: string, init: any) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ success: true })); };
  const prevData = { rooms: [{ id: "r1", hotelId: "h1", number: "1", category: "Deluxe", rate: 1800 }], otaInventoryAllocations: [
    { hotelId: "h1", pmsCategoryName: "Deluxe", date: "2027-01-02", rates: { EP: { base: 2500 } } },
  ] };
  const out = await executeAiosellAriPush({ hotelId: "h1", prevData, cfg, computeHotelInventoryMatrix: matrix, mode: "AUTO_ARI", startDate: "2026-12-31", endDate: "2027-03-30", fetchImpl });
  const inv = calls.find((c) => c.url.includes("/update/"));
  const rate = calls.find((c) => c.url.includes("/update-rates/"));
  assert.equal(out.built.endDate, "2027-03-30");
  assert.ok(rate, "rate push sent");
  assert.deepEqual(rate.body.updates, [{ startDate: "2027-01-02", endDate: "2027-01-02", rates: [{ roomCode: "deluxe", rateplanCode: "deluxe-ep", rate: 2500 }] }]);
  assert.equal(inv.body.updates[0].rooms[0].available, 0);
  assert.ok(!JSON.stringify(out.built.rateUpdates).includes("\"rate\":2000") && JSON.stringify(out.built.rateUpdates).includes("\"rate\":1800"));
});
