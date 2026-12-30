/**
 * Shared Aiosell ARI push executor + debounced background Auto-ARI Sync watcher.
 * Keeps zero dependency on legacy/core (dependencies injected) so it stays cycle-free and unit-testable.
 */
import {
  buildAiosellAriPayloads,
  type AiosellBuiltPayloads,
  type AiosellHotelConfig,
} from "./aiosell.service";

export interface AiosellPushStepResult {
  step: "INVENTORY_PUSH" | "RATES_PUSH" | "RESTRICTIONS_PUSH" | "RATE_RESTRICTIONS_PUSH" | "MARK_NO_SHOW" | "CHANNEL_MULTIPLIER";
  url: string;
  status: number;
  ok: boolean;
  payload: any;
  response: any;
}

export interface AiosellPushOutcome {
  ok: boolean;
  hotelCode: string;
  pmsSlug: string;
  startDate: string;
  endDate: string;
  steps: AiosellPushStepResult[];
  built: AiosellBuiltPayloads;
}

const INVENTORY_SENSITIVE_KEYS = ["bookings", "rooms", "roomBlocks", "otaInventoryAllocations"] as const;

async function postJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  authHeader: string,
  body: any,
  timeoutMs = 12_000
): Promise<{ status: number; ok: boolean; parsed: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: authHeader },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const txt = await r.text();
    let parsed: any = txt;
    try {
      parsed = JSON.parse(txt);
    } catch {}
    return {
      status: r.status,
      ok: r.ok && parsed?.success !== false && parsed?.status !== false,
      parsed,
    };
  } catch (err: any) {
    return {
      status: 502,
      ok: false,
      parsed: { success: false, error: err?.name === "AbortError" ? "Aiosell request timed out" : String(err?.message || err) },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function executeAiosellAriPush(params: {
  hotelId: string;
  prevData: Record<string, any>;
  cfg: AiosellHotelConfig;
  computeHotelInventoryMatrix: (
    rooms: any[],
    bookings: any[],
    roomBlocks: any[],
    allocations: any[],
    startDateStr?: string,
    days?: number
  ) => any;
  mode: "INVENTORY" | "RATES" | "RESTRICTIONS" | "RATE_RESTRICTIONS" | "FULL_ARI" | "AUTO_ARI";
  startDate: string;
  endDate: string;
  manualRooms?: Array<{ roomCode: string; available: number }>;
  manualRates?: Array<{ roomCode: string; rateplanCode: string; rate: number }>;
  restrictions?: {
    stopSell?: boolean;
    minimumStay?: number;
    maximumStay?: number | null;
    closeOnArrival?: boolean;
    closeOnDeparture?: boolean;
  };
  restrictionRooms?: string[];
  toChannels?: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<AiosellPushOutcome> {
  const {
    hotelId,
    prevData,
    cfg,
    computeHotelInventoryMatrix,
    mode,
    startDate,
    endDate,
    manualRooms,
    manualRates,
    restrictions,
    restrictionRooms,
    toChannels,
    fetchImpl = globalThis.fetch.bind(globalThis),
    timeoutMs = 12_000,
  } = params;

  const built = buildAiosellAriPayloads({
    hotelId,
    prevData,
    cfg,
    computeHotelInventoryMatrix,
    startDate,
    endDate,
    manualRooms,
    manualRates,
    restrictions,
    restrictionRooms,
  });

  const authHeader = "Basic " + Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
  const steps: AiosellPushStepResult[] = [];
  const effectiveChannels =
    Array.isArray(toChannels) && toChannels.length > 0
      ? toChannels
      : Array.isArray(cfg.connectedChannels) && cfg.connectedChannels.length > 0
      ? cfg.connectedChannels
      : ["gommt", "agoda", "booking.com"];

  // 1. Inventory Push (POST /update/{pms})
  if (mode === "INVENTORY" || mode === "FULL_ARI" || mode === "AUTO_ARI") {
    const invBody = {
      hotelCode: cfg.hotelCode,
      updates: built.inventoryUpdates,
    };
    const invUrl = `${cfg.baseUrl}/update/${encodeURIComponent(cfg.pmsSlug)}`;
    const r = await postJsonWithTimeout(fetchImpl, invUrl, authHeader, invBody, timeoutMs);
    steps.push({ step: "INVENTORY_PUSH", url: invUrl, status: r.status, ok: r.ok, payload: invBody, response: r.parsed });
  }

  // 2. Rates Push (POST /update-rates/{pms})
  // AUTO_ARI sends only the rates set on the rate calendar, so a calendar change reaches OTAs without a manual push.
  const autoRateUpdates = mode === "AUTO_ARI" ? built.calendarRateUpdates || [] : [];
  if (mode === "RATES" || mode === "FULL_ARI" || (mode === "AUTO_ARI" && autoRateUpdates.length > 0)) {
    const rateBody = {
      hotelCode: cfg.hotelCode,
      updates: mode === "AUTO_ARI" ? autoRateUpdates : built.rateUpdates,
    };
    const rateUrl = `${cfg.baseUrl}/update-rates/${encodeURIComponent(cfg.pmsSlug)}`;
    const r = await postJsonWithTimeout(fetchImpl, rateUrl, authHeader, rateBody, timeoutMs);
    steps.push({ step: "RATES_PUSH", url: rateUrl, status: r.status, ok: r.ok, payload: rateBody, response: r.parsed });
  }

  // 3. Room-Level Inventory Restrictions Push (POST /update/{pms} — requires `toChannels`)
  const hasStopSellOrExplicitRestr =
    mode === "RESTRICTIONS" ||
    Boolean(restrictions) ||
    built.restrictionUpdates.some((u) => u.rooms.some((rm) => rm.restrictions.stopSell));
  if (
    mode === "RESTRICTIONS" ||
    (mode === "FULL_ARI" && hasStopSellOrExplicitRestr) ||
    (mode === "AUTO_ARI" && hasStopSellOrExplicitRestr)
  ) {
    const restrBody = {
      hotelCode: cfg.hotelCode,
      toChannels: effectiveChannels,
      updates: built.restrictionUpdates,
    };
    const restrUrl = `${cfg.baseUrl}/update/${encodeURIComponent(cfg.pmsSlug)}`;
    const r = await postJsonWithTimeout(fetchImpl, restrUrl, authHeader, restrBody, timeoutMs);
    steps.push({ step: "RESTRICTIONS_PUSH", url: restrUrl, status: r.status, ok: r.ok, payload: restrBody, response: r.parsed });
  }

  // 4. Rate-Plan Restrictions Push (POST /update-rates/{pms} — requires `toChannels`)
  if (mode === "RATE_RESTRICTIONS") {
    const rateRestrUpdates = built.restrictionUpdates.map((u) => ({
      startDate: u.startDate,
      endDate: u.endDate,
      rates: u.rooms.flatMap((rm) => {
        const mapping = built.mappings.find((m) => m.roomCode.toLowerCase() === rm.roomCode.toLowerCase());
        const plans = mapping?.ratePlans?.length ? mapping.ratePlans : [{ rateplanCode: `${rm.roomCode}-ep` }];
        return plans.map((rp) => ({
          roomCode: rm.roomCode,
          rateplanCode: rp.rateplanCode,
          restrictions: rm.restrictions,
        }));
      }),
    }));
    const rateRestrBody = {
      hotelCode: cfg.hotelCode,
      toChannels: effectiveChannels,
      updates: rateRestrUpdates,
    };
    const rateRestrUrl = `${cfg.baseUrl}/update-rates/${encodeURIComponent(cfg.pmsSlug)}`;
    const r = await postJsonWithTimeout(fetchImpl, rateRestrUrl, authHeader, rateRestrBody, timeoutMs);
    steps.push({
      step: "RATE_RESTRICTIONS_PUSH",
      url: rateRestrUrl,
      status: r.status,
      ok: r.ok,
      payload: rateRestrBody,
      response: r.parsed,
    });
  }

  return {
    ok: steps.length > 0 && steps.every((s) => s.ok),
    hotelCode: cfg.hotelCode,
    pmsSlug: cfg.pmsSlug,
    startDate: built.startDate,
    endDate: built.endDate,
    steps,
    built,
  };
}

export function detectInventoryChangedHotelIds(
  prev: Record<string, any> | null | undefined,
  next: Record<string, any> | null | undefined
): string[] {
  if (!prev || !next) return [];
  const hotelIds = new Set<string>();
  for (const key of INVENTORY_SENSITIVE_KEYS) {
    const a = prev[key];
    const b = next[key];
    if (a === b) continue;
    const prevArr: any[] = Array.isArray(a) ? a : [];
    const nextArr: any[] = Array.isArray(b) ? b : [];
    const prevRefs = new Set<any>(prevArr);
    const nextRefs = new Set<any>(nextArr);

    for (const item of nextArr) {
      if (item && !prevRefs.has(item) && item.hotelId) hotelIds.add(String(item.hotelId));
    }
    for (const item of prevArr) {
      if (item && !nextRefs.has(item) && item.hotelId) hotelIds.add(String(item.hotelId));
    }
  }
  return Array.from(hotelIds);
}

export function startAiosellAutoSyncWatcher(params: {
  getSnapshot: () => { data: Record<string, any> } | null;
  resolveHotelAiosellConfig: (prevData: any, hotelId: string) => AiosellHotelConfig;
  computeHotelInventoryMatrix: (
    rooms: any[],
    bookings: any[],
    roomBlocks: any[],
    allocations: any[],
    startDateStr?: string,
    days?: number
  ) => any;
  recordSyncLog: (hotelId: string, logEntry: any) => Promise<void>;
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
  debounceMs?: number;
  retryDelayMs?: number;
  horizonDays?: number;
}): { stop: () => void; triggerHotel: (hotelId: string, reason?: string) => void } {
  const {
    getSnapshot,
    resolveHotelAiosellConfig,
    computeHotelInventoryMatrix,
    recordSyncLog,
    fetchImpl,
    pollIntervalMs = 2_000,
    debounceMs = 2_500,
    retryDelayMs = 3_000,
    horizonDays = 90,
  } = params;

  let lastSnapshot = getSnapshot();
  const lastPushedFingerprint = new Map<string, string>();
  const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const retryTimers = new Set<ReturnType<typeof setTimeout>>();
  let stopped = false;

  const getWindow = () => {
    // Hotel day in India time (UTC+5:30), so "today" doesn't slip back a day between 00:00 and 05:30.
    const now = Date.now() + 5.5 * 60 * 60 * 1000;
    const startDate = new Date(now).toISOString().slice(0, 10);
    const endDate = new Date(now + Math.max(1, horizonDays - 1) * 86_400_000).toISOString().slice(0, 10);
    return { startDate, endDate };
  };

  // Seed fingerprints from initial pre-warmed snapshot so boot does not spuriously push
  const seedInitialFingerprints = (snapData: Record<string, any> | null | undefined) => {
    if (!snapData || !Array.isArray(snapData.hotels)) return;
    const { startDate, endDate } = getWindow();
    for (const h of snapData.hotels) {
      if (!h?.id) continue;
      const cfg = resolveHotelAiosellConfig(snapData, h.id);
      if (!cfg.enabled || !cfg.autoSyncInventory) continue;
      const built = buildAiosellAriPayloads({
        hotelId: h.id,
        prevData: snapData,
        cfg,
        computeHotelInventoryMatrix,
        startDate,
        endDate,
      });
      lastPushedFingerprint.set(h.id, built.fingerprint);
    }
  };
  seedInitialFingerprints(lastSnapshot?.data);

  const runPushForHotel = async (hotelId: string, reason: string, attempt = 1) => {
    if (stopped) return;
    const snap = getSnapshot();
    const data = snap?.data;
    if (!data) return;

    const cfg = resolveHotelAiosellConfig(data, hotelId);
    if (!cfg.enabled || !cfg.autoSyncInventory || !cfg.hotelCode || !cfg.pmsSlug) return;

    const { startDate, endDate } = getWindow();
    const preBuilt = buildAiosellAriPayloads({
      hotelId,
      prevData: data,
      cfg,
      computeHotelInventoryMatrix,
      startDate,
      endDate,
    });

    if (attempt === 1 && lastPushedFingerprint.get(hotelId) === preBuilt.fingerprint) {
      return;
    }

    const outcome = await executeAiosellAriPush({
      hotelId,
      prevData: data,
      cfg,
      computeHotelInventoryMatrix,
      mode: "AUTO_ARI",
      startDate,
      endDate,
      fetchImpl,
    });

    if (outcome.ok) {
      lastPushedFingerprint.set(hotelId, outcome.built.fingerprint);
    }

    const nowIso = new Date().toISOString();
    const logEntry = {
      id: `OTALOG-AIOAUTO-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      hotelId,
      channelId: "ota-aiosell",
      channelName: "Aiosell Channel Manager",
      channelBadge: "AIOSELL",
      direction: "OUTBOUND_PUSH",
      eventType: "AUTO_ARI_SYNC",
      endpoint: outcome.steps[0]?.url || `${cfg.baseUrl}/update/${cfg.pmsSlug}`,
      status: outcome.ok ? "SUCCESS" : "FAILED",
      httpStatus: outcome.steps[0]?.status || (outcome.ok ? 200 : 502),
      message: `Auto ARI Sync (${reason}, attempt ${attempt}) ${outcome.startDate} → ${outcome.endDate} on hotelCode="${cfg.hotelCode}": ${outcome.steps.map((s) => `${s.step}=${s.status}`).join(", ")}`,
      payload: JSON.stringify(outcome.steps.map((s) => ({ step: s.step, status: s.status }))).slice(0, 500),
      payloadPreview: JSON.stringify(outcome.steps.map((s) => ({ step: s.step, response: s.response }))).slice(0, 500),
      retryCount: attempt - 1,
      timestamp: nowIso,
      createdAt: nowIso,
    };

    try {
      await recordSyncLog(hotelId, logEntry);
    } catch {
      // Never crash auto-sync loop on log write error
    }

    // Retry once ONLY on transient 5xx/network failure (per Aiosell Rule 16: never retry blindly on 4xx)
    const isTransientFailure = outcome.steps.some((s) => !s.ok && (s.status >= 500 || s.status === 0));
    if (!outcome.ok && isTransientFailure && attempt === 1 && !stopped) {
      const rt = setTimeout(() => {
        retryTimers.delete(rt);
        void runPushForHotel(hotelId, `${reason}:retry`, 2);
      }, retryDelayMs);
      retryTimers.add(rt);
    }
  };

  const triggerHotel = (hotelId: string, reason = "state_change") => {
    if (stopped || !hotelId) return;
    const existing = pendingTimers.get(hotelId);
    if (existing) clearTimeout(existing);
    const t = setTimeout(() => {
      pendingTimers.delete(hotelId);
      void runPushForHotel(hotelId, reason, 1);
    }, debounceMs);
    pendingTimers.set(hotelId, t);
  };

  const pollTimer = setInterval(() => {
    if (stopped) return;
    try {
      const current = getSnapshot();
      if (!current || current === lastSnapshot) return;
      const prev = lastSnapshot;
      lastSnapshot = current;
      if (!prev) {
        seedInitialFingerprints(current.data);
        return;
      }
      const changedHotelIds = detectInventoryChangedHotelIds(prev.data, current.data);
      for (const hid of changedHotelIds) {
        const cfg = resolveHotelAiosellConfig(current.data, hid);
        if (cfg.enabled && cfg.autoSyncInventory) {
          triggerHotel(hid, "inventory_change");
        }
      }
    } catch {
      // Non-fatal background poll
    }
  }, pollIntervalMs);

  const stop = () => {
    stopped = true;
    clearInterval(pollTimer);
    for (const t of pendingTimers.values()) clearTimeout(t);
    pendingTimers.clear();
    for (const t of retryTimers.values()) clearTimeout(t);
    retryTimers.clear();
  };

  return { stop, triggerHotel };
}
