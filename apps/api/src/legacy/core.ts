// Module-level state and helpers of the legacy server (DB connection, in-memory state cache, persistence),
// moved verbatim from legacy/server.ts by scripts/split-legacy-server/split.cjs. Everything is exported so the
// route modules can use it; module state is changed through the set*() functions at the end of this file.
import { metrics } from "../utils/metrics";
import express from "express";
import fs from "fs";
import path from "path";
import dns from "dns";
import crypto from "crypto";
import zlib from "zlib";
import nodemailer from "nodemailer";
import { GoogleGenAI } from "@google/genai";
import { MongoClient, Db } from "mongodb";
import { mongoClientOptions, attachMongoMonitoring } from "../db/mongo";
import { env as platformEnv } from "../config/env";
import dotenv from "dotenv";
import { WEB_ROOT, REPO_ROOT } from "./webRoot";
import { createV2Router } from "./v2Bridge";
import {
  getSuperAdminOnboardingAlertEmail,
  getHotelOnboardingEmail,
  getHotelProfileActivatedEmail,
  getTrialExpiryWarningEmail,
  getSubscriptionExpiredEmail,
  getGuestTaxInvoiceEmail,
  getGuestBookingConfirmationEmail,
  getGuestCheckInWelcomeEmail,
  getGuestCheckoutThankYouEmail,
  getStaffLoginCredentialsEmail,
  getStaffSalaryPayslipEmail,
  getDailyNightAuditSummaryEmail,
  getSaaSRenewalReceiptEmail,
  getPasswordResetOtpEmail,
} from "../modules/email/email.service";
import {
  computeHotelFinancialSummary,
  canRoleApproveExpense,
  canRoleManageOwnerEquity,
  isCapitalContributionType,
} from "@directstay/shared/billing/financeEngine";
import { sha256 } from "@directstay/shared/lib/crypto";
import {
  evaluateAndBuildInvoice,
  normalizeInvoiceConditions,
  deduplicateInvoicesByBooking,
} from "@directstay/shared/billing/invoiceConditions";
import { validateBookingOrCheckinRecord } from "@directstay/shared/validation/idValidation";
import {
  InvoiceNumberSeries,
  InvoiceNumberingSettings,
  normalizeInvoiceNumberingSettings,
  validateInvoiceNumberingSettings,
  formatDynamicInvoiceNumber,
  resolveDynamicFinancialYear,
  getMaxSequenceForSeries,
  classifyExistingInvoiceSeries,
  resolveLegalInvoiceSeries,
} from "@directstay/shared/billing/invoiceNumbering";
import { computeAuthoritativePreview } from "../modules/billing/billing.service";
import {
  commitAuthoritativeStateMutation,
  claimIdempotencyKey,
  completeIdempotencyKey,
  getStateRevision,
  releaseIdempotencyKey,
  StateConflictError,
  IdempotencyConflictError,
  registerPendingStateFlushWaiter,
  registerAuditLogSink,
  registerStateValueTransform,
  registerStatePersister,
  isReplicaSetTransactionsSupported,
} from "../db/statePersistence";
import { CollectionStateStore, StateWriteConflictError } from "../db/collectionStateStore";
import { assertStorageMode } from "../db/storageMode";
import { createMySqlPool, maskMySqlUrl, mysqlDatabaseName, type Pool as MySqlPool, explainMySqlConnectError } from "../db/mysql/pool";
import { MySqlDocDb } from "../db/mysql/docCollection";
import { MySqlStateStore, readMySqlStorageMarker, writeMySqlStorageMarker } from "../db/mysql/mysqlStateStore";
import {
  appendAuditLogDocs,
  ensureAuditLogIndexes,
  queryAuditLogs,
  findRecentAuditLogsForDedupe,
} from "../modules/audit-logs/auditLogs.repository";
import { startStateChangeWatcher } from "../realtime/liveStateEvents";
import { saveStateSnapshot } from "../migrations/stateBackup";
import {
  offloadDataUris,
  offloadAndPersist,
  offloadForResponse,
  offloadIfAllDurable,
  rehydrateNonDurable,
  hasNonDurableBlobs,
  loadBlob,
  mediaBlobCount,
  isDurable,
  MEDIA_COLLECTION,
} from "../modules/media/media.repository";
import {
  ensureCustomGuestIndexes,
  listCustomGuests,
  upsertCustomGuests,
  updateCustomGuest,
  deleteCustomGuest,
  extractCustomGuestsFromHotels,
  moveCustomGuestsOutOfHotels,
  customGuestDocId,
  CUSTOM_GUESTS_COLLECTION,
} from "../modules/guests/customGuests.repository";
import {
  executeAuthoritativeCheckIn,
  executeAuthoritativeCheckoutFinalize,
  executeAuthoritativeCheckoutRevise,
  executeAuthoritativeDigitalMenuOrder,
  executeAuthoritativeInvoiceReissue,
  executeAuthoritativePosOrder,
  executeAuthoritativePosSettle,
  executeAuthoritativePublicBooking,
  StayOperationDeps,
} from "../modules/stays/stays.service";
import {
  buildLedgerDocsFromStayPayments,
  executeAuthoritativePaymentRecord,
  executeAuthoritativePaymentRefund,
  executeAuthoritativeUndoCheckout,
  upsertPaymentLedgerEntries,
} from "../modules/payments/payments.service";
import {
  buildAuthoritativeDailyCollectionReport,
  buildAuthoritativeHubSummary,
  executeAuthoritativeDailyClosing,
} from "../modules/finance/finance.service";
import {
  dispatchDailySalesReportForHotel,
  getClockPartsInTimeZone,
  normalizeDailySalesSchedule,
  runScheduledDailySalesEmailTick,
  saveHotelDailySalesSchedule,
} from "../jobs/dailySalesEmail.job";


dotenv.config();

// Ensure mongodb+srv:// SRV lookups succeed and prefer IPv4 so VPS never stalls on dead IPv6 routes
try {
  dns.setDefaultResultOrder("ipv4first");
  dns.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
} catch {}

export const DEFAULT_MONGODB_URI = process.env.MONGODB_URI || "";

export const DIRECT_REPLICA_MONGODB_URI = process.env.DIRECT_REPLICA_MONGODB_URI || "";

export let activeMongoUri = process.env.MONGODB_URI || DEFAULT_MONGODB_URI;
export let mongoClient: MongoClient | null = null;
export let mongoDb: Db | null = null;
export let rawMongoDb: Db | null = null;

// Authoritative write-through in-memory cache for pms_app_state (FULL_PMS_BACKUP)
// Eliminates 4.7MB network round-trips on every read/write and coalesces Atlas writes safely in the background.
export let memStateDoc: { _id: string; data: Record<string, any>; updatedAt: string } | null = null;
export let memStateLoadPromise: Promise<{ _id: string; data: Record<string, any>; updatedAt: string } | null> | null = null;
export let atlasFlushPending = false;
export let atlasFlushRunning = false;

export const IS_LOCAL_READONLY_SANDBOX = process.env.PMS_LOCAL_READONLY_SANDBOX === "true";

export let activeStateWrites = 0;

// [v2] Collection storage (STATE_STORAGE=collections): the state lives in one collection per entity instead of the
// FULL_PMS_BACKUP document. Null in document mode. Everything below reads and writes the state through
// loadStateDocument / persistStateDocument, so the routes do not know which storage is in use.
export let collectionStore: CollectionStateStore | MySqlStateStore | null = null;
// [v2] STATE_STORAGE=mysql: MySQL 8.4 / InnoDB through a connection pool. `rawMongoDb` is then the MySQL table adapter
// (db/mysql/docCollection.ts) and the state lives in MySQL tables (db/mysql/mysqlStateStore.ts); MongoDB is not used.
export let mysqlPool: MySqlPool | null = null;
export let mysqlDocDb: MySqlDocDb | null = null;

export function stateStorageMode(): "document" | "collections" | "mysql" {
  if (mysqlPool) return "mysql";
  return collectionStore ? "collections" : "document";
}

/** Authoritative writes of the per-entity storages (collections, MySQL) go through the store (see withStateWriteLock). */
function registerStorePersister(store: CollectionStateStore | MySqlStateStore): void {
  registerStatePersister(async (data, info) => {
    // Wait for any in-flight background flush (e.g. a non-locked notification update) before persisting
    // so the targeted write never races an active flush on this process.
    if (atlasFlushPending || atlasFlushRunning) {
      await waitForLocalAtlasFlush(8000);
    }
    try {
      // Only the keys the mutation declared (as the v1 targeted update did); anything else waits for the next flush.
      await store.persist(data, {
        updatedAt: info.nowIso,
        guardRevision: info.baseRevision,
        throwOnStale: true,
        onlyKeys: info.changedKeys,
      });
    } catch (err) {
      if (err instanceof StateWriteConflictError) {
        // Allow the next read or write to immediately notice the newer remote revision.
        memStateLastRemoteCheckMs = 0;
        throw new StateConflictError("The data was changed by another process. Please refresh and try again.", err.storedRevision);
      }
      throw err;
    }
  });
}

export class MySqlNotReadyError extends Error {
  readonly code = "storage_mode_mismatch";
  constructor(message: string) {
    super(message);
    this.name = "MySqlNotReadyError";
  }
}

/** Opens the MySQL pool, creates missing tables and checks the database was migrated (never at runtime switching). */
async function connectMySqlDatabase(): Promise<Db> {
  if (mongoDb && mysqlPool) return mongoDb;
  const cfg = platformEnv().mysql;
  if (!cfg.url) throw new Error("MYSQL_URL is not configured (STATE_STORAGE=mysql).");
  const pool = createMySqlPool(cfg.url, { connectionLimit: cfg.poolSize });
  try {
    await pool.query("SELECT 1").catch((err) => {
      throw explainMySqlConnectError(err);
    });
    const store = new MySqlStateStore(pool);
    await store.ensureSchema();
    const marker = await readMySqlStorageMarker(pool);
    if (!marker) {
      const head = await store.head();
      if (head) {
        throw new MySqlNotReadyError(
          "The MySQL database holds PMS data but no migration marker: the migration did not finish. Run `npm run migrate:mysql` again."
        );
      }
      if (!cfg.allowEmpty) {
        throw new MySqlNotReadyError(
          "The MySQL database is empty. Copy the data with `npm run migrate:mysql` first (or set MYSQL_ALLOW_EMPTY=true for a brand-new installation)."
        );
      }
      await writeMySqlStorageMarker(pool, { createdEmpty: true, at: new Date().toISOString() });
    }
    const docDb = new MySqlDocDb(pool, mysqlDatabaseName(cfg.url));
    collectionStore = store;
    registerStorePersister(store);
    mysqlPool = pool;
    mysqlDocDb = docDb;
    rawMongoDb = docDb as unknown as Db;
    mongoClient = null;
    mongoDb = wrapDbWithStateCache(rawMongoDb);
    activeMongoUri = maskMySqlUrl(cfg.url);
    return mongoDb;
  } catch (err) {
    await pool.end().catch(() => {});
    throw err;
  }
}

export async function closeMySql(): Promise<void> {
  mysqlDocDb?.close();
  const p = mysqlPool;
  mysqlPool = null;
  if (p) await p.end().catch(() => {});
}

async function initStateStorage(raw: Db, client: MongoClient): Promise<void> {
  const requested = (IS_LOCAL_READONLY_SANDBOX ? "document" : platformEnv().stateStorage) as "document" | "collections";
  // Throws StorageModeMismatchError when the database is in the other format: no state is read or written then.
  await assertStorageMode(raw, requested);
  collectionStore = null;
  registerStatePersister(null);
  if (requested !== "collections") return;
  const store = new CollectionStateStore(raw, {
    client,
    transactions: await isReplicaSetTransactionsSupported(client),
  });
  collectionStore = store;
  registerStorePersister(store);
}

function loadStateDocument(rawCol: any): Promise<any> {
  return collectionStore ? collectionStore.load() : rawCol.findOne({ _id: "FULL_PMS_BACKUP" as any });
}

async function loadStateHead(rawCol: any): Promise<{ updatedAt?: string; data?: Record<string, any> } | null> {
  if (!collectionStore) {
    return rawCol.findOne({ _id: "FULL_PMS_BACKUP" as any }, { projection: { updatedAt: 1, "data._stateRevision": 1 } });
  }
  const head = await collectionStore.head();
  return head ? { updatedAt: head.updatedAt, data: { _stateRevision: head.revision } } : null;
}

/**
 * Writes the whole state right away (used by routes that must not answer before the state is stored).
 * Document mode: v1 behaviour (replace FULL_PMS_BACKUP). Collection mode: per-record delta, refused when a newer
 * revision is already stored.
 */
export async function persistStateDocumentNow(data: Record<string, any>, updatedAt: string): Promise<void> {
  if (collectionStore) {
    await collectionStore.persist(data, { updatedAt, guardRevision: getStateRevision(data), throwOnStale: true });
    return;
  }
  if (!rawMongoDb) throw new Error("MongoDB is not connected");
  await rawMongoDb
    .collection("pms_app_state")
    .replaceOne({ _id: "FULL_PMS_BACKUP" as any }, { _id: "FULL_PMS_BACKUP" as any, data, updatedAt }, { upsert: true });
}

export function scheduleAtlasStateFlush(rawCol: any) {
  if (IS_LOCAL_READONLY_SANDBOX) {
    // Strictly block all Atlas writes in isolated local test sandbox mode
    return;
  }
  atlasFlushPending = true;
  if (atlasFlushRunning) return;
  atlasFlushRunning = true;
  setImmediate(async () => {
    while (atlasFlushPending) {
      atlasFlushPending = false;
      const snap = memStateDoc;
      if (!snap) break;
      const flushStarted = performance.now();
      try {
        // Audit logs belong in the audit_logs collection: append any that reached RAM state, then persist the
        // state document without them. If the append fails they stay in state (never lost) and retry next flush.
        let dataToWrite: Record<string, any> = snap.data;
        const pendingAuditLogs: any[] = Array.isArray(snap.data?.auditLogs) ? snap.data.auditLogs : [];
        if (pendingAuditLogs.length > 0 && rawMongoDb) {
          try {
            await appendAuditLogDocs(rawMongoDb, pendingAuditLogs);
            dataToWrite = { ...snap.data, auditLogs: [] };
            const persistedIds = new Set(pendingAuditLogs.map((l: any) => String(l?.id || "")));
            if (memStateDoc && Array.isArray(memStateDoc.data?.auditLogs)) {
              const remaining = memStateDoc.data.auditLogs.filter((l: any) => !persistedIds.has(String(l?.id || "")));
              memStateDoc = { ...memStateDoc, data: { ...memStateDoc.data, auditLogs: remaining } };
              if (remaining.length > 0) atlasFlushPending = true;
            }
          } catch (auditErr: any) {
            console.warn("⚠️ Audit log append during flush failed (kept in state):", auditErr?.message || auditErr);
          }
        }
        // Guest profiles go to the custom_guests collection (stored first; kept on the hotel if that fails)
        let storedGuestIds: Map<string, Set<string>> | null = null;
        if (rawMongoDb && Array.isArray(dataToWrite.hotels)) {
          const { guestsByHotel } = extractCustomGuestsFromHotels(dataToWrite.hotels);
          const guestResult = await moveCustomGuestsOutOfHotels(rawMongoDb, dataToWrite.hotels);
          if (guestResult.hotels !== dataToWrite.hotels) {
            dataToWrite = { ...dataToWrite, hotels: guestResult.hotels };
            storedGuestIds = new Map(
              Array.from(guestsByHotel.entries()).map(([hid, list]) => [hid, new Set(list.map((g: any) => String(g?.id || "")))])
            );
          }
        }
        // Inline base64 images go to the durable media_blobs collection; the document stores /api/media URLs.
        let mediaMoved = 0;
        if (rawMongoDb) {
          const media = await offloadAndPersist(rawMongoDb, dataToWrite);
          dataToWrite = media.value;
          mediaMoved = media.moved;
        }
        const snapRev = getStateRevision(snap.data);
        metrics.recordTiming("stateFlush.prepareMs", performance.now() - flushStarted);
        if (collectionStore) {
          const res = await collectionStore.persist(dataToWrite, { updatedAt: snap.updatedAt, guardRevision: snapRev });
          if (res.skipped) {
            // An authoritative write stored a newer revision after this snapshot was taken. Flush the newest RAM state
            // instead (it contains that write), unless RAM itself is behind (then the freshness check reloads it).
            const latest = memStateDoc;
            if (latest && latest !== snap && getStateRevision(latest.data) >= res.revision) atlasFlushPending = true;
            else console.warn(`⚠️ State flush skipped: stored revision ${res.revision} is newer than ${snapRev}.`);
          }
        } else {
        const upd = await rawCol.updateOne(
          {
            _id: "FULL_PMS_BACKUP" as any,
            $or: [
              { "data._stateRevision": { $lte: snapRev } },
              { "data._stateRevision": { $exists: false } },
            ],
          },
          {
            $set: {
              data: dataToWrite,
              updatedAt: snap.updatedAt,
            },
          }
        );
        if (!upd.matchedCount) {
          const exists = await rawCol.findOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { projection: { "data._stateRevision": 1 } }
          );
          if (!exists) {
            await rawCol.replaceOne(
              { _id: "FULL_PMS_BACKUP" as any },
              {
                _id: "FULL_PMS_BACKUP" as any,
                data: dataToWrite,
                updatedAt: snap.updatedAt,
              },
              { upsert: true }
            );
          }
        }
        }
        if (storedGuestIds && memStateDoc) stripStoredGuestsFromMemState(storedGuestIds);
        if (mediaMoved > 0 && memStateDoc) {
          // Mirror the conversion in RAM, but only if every blob it needs is already durable
          const converted = offloadIfAllDurable(memStateDoc.data);
          if (converted && converted !== memStateDoc.data) memStateDoc = { ...memStateDoc, data: converted };
        }
      } catch (err: any) {
        if (err instanceof StateWriteConflictError) {
          memStateLastRemoteCheckMs = 0;
        }
        console.warn("⚠️ Background Atlas pms_app_state flush warning:", err?.message || err);
      }
      metrics.recordTiming("stateFlush.totalMs", performance.now() - flushStarted);
    }
    atlasFlushRunning = false;
  });
}

async function waitForLocalAtlasFlush(timeoutMs = 8000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while ((atlasFlushPending || atlasFlushRunning) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return !atlasFlushPending && !atlasFlushRunning;
}

/**
 * In collection storage mode, ensures this process's in-memory state and CollectionStateStore are caught up
 * before any state-mutating request runs:
 *  1. Waits for any queued background flush on this process (e.g. /api/db/sync followed immediately by a
 *     targeted authoritative write) so queued keys reach MongoDB before the revision advances.
 *  2. Checks `pms_state_meta` (one small document) and reloads if another process stored a newer revision
 *     (preventing stale-base 409 conflicts when multiple server instances share one database).
 */
async function syncCollectionMemStateBeforeWrite(): Promise<void> {
  if (!collectionStore || IS_LOCAL_READONLY_SANDBOX) return;
  if (atlasFlushPending || atlasFlushRunning) {
    const waitStarted = performance.now();
    const idle = await waitForLocalAtlasFlush(8000);
    metrics.recordTiming("stateLock.flushWaitMs", performance.now() - waitStarted);
    if (!idle) metrics.increment("stateLock.flushWaitTimeouts");
  }
  const reloadStarted = performance.now();
  const refreshed = memStateDoc
    ? await collectionStore.syncIfBehind(getStateRevision(memStateDoc.data), String(memStateDoc.updatedAt || ""))
    : await collectionStore.load();
  if (refreshed?.data) {
    metrics.recordTiming("stateLock.reloadMs", performance.now() - reloadStarted);
    memStateDoc = {
      _id: "FULL_PMS_BACKUP",
      data: refreshed.data,
      updatedAt: refreshed.updatedAt || new Date().toISOString(),
    };
  }
}

// [v2] Graceful shutdown waits here for state that was acknowledged to the browser but is still being written.
export async function waitForPendingStateFlush(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while ((atlasFlushPending || atlasFlushRunning || activeStateWrites > 0) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return !atlasFlushPending && !atlasFlushRunning;
}

// Lets authoritative writes (check-in, payments…) wait for an in-flight background full-document flush and then
// send their tiny delta, instead of failing the revision check and re-uploading whole arrays to Atlas.
registerPendingStateFlushWaiter(() => waitForLocalAtlasFlush(8000));

// Audit logs are kept in the append-only `audit_logs` collection, not in FULL_PMS_BACKUP (see auditLogStore.ts).
// If writing them there fails, they are parked in RAM state and the background flush retries (never dropped).
export function requeueAuditLogsIntoState(entries: any[]) {
  const valid = (entries || []).filter((e) => e && e.id);
  if (!memStateDoc || valid.length === 0) return;
  const current: any[] = Array.isArray(memStateDoc.data?.auditLogs) ? memStateDoc.data.auditLogs : [];
  const have = new Set(current.map((l: any) => String(l?.id || "")));
  memStateDoc = {
    ...memStateDoc,
    data: { ...memStateDoc.data, auditLogs: [...valid.filter((e) => !have.has(String(e.id))), ...current] },
  };
  if (rawMongoDb) scheduleAtlasStateFlush(rawMongoDb.collection("pms_app_state"));
}

/**
 * Removes `customGuests` from hotels in RAM state, but only for hotels whose every guest id is in `stored`
 * (guests added after the snapshot was taken stay until the next flush stores them).
 */
export function stripStoredGuestsFromMemState(stored: Map<string, Set<string>>) {
  if (!memStateDoc || !Array.isArray(memStateDoc.data?.hotels)) return;
  let changed = false;
  const hotels = memStateDoc.data.hotels.map((h: any) => {
    if (!h || typeof h !== "object" || !("customGuests" in h)) return h;
    const list: any[] = Array.isArray(h.customGuests) ? h.customGuests : [];
    const ids = stored.get(String(h.id)) || new Set<string>();
    if (list.some((g) => !ids.has(String(g?.id || "")))) return h;
    changed = true;
    const { customGuests, ...rest } = h;
    return rest;
  });
  if (changed) memStateDoc = { ...memStateDoc, data: { ...memStateDoc.data, hotels } };
}

/**
 * One-time, idempotent: moves hotels[].customGuests into the custom_guests collection. Saves a full snapshot first
 * ("migrate-custom-guests-v1"), stores every guest, verifies they exist, then removes the field from the hotels.
 */
export async function migrateCustomGuestsOutOfState() {
  if (IS_LOCAL_READONLY_SANDBOX || !memStateDoc) return;
  const db = await getMongoDatabase();
  await ensureCustomGuestIndexes(db).catch((err: any) =>
    console.warn("[CustomGuests] index creation warning:", err?.message || err)
  );
  const { guestsByHotel, hotels: stripped } = extractCustomGuestsFromHotels(memStateDoc.data?.hotels);
  if (stripped === memStateDoc.data?.hotels) return; // nothing left to move
  const snapshotId = await saveStateSnapshot(rawMongoDb || db, "migrate-custom-guests-v1");
  const stored = new Map<string, Set<string>>();
  let total = 0;
  for (const [hotelId, guests] of guestsByHotel) {
    const docs = await upsertCustomGuests(db, hotelId, guests);
    const ids = docs.map((d) => String(d.id));
    const found = await db
      .collection(CUSTOM_GUESTS_COLLECTION)
      .countDocuments({ _id: { $in: ids.map((id) => customGuestDocId(hotelId, id)) as any[] } });
    if (found < new Set(ids).size) {
      console.warn(`[CustomGuests] verification failed for ${hotelId} (${found}/${ids.length}); kept on hotel.`);
      continue;
    }
    stored.set(hotelId, new Set(ids));
    total += ids.length;
  }
  // Hotels that only had an empty list can drop the field too
  for (const h of memStateDoc.data.hotels || []) {
    if (h && "customGuests" in h && (!Array.isArray(h.customGuests) || h.customGuests.length === 0)) {
      stored.set(String(h.id), stored.get(String(h.id)) || new Set());
    }
  }
  stripStoredGuestsFromMemState(stored);
  if (rawMongoDb) scheduleAtlasStateFlush(rawMongoDb.collection("pms_app_state"));
  console.log(`👥 Moved ${total} custom guests from FULL_PMS_BACKUP to custom_guests (snapshot ${snapshotId}).`);
}

if (!IS_LOCAL_READONLY_SANDBOX) {
  // Authoritative writes (check-in ID proofs, hotel/website images…) store /api/media URLs, blobs persisted first
  registerStateValueTransform(async (value, key) => {
    const db = await getMongoDatabase();
    let next = value;
    if (key === "hotels") next = (await moveCustomGuestsOutOfHotels(db, next)).hotels;
    return (await offloadAndPersist(db, next)).value;
  });
}

/**
 * One-time, idempotent: moves inline base64 images (>2 KB data: URIs) from FULL_PMS_BACKUP into media_blobs.
 * Saves a full snapshot first ("migrate-media-blobs-v1"), persists the blobs, verifies they exist, and only then
 * replaces them with /api/media URLs in the state document.
 */
export async function migrateMediaOutOfState() {
  if (IS_LOCAL_READONLY_SANDBOX || !memStateDoc) return;
  const db = await getMongoDatabase();
  const probe = new Set<string>();
  offloadDataUris(memStateDoc.data, probe);
  if (probe.size === 0) return; // no inline images left in the state document
  const snapshotId = await saveStateSnapshot(rawMongoDb || db, "migrate-media-blobs-v1");
  const result = await offloadAndPersist(db, memStateDoc.data);
  if (result.moved === 0) return;
  const found = await db.collection(MEDIA_COLLECTION).countDocuments({ _id: { $in: result.hashes as any[] } });
  if (found < result.hashes.length) {
    console.warn(`[Media] migration verification failed (${found}/${result.hashes.length}); images kept inline.`);
    return;
  }
  const converted = offloadIfAllDurable(memStateDoc.data);
  if (converted && converted !== memStateDoc.data) {
    memStateDoc = { ...memStateDoc, data: converted };
    if (rawMongoDb) scheduleAtlasStateFlush(rawMongoDb.collection("pms_app_state"));
  }
  console.log(`🖼️ Moved ${result.hashes.length} inline images from FULL_PMS_BACKUP to media_blobs (snapshot ${snapshotId}).`);
}

if (!IS_LOCAL_READONLY_SANDBOX) {
  registerAuditLogSink({
    append: async (entries) => {
      const db = await getMongoDatabase();
      await appendAuditLogDocs(db, entries);
    },
    requeue: requeueAuditLogsIntoState,
  });
}

/**
 * One-time, idempotent: copies audit logs still stored inside FULL_PMS_BACKUP into `audit_logs`, verifies every id
 * landed, and only then removes them from the state document. A full copy of the state document is saved to
 * `pms_state_snapshots` (reason "migrate-audit-logs-v1") first, so this can always be undone.
 */
export async function migrateAuditLogsOutOfState() {
  if (IS_LOCAL_READONLY_SANDBOX) return;
  const db = await getMongoDatabase();
  await ensureAuditLogIndexes(db).catch((err: any) =>
    console.warn("[AuditLogs] index creation warning:", err?.message || err)
  );
  const logs: any[] = Array.isArray(memStateDoc?.data?.auditLogs) ? memStateDoc!.data.auditLogs : [];
  const withIds = logs.filter((l) => l && l.id);
  if (withIds.length === 0) return;
  const snapshotId = await saveStateSnapshot(rawMongoDb || db, "migrate-audit-logs-v1");
  await appendAuditLogDocs(db, withIds);
  const ids = withIds.map((l) => String(l.id));
  let found = 0;
  for (let i = 0; i < ids.length; i += 1000) {
    found += await db.collection("audit_logs").countDocuments({ _id: { $in: ids.slice(i, i + 1000) as any[] } });
  }
  if (found < new Set(ids).size) {
    console.warn(`[AuditLogs] migration verification failed (${found}/${ids.length}); logs kept in state.`);
    return;
  }
  const moved = new Set(ids);
  if (memStateDoc) {
    const remaining = (memStateDoc.data.auditLogs || []).filter((l: any) => !l?.id || !moved.has(String(l.id)));
    memStateDoc = { ...memStateDoc, data: { ...memStateDoc.data, auditLogs: remaining } };
    if (rawMongoDb) scheduleAtlasStateFlush(rawMongoDb.collection("pms_app_state"));
  }
  console.log(`📦 Moved ${moved.size} audit logs from FULL_PMS_BACKUP to audit_logs (snapshot ${snapshotId}).`);
}

/**
 * Read-only warm-up of the GET /api/db/state path right after boot, so the first real request does not pay for
 * it: walks the in-memory state once for inline images (fills the clean-object cache, persists nothing) and runs
 * the all-hotels "latest audit logs" query once (connection + index pages).
 */
export async function warmStateReadPath(): Promise<void> {
  if (!memStateDoc) return;
  offloadDataUris(memStateDoc.data, new Set<string>());
  const db = await getMongoDatabase();
  await queryAuditLogs(db, { limit: 250 }, { withTotal: false });
}

/** Audit logs not yet written to the collection (only while a write is retrying), for read-your-writes. */
export function pendingStateAuditLogs(hotelId?: string): any[] {
  const logs: any[] = Array.isArray(memStateDoc?.data?.auditLogs) ? memStateDoc!.data.auditLogs : [];
  return hotelId ? logs.filter((l) => l && (l.hotelId || "hotel-1") === hotelId) : logs.filter((l) => l && l.id);
}

// Multi-process safety: if ANOTHER server process (e.g. a local dev server or a second VPS worker)
// wrote a newer FULL_PMS_BACKUP to Atlas, reload it in the background without blocking incoming reads.
export let memStateLastRemoteCheckMs = 0;
export let remoteFreshnessCheckRunning = false;
export async function refreshMemStateIfRemoteNewer(rawCol: any) {
  if (!memStateDoc || IS_LOCAL_READONLY_SANDBOX) return;
  if (atlasFlushPending || atlasFlushRunning || activeStateWrites > 0 || remoteFreshnessCheckRunning) return;
  const nowMs = Date.now();
  if (nowMs - memStateLastRemoteCheckMs < 15000) return;
  memStateLastRemoteCheckMs = nowMs;
  remoteFreshnessCheckRunning = true;
  try {
    const head: any = await loadStateHead(rawCol);
    if (atlasFlushPending || atlasFlushRunning || activeStateWrites > 0 || !memStateDoc) return;
    const remoteTs = String(head?.updatedAt || "");
    const remoteRev = getStateRevision(head?.data);
    const localRev = getStateRevision(memStateDoc.data);
    const isRemoteNewer =
      remoteRev > localRev ||
      (remoteRev === localRev && Boolean(remoteTs) && remoteTs > String(memStateDoc.updatedAt || ""));
    if (!isRemoteNewer) return;
    const full: any = await loadStateDocument(rawCol);
    if (
      full?.data &&
      !atlasFlushPending &&
      !atlasFlushRunning &&
      activeStateWrites === 0 &&
      memStateDoc
    ) {
      const fullRev = getStateRevision(full.data);
      const curLocalRev = getStateRevision(memStateDoc.data);
      if (
        fullRev > curLocalRev ||
        (fullRev === curLocalRev && String(full.updatedAt || "") > String(memStateDoc.updatedAt || ""))
      ) {
        memStateDoc = {
          _id: "FULL_PMS_BACKUP",
          data: full.data,
          updatedAt: full.updatedAt,
        };
        console.log(`🔄 Reloaded newer pms_app_state from Atlas (remote rev ${fullRev}, updatedAt ${remoteTs}).`);
      }
    }
  } catch (err: any) {
    console.warn("⚠️ Remote freshness check skipped:", err?.message || err);
  } finally {
    remoteFreshnessCheckRunning = false;
  }
}

export async function ensureMemStateLoaded(rawCol: any) {
  if (memStateDoc) {
    // Run remote multi-process freshness check asynchronously so GET/POST paths never stall on Atlas
    void refreshMemStateIfRemoteNewer(rawCol);
    return {
      _id: "FULL_PMS_BACKUP",
      data: { ...memStateDoc.data },
      updatedAt: memStateDoc.updatedAt,
    };
  }
  if (!memStateLoadPromise) {
    memStateLoadPromise = loadStateDocument(rawCol)
      .then((doc: any) => {
        if (doc && doc.data && !memStateDoc) {
          memStateDoc = {
            _id: "FULL_PMS_BACKUP",
            data: doc.data,
            updatedAt: doc.updatedAt || new Date().toISOString(),
          };
        }
        memStateLoadPromise = null;
        return memStateDoc;
      })
      .catch((err: any) => {
        memStateLoadPromise = null;
        throw err;
      });
  }
  const loaded = await memStateLoadPromise;
  if (!loaded) return null;
  return {
    _id: "FULL_PMS_BACKUP",
    data: { ...loaded.data },
    updatedAt: loaded.updatedAt,
  };
}

export function wrapDbWithStateCache(rawDb: Db): Db {
  const rawCollectionFn = rawDb.collection.bind(rawDb);
  let cachedStateColProxy: any = null;
  const sandboxCols = new Map<string, any>();

  const getSandboxCollection = (name: string) => {
    if (sandboxCols.has(name)) return sandboxCols.get(name);
    const docs: any[] = [];
    const indexDefs: Array<{ key: Record<string, number>; unique?: boolean; name: string }> = [
      { key: { _id: 1 }, name: "_id_" },
    ];
    const matchesFilter = (doc: any, filter: any): boolean => {
      if (!filter || typeof filter !== "object") return true;
      for (const [k, v] of Object.entries(filter)) {
        if (v && typeof v === "object" && "$regex" in (v as any)) {
          const re = new RegExp((v as any).$regex, (v as any).$options || "");
          if (!re.test(String(doc?.[k] ?? ""))) return false;
        } else if (v && typeof v === "object" && "$in" in (v as any)) {
          if (!Array.isArray((v as any).$in) || !(v as any).$in.includes(doc?.[k])) return false;
        } else if (doc?.[k] !== v) {
          return false;
        }
      }
      return true;
    };
    const assertUnique = (candidate: any, excludeIdx = -1) => {
      for (const idx of indexDefs) {
        if (!idx.unique) continue;
        const fields = Object.keys(idx.key);
        const dup = docs.some((d, i) => {
          if (i === excludeIdx) return false;
          return fields.every((f) => d?.[f] === candidate?.[f]);
        });
        if (dup) {
          const err: any = new Error(`E11000 duplicate key error on sandbox ${name}.${idx.name}`);
          err.code = 11000;
          throw err;
        }
      }
    };
    const applyUpdate = (doc: any, update: any, isInsert: boolean) => {
      if (isInsert && update?.$setOnInsert) Object.assign(doc, update.$setOnInsert);
      if (update?.$set) Object.assign(doc, update.$set);
      if (update?.$max) {
        for (const [k, v] of Object.entries(update.$max)) {
          const cur = Number(doc[k]);
          if (!Number.isFinite(cur) || Number(v) > cur) doc[k] = v;
        }
      }
      if (update?.$inc) {
        for (const [k, v] of Object.entries(update.$inc)) {
          doc[k] = (Number(doc[k]) || 0) + Number(v || 0);
        }
      }
    };
    const col: any = {
      async createIndex(key: Record<string, number>, opts?: any) {
        const idxName = opts?.name || Object.keys(key).join("_");
        if (!indexDefs.some((x) => x.name === idxName)) {
          indexDefs.push({ key, unique: Boolean(opts?.unique), name: idxName });
        }
        return idxName;
      },
      async indexes() {
        return indexDefs.map((x) => ({ v: 2, ...x }));
      },
      async findOne(filter?: any) {
        const found = docs.find((d) => matchesFilter(d, filter));
        return found ? { ...found } : null;
      },
      find(filter?: any) {
        let list = docs.filter((d) => matchesFilter(d, filter)).map((d) => ({ ...d }));
        const cursor: any = {
          sort() { return cursor; },
          limit(n: number) { list = list.slice(0, n); return cursor; },
          async toArray() { return list; },
        };
        return cursor;
      },
      async insertOne(doc: any) {
        const copy = { _id: doc._id ?? `sb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...doc };
        assertUnique(copy);
        docs.push(copy);
        return { acknowledged: true, insertedId: copy._id };
      },
      async insertMany(arr: any[]) {
        for (const d of arr || []) await col.insertOne(d);
        return { acknowledged: true, insertedCount: (arr || []).length };
      },
      async updateOne(filter: any, update: any, opts?: any) {
        const idx = docs.findIndex((d) => matchesFilter(d, filter));
        if (idx >= 0) {
          const next = { ...docs[idx] };
          applyUpdate(next, update, false);
          assertUnique(next, idx);
          docs[idx] = next;
          return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
        }
        if (opts?.upsert) {
          const created: any = { ...(filter || {}) };
          applyUpdate(created, update, true);
          assertUnique(created);
          docs.push(created);
          return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
        }
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      },
      async findOneAndUpdate(filter: any, update: any, opts?: any) {
        const idx = docs.findIndex((d) => matchesFilter(d, filter));
        if (idx >= 0) {
          const next = { ...docs[idx] };
          applyUpdate(next, update, false);
          assertUnique(next, idx);
          docs[idx] = next;
          return { ...next };
        }
        if (opts?.upsert) {
          const created: any = { ...(filter || {}) };
          applyUpdate(created, update, true);
          assertUnique(created);
          docs.push(created);
          return { ...created };
        }
        return null;
      },
      async replaceOne(filter: any, replacement: any, opts?: any) {
        const idx = docs.findIndex((d) => matchesFilter(d, filter));
        if (idx >= 0) {
          docs[idx] = { ...replacement };
          return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
        }
        if (opts?.upsert) {
          docs.push({ ...replacement });
          return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
        }
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
      },
      async deleteOne(filter: any) {
        const idx = docs.findIndex((d) => matchesFilter(d, filter));
        if (idx >= 0) { docs.splice(idx, 1); return { acknowledged: true, deletedCount: 1 }; }
        return { acknowledged: true, deletedCount: 0 };
      },
      async deleteMany(filter: any) {
        let count = 0;
        for (let i = docs.length - 1; i >= 0; i--) {
          if (matchesFilter(docs[i], filter)) { docs.splice(i, 1); count++; }
        }
        return { acknowledged: true, deletedCount: count };
      },
      async bulkWrite(ops: any[]) {
        for (const op of ops || []) {
          if (op.replaceOne) await col.replaceOne(op.replaceOne.filter, op.replaceOne.replacement, op.replaceOne);
          else if (op.updateOne) await col.updateOne(op.updateOne.filter, op.updateOne.update, op.updateOne);
          else if (op.insertOne) await col.insertOne(op.insertOne.document);
          else if (op.deleteOne) await col.deleteOne(op.deleteOne.filter);
        }
        return { ok: 1 };
      },
      async countDocuments(filter?: any) {
        return docs.filter((d) => matchesFilter(d, filter)).length;
      },
    };
    sandboxCols.set(name, col);
    return col;
  };

  return new Proxy(rawDb, {
    get(target, prop, receiver) {
      if (prop === "collection") {
        return (name: string, options?: any) => {
          const rawCol = rawCollectionFn(name, options);
          if (name !== "pms_app_state") {
            return IS_LOCAL_READONLY_SANDBOX ? getSandboxCollection(name) : rawCol;
          }
          if (!cachedStateColProxy) {
            cachedStateColProxy = new Proxy(rawCol, {
              get(colTarget, colProp) {
                if (colProp === "findOne") {
                  return async (filter?: any, findOpts?: any) => {
                    if (!filter || !filter._id || filter._id === "FULL_PMS_BACKUP") {
                      return ensureMemStateLoaded(colTarget);
                    }
                    return (colTarget as any).findOne(filter, findOpts);
                  };
                }
                if (colProp === "replaceOne") {
                  return async (filter: any, replacement: any, repOpts?: any) => {
                    if (filter && filter._id === "FULL_PMS_BACKUP" && replacement) {
                      const updatedAt = replacement.updatedAt || new Date().toISOString();
                      memStateDoc = {
                        _id: "FULL_PMS_BACKUP",
                        data: replacement.data ? { ...replacement.data } : {},
                        updatedAt,
                      };
                      scheduleAtlasStateFlush(colTarget);
                      return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
                    }
                    return (colTarget as any).replaceOne(filter, replacement, repOpts);
                  };
                }
                if (colProp === "updateOne") {
                  return async (filter: any, update: any, updOpts?: any) => {
                    if (filter && filter._id === "FULL_PMS_BACKUP" && update?.$set) {
                      const existing = await ensureMemStateLoaded(colTarget);
                      const baseData = existing?.data ? { ...existing.data } : {};
                      const setObj = update.$set;
                      const nextData = setObj.data ? { ...setObj.data } : baseData;
                      for (const [k, v] of Object.entries(setObj)) {
                        if (k.startsWith("data.")) {
                          const subKey = k.slice(5);
                          if (subKey) nextData[subKey] = v;
                        }
                      }
                      const updatedAt = setObj.updatedAt || new Date().toISOString();
                      memStateDoc = {
                        _id: "FULL_PMS_BACKUP",
                        data: nextData,
                        updatedAt,
                      };
                      scheduleAtlasStateFlush(colTarget);
                      return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
                    }
                    return (colTarget as any).updateOne(filter, update, updOpts);
                  };
                }
                const val = (colTarget as any)[colProp];
                return typeof val === "function" ? val.bind(colTarget) : val;
              },
            });
          }
          return cachedStateColProxy;
        };
      }
      const val = (target as any)[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
}

export function extractDbName(uri: string): string {
  try {
    const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/i);
    if (match && match[1] && match[1].trim()) {
      return decodeURIComponent(match[1].trim());
    }
  } catch {}
  return "hotel";
}

// [v2] Concurrent first callers share one connect instead of each opening (and leaking) a client.
let mongoConnecting: Promise<Db> | null = null;

export async function getMongoDatabase(customUri?: string): Promise<Db> {
  if (!customUri && !mongoDb && mongoConnecting) return mongoConnecting;
  const p = connectMongoDatabase(customUri);
  if (!customUri) {
    mongoConnecting = p;
    p.finally(() => {
      if (mongoConnecting === p) mongoConnecting = null;
    }).catch(() => {});
  }
  return p;
}

async function connectMongoDatabase(customUri?: string): Promise<Db> {
  if (platformEnv().stateStorage === "mysql" && !IS_LOCAL_READONLY_SANDBOX) {
    if (customUri) throw new Error("Switching the database at runtime is not available with MySQL storage.");
    return connectMySqlDatabase();
  }
  const targetUri = (customUri || activeMongoUri).trim();
  if (!targetUri) {
    throw new Error("MongoDB Atlas URI is not configured.");
  }

  if (mongoClient && mongoDb && targetUri === activeMongoUri && !customUri) {
    return mongoDb;
  }

  if (customUri && customUri !== activeMongoUri) {
    if (mongoClient) {
      try {
        await mongoClient.close();
      } catch {}
    }
    activeMongoUri = targetUri;
    memStateDoc = null;
    memStateLoadPromise = null;
  }

  try {
    // [v2] Bounded pool, timeouts, retryable reads/writes, slow-query + pool monitoring (db/mongo.ts).
    const client = new MongoClient(targetUri, mongoClientOptions(platformEnv().mongo));
    attachMongoMonitoring(client, { slowQueryMs: platformEnv().slowQueryMs });
    await client.connect();
    const dbName = extractDbName(targetUri);
    const raw = client.db(dbName);
    try {
      await initStateStorage(raw, client);
    } catch (storageErr) {
      await client.close().catch(() => {});
      throw storageErr;
    }
    rawMongoDb = raw;
    const db = wrapDbWithStateCache(rawMongoDb);

    mongoClient = client;
    mongoDb = db;
    activeMongoUri = targetUri;
    return db;
  } catch (err: any) {
    if ((err as any)?.code === "storage_mode_mismatch") throw err;
    if (DIRECT_REPLICA_MONGODB_URI && targetUri.startsWith("mongodb+srv://")) {
      const fallbackClient = new MongoClient(DIRECT_REPLICA_MONGODB_URI, mongoClientOptions(platformEnv().mongo));
      attachMongoMonitoring(fallbackClient, { slowQueryMs: platformEnv().slowQueryMs });
      await fallbackClient.connect();
      const dbName = extractDbName(DIRECT_REPLICA_MONGODB_URI);
      const fallbackRaw = fallbackClient.db(dbName);
      try {
        await initStateStorage(fallbackRaw, fallbackClient);
      } catch (storageErr) {
        await fallbackClient.close().catch(() => {});
        throw storageErr;
      }
      rawMongoDb = fallbackRaw;
      const db = wrapDbWithStateCache(rawMongoDb);
      mongoClient = fallbackClient;
      mongoDb = db;
      activeMongoUri = DIRECT_REPLICA_MONGODB_URI;
      return db;
    }
    throw err;
  }
}

export let auditSeqCounter = 0;
export function generateServerAuditId(prefix = "AUD"): string {
  auditSeqCounter = (auditSeqCounter + 1) % 1_000_000;
  return `${prefix}-${Date.now()}-${String(auditSeqCounter).padStart(4, "0")}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

// Async mutex to serialize state & audit log writes so rapid concurrent events never overwrite each other
export let stateWriteChain: Promise<any> = Promise.resolve();
export function withStateWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  activeStateWrites += 1;
  // [perf] queue depth when this write arrived, how long it waited for the lock, how long it held it
  metrics.recordTiming("stateLock.depthAtEnqueue", activeStateWrites);
  const enqueuedAt = performance.now();
  const run = async () => {
    const startedAt = performance.now();
    metrics.recordTiming("stateLock.queueWaitMs", startedAt - enqueuedAt);
    try {
      await syncCollectionMemStateBeforeWrite();
      metrics.recordTiming("stateLock.preSyncMs", performance.now() - startedAt);
      return await fn();
    } finally {
      metrics.recordTiming("stateLock.holdMs", performance.now() - startedAt);
      activeStateWrites = Math.max(0, activeStateWrites - 1);
    }
  };
  const next = stateWriteChain.then(run, run);
  stateWriteChain = next.catch(() => {});
  return next;
}

export function sanitizeAuditText(raw: string): string {
  if (!raw) return "";
  return String(raw)
    .replace(/ds_sess_[a-zA-Z0-9_]+/g, "[REDACTED_TOKEN]")
    .replace(/(password|ownerPassword|smtp_pass|secret|apiKey)\s*[:=]\s*["']?[^\s,"']+["']?/gi, "$1=[REDACTED]")
    .trim();
}

export function normalizeAuditTimestampIso(raw?: string): string {
  if (!raw || typeof raw !== "string") return new Date().toISOString();
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();
  // Already ISO 8601
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  }
  // SQL-style YYYY-MM-DD HH:mm(:ss)
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const isoCandidate = trimmed.replace(/\s+/, "T") + (trimmed.length === 16 ? ":00.000Z" : ".000Z");
    const parsed = new Date(isoCandidate);
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const fallback = new Date(trimmed);
  if (!isNaN(fallback.getTime())) return fallback.toISOString();
  return new Date().toISOString();
}

export function isGenericActorLabel(label?: string): boolean {
  if (!label) return true;
  const norm = String(label).trim().toLowerCase();
  return (
    !norm ||
    norm === "admin team" ||
    norm === "owner team" ||
    norm === "receptionist team" ||
    norm === "manager team" ||
    norm === "accountant team" ||
    norm === "housekeeping team" ||
    norm === "superadmin team" ||
    norm === "staff" ||
    norm === "system" ||
    norm === "admin" ||
    norm === "owner" ||
    norm === "receptionist"
  );
}

export let cachedExistingColNames: Set<string> | null = null;

export async function ensureExistingColNames(db: Db): Promise<Set<string>> {
  if (!cachedExistingColNames) {
    const existingCols = await db.listCollections().toArray();
    cachedExistingColNames = new Set(existingCols.map((c) => c.name));
  }
  return cachedExistingColNames;
}

export async function syncAuditLogsAppendOnly(
  db: Db,
  items: any[],
  existingNames?: Set<string>
) {
  try {
    if (!Array.isArray(items) || items.length === 0) {
      // NEVER delete audit_logs when incoming array is empty
      return;
    }
    const names = existingNames || (await ensureExistingColNames(db));
    if (!names.has("audit_logs")) {
      const created = await db
        .createCollection("audit_logs")
        .then(() => true)
        .catch(() => false);
      if (!created) return;
      names.add("audit_logs");
    }
    const col = db.collection("audit_logs");
    const validItems = items.filter((item) => item && item.id);
    if (validItems.length === 0) return;

    // Strictly append-only: $setOnInsert inserts new audit log IDs and NEVER modifies or deletes existing documents
    const nowIso = new Date().toISOString();
    const ops = validItems.map((item) => ({
      updateOne: {
        filter: { _id: item.id as any },
        update: {
          $setOnInsert: {
            ...item,
            _id: item.id,
            persistedAt: item.persistedAt || nowIso,
          },
        },
        upsert: true,
      },
    }));
    if (ops.length > 0) {
      await col.bulkWrite(ops, { ordered: false });
    }
  } catch (err) {
    console.warn("Warning syncing append-only audit_logs collection:", err);
  }
}

export function recordTouched(prev: any, next: any): boolean {
  if (prev === next) return false;
  if (!prev) return true;
  return (
    prev.updatedAt !== next.updatedAt ||
    prev._version !== next._version ||
    prev.status !== next.status ||
    prev.currentGuest !== next.currentGuest ||
    prev.currentStock !== next.currentStock ||
    prev.pendingAmount !== next.pendingAmount ||
    prev.invoiceNumber !== next.invoiceNumber ||
    prev.totalAmount !== next.totalAmount ||
    prev.roomNumber !== next.roomNumber ||
    prev.dueAmount !== next.dueAmount ||
    prev.isSuperseded !== next.isSuperseded ||
    prev.invoiceStatus !== next.invoiceStatus ||
    prev.amountPaid !== next.amountPaid ||
    prev.paidAmount !== next.paidAmount ||
    prev.advanceAmount !== next.advanceAmount ||
    prev.isPaid !== next.isPaid ||
    prev.paymentStatus !== next.paymentStatus ||
    prev.cleaningStatus !== next.cleaningStatus ||
    prev.checkedOutDateTime !== next.checkedOutDateTime ||
    prev.isCompleted !== next.isCompleted ||
    (Array.isArray(prev.payments) ? prev.payments.length : 0) !== (Array.isArray(next.payments) ? next.payments.length : 0) ||
    (Array.isArray(prev.paymentHistory) ? prev.paymentHistory.length : 0) !== (Array.isArray(next.paymentHistory) ? next.paymentHistory.length : 0)
  );
}

export function diffCollectionRecords(prevItems: any[], nextItems: any[]): { upserts: any[]; removedIds: any[] } {
  const prevById = new Map<string, any>();
  for (const item of prevItems) {
    if (item && item.id != null) prevById.set(String(item.id), item);
  }
  const upserts: any[] = [];
  const nextIds = new Set<string>();
  for (const item of nextItems) {
    if (!item || item.id == null) continue;
    const id = String(item.id);
    nextIds.add(id);
    const prev = prevById.get(id);
    if (!prev || recordTouched(prev, item)) upserts.push(item);
  }
  const removedIds: any[] = [];
  for (const id of prevById.keys()) {
    if (!nextIds.has(id)) removedIds.push(id);
  }
  return { upserts, removedIds };
}

function isMySqlMirrorDisabled(db: unknown): boolean {
  return stateStorageMode() === "mysql" || Boolean(db && (db as any).isMySqlDocDb === true);
}

export async function syncTouchedCollectionDocs(
  db: Db,
  collectionName: string,
  upserts: any[],
  removedIds: any[],
  existingNames?: Set<string>
) {
  if (!upserts.length && !removedIds.length) return;
  if (collectionName === "audit_logs") {
    return syncAuditLogsAppendOnly(db, upserts, existingNames);
  }
  if (isMySqlMirrorDisabled(db)) {
    return;
  }
  try {
    const names = existingNames || (await ensureExistingColNames(db));
    if (!names.has(collectionName)) {
      const created = await db.createCollection(collectionName).then(() => true).catch(() => false);
      if (!created) return;
      names.add(collectionName);
    }
    const col = db.collection(collectionName);
    const validItems = upserts.filter((item) => item && item.id);
    if (validItems.length > 0) {
      const nowIso = new Date().toISOString();
      await col.bulkWrite(
        validItems.map((item) => ({
          replaceOne: {
            filter: { _id: item.id as any },
            replacement: { ...item, _id: item.id, updatedAt: item.updatedAt || nowIso },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    }
    if (removedIds.length > 0) {
      await col.deleteMany({ _id: { $in: removedIds } });
    }
  } catch (err) {
    console.warn(`Warning syncing touched docs in ${collectionName}:`, err);
  }
}

export async function syncCollectionDocs(
  db: Db,
  collectionName: string,
  items: any[],
  existingNames?: Set<string>
) {
  if (collectionName === "audit_logs") {
    return syncAuditLogsAppendOnly(db, items, existingNames);
  }
  if (isMySqlMirrorDisabled(db)) {
    return;
  }
  try {
    if (!Array.isArray(items)) return;
    const names = existingNames || (await ensureExistingColNames(db));
    if (!names.has(collectionName)) {
      const created = await db
        .createCollection(collectionName)
        .then(() => true)
        .catch(() => false);
      if (!created) return;
      names.add(collectionName);
    }
    const col = db.collection(collectionName);
    const validItems = items.filter((item) => item && item.id);
    const validIds = validItems.map((item) => item.id as any);

    if (validIds.length === 0) {
      await col.deleteMany({});
      return;
    }

    const ops = validItems.map((item) => ({
      replaceOne: {
        filter: { _id: item.id as any },
        replacement: { ...item, _id: item.id, updatedAt: new Date().toISOString() },
        upsert: true,
      },
    }));
    if (ops.length > 0) {
      await col.bulkWrite(ops, { ordered: false });
    }
    // Delete removed records ONLY AFTER bulkWrite upserts succeed (prevents loss on write error)
    await col.deleteMany({ _id: { $nin: validIds } });
  } catch (err) {
    console.warn(`Warning syncing collection ${collectionName}:`, err);
  }
}

export const DATA_KEY_TO_COLLECTION: Array<[string, string]> = [
  ["hotels", "hotels"],
  ["packages", "packages"],
  ["customPages", "custom_pages"],
  ["rooms", "rooms"],
  ["bookings", "bookings"],
  ["checkins", "checkins"],
  ["invoices", "invoices"],
  ["expenses", "expenses"],
  ["handovers", "handovers"],
  ["policies", "policies"],
  ["staff", "staff"],
  ["auditLogs", "audit_logs"],
  ["inventoryProducts", "inventory_products"],
  ["inventoryCategories", "inventory_categories"],
  ["inventorySuppliers", "inventory_suppliers"],
  ["inventoryPurchases", "inventory_purchases"],
  ["inventoryStockMovements", "inventory_stock_movements"],
  ["posItems", "pos_items"],
  ["posCategories", "pos_categories"],
  ["posTables", "pos_tables"],
  ["posCoupons", "pos_coupons"],
  ["posOrders", "pos_orders"],
  ["vouchers", "finance_vouchers"],
  ["vendors", "vendors"],
  ["laundryItems", "laundry_items"],
  ["laundryOrders", "laundry_orders"],
  ["cleaningLogs", "cleaning_logs"],
  ["notifications", "notifications"],
  ["ownerPayments", "owner_payments"],
  ["reimbursements", "reimbursements"],
  ["dailyClosings", "daily_closings"],
  ["pettyCash", "petty_cash"],
  ["cashBankAccounts", "cash_bank_accounts"],
  ["waterBottles", "water_bottles"],
  ["roomVerifications", "room_verifications"],
  ["lostAndFoundItems", "lost_and_found"],
  ["rolePermissions", "role_permissions"],
  ["overrideLogs", "override_logs"],
  ["recurringExpenses", "recurring_expenses"],
  ["expenseCategories", "expense_categories"],
  ["assetGroups", "asset_groups"],
  ["roomBlocks", "room_blocks"],
  ["priceHistory", "price_history"],
  ["otaChannels", "ota_channels"],
  ["otaRoomMappings", "ota_room_mappings"],
  ["otaRateRules", "ota_rate_rules"],
  ["otaInventoryAllocations", "ota_inventory_allocations"],
  ["otaSettlements", "ota_settlements"],
  ["otaSyncLogs", "ota_sync_logs"],
  ["vendorBills", "vendor_bills"],
  ["miscIncome", "misc_income"],
  ["travelAgents", "travel_agents"],
  ["agentCommissionPayments", "agent_commission_payments"],
  ["posAdvanceBookings", "pos_advance_bookings"],
  ["leaveRequests", "staff_leaves"],
];

export const TENANT_SCOPED_STATE_KEYS: string[] = [
  "rooms",
  "bookings",
  "checkins",
  "invoices",
  "expenses",
  "handovers",
  "policies",
  "staff",
  "waterBottles",
  "roomVerifications",
  "rolePermissions",
  "inventoryProducts",
  "inventoryCategories",
  "inventorySuppliers",
  "inventoryPurchases",
  "inventoryStockMovements",
  "posItems",
  "posCategories",
  "posTables",
  "posCoupons",
  "posOrders",
  "pettyCash",
  "cashBankAccounts",
  "vouchers",
  "vendors",
  "ownerPayments",
  "reimbursements",
  "dailyClosings",
  "recurringExpenses",
  "expenseCategories",
  "laundryItems",
  "laundryOrders",
  "lostAndFoundItems",
  "cleaningLogs",
  "overrideLogs",
  "assetGroups",
  "roomBlocks",
  "priceHistory",
  "otaChannels",
  "otaRoomMappings",
  "otaRateRules",
  "otaInventoryAllocations",
  "otaSettlements",
  "otaSyncLogs",
  "vendorBills",
  "miscIncome",
  "travelAgents",
  "agentCommissionPayments",
  "posAdvanceBookings",
  "leaveRequests",
];

/**
 * Per-hotel state lists that are not part of the tenant sync merge above (no client syncs them through
 * /api/db/sync) but still belong to one hotel: a hotel login must never read or overwrite another hotel's.
 */
// platformCoupons: SuperAdmin subscription coupons. They carry no hotelId, so a hotel login gets none of them.
export const TENANT_PRIVATE_EXTRA_STATE_KEYS: string[] = ["taxSettings", "lostAndFound", "platformCoupons"];

// AES-256-GCM Encryption at rest for OTA API Keys & Secrets
export const OTA_ENCRYPTION_KEY = crypto.scryptSync(
  process.env.OTA_VAULT_SECRET || "DirectStay_PMS_OTA_Vault_Master_Key_2026_v1",
  "directstay_ota_salt_v1",
  32
);

export function encryptOtaCredential(plainText?: string): string {
  if (!plainText || !plainText.trim()) return "";
  try {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", OTA_ENCRYPTION_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(plainText.trim(), "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `enc_v1:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
  } catch {
    return "";
  }
}

export function decryptOtaCredential(cipherText?: string): string {
  if (!cipherText || typeof cipherText !== "string") return "";
  if (!cipherText.startsWith("enc_v1:")) return cipherText;
  try {
    const parts = cipherText.split(":");
    if (parts.length !== 4) return "";
    const iv = Buffer.from(parts[1], "hex");
    const authTag = Buffer.from(parts[2], "hex");
    const encrypted = Buffer.from(parts[3], "hex");
    const decipher = crypto.createDecipheriv("aes-256-gcm", OTA_ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function maskOtaCredential(rawKey?: string): string {
  if (!rawKey || !rawKey.trim()) return "Not Configured";
  const clean = rawKey.trim();
  if (clean.length <= 8) return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  return `${clean.slice(0, 6)}••••••••${clean.slice(-4)}`;
}

export function sanitizeOtaChannelForResponse(ch: any): any {
  if (!ch || typeof ch !== "object") return ch;
  const plainKey = decryptOtaCredential(ch.encryptedApiKey || ch.apiKey || "");
  const plainSecret = decryptOtaCredential(ch.encryptedApiSecret || ch.apiSecret || "");
  const { apiKey, apiSecret, encryptedApiKey, encryptedApiSecret, ...safe } = ch;
  return {
    ...safe,
    maskedApiKey: plainKey ? maskOtaCredential(plainKey) : ch.maskedApiKey || "Not Configured",
    hasSavedSecret: Boolean(plainSecret || ch.hasSavedSecret),
  };
}

export const GATEWAY_SECRET_KEYS = new Set([
  "payusalt",
  "payukey",
  "razorpaykeysecret",
  "razorpaysecret",
  "keysecret",
  "apisecret",
  "secretkey",
  "webhooksecret",
  "merchantsalt",
  "salt",
  "clientsecret",
  "privatekey",
  "stripesecretkey",
  "cashfreesecret",
  "phonepesaltkey",
]);

export function isGatewaySecretField(key: string): boolean {
  const lower = String(key || "").trim().toLowerCase();
  return GATEWAY_SECRET_KEYS.has(lower);
}

export function stripGatewaySecretsFromRecord(rec: any): any {
  if (!rec || typeof rec !== "object") return rec;
  if (Array.isArray(rec)) return rec.map(stripGatewaySecretsFromRecord);
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (isGatewaySecretField(k)) {
      if (v && String(v).trim() && String(v) !== "[REDACTED]") {
        const lower = k.toLowerCase();
        if (lower === "payukey") out.hasPayuKey = true;
        else if (lower === "payusalt") out.hasPayuSalt = true;
        else out.hasGatewaySecret = true;
      }
      continue;
    }
    if (v && typeof v === "object") {
      out[k] = stripGatewaySecretsFromRecord(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function preserveGatewaySecretsFromPrev(prevObj: any, nextObj: any): any {
  if (!nextObj || typeof nextObj !== "object") return nextObj;
  if (!prevObj || typeof prevObj !== "object") return nextObj;
  if (Array.isArray(nextObj) && Array.isArray(prevObj)) {
    const prevById = new Map<string, any>();
    for (const item of prevObj) {
      if (item && item.id) prevById.set(String(item.id), item);
    }
    return nextObj.map((item, idx) => {
      const matchedPrev =
        (item && item.id && prevById.get(String(item.id))) ||
        (prevObj[idx] && typeof prevObj[idx] === "object" ? prevObj[idx] : null);
      return matchedPrev ? preserveGatewaySecretsFromPrev(matchedPrev, item) : item;
    });
  }
  const merged: Record<string, any> = { ...nextObj };
  for (const [k, prevVal] of Object.entries(prevObj)) {
    if (isGatewaySecretField(k)) {
      const incoming = merged[k];
      if ((!incoming || String(incoming).trim() === "" || incoming === "[REDACTED]") && prevVal) {
        merged[k] = prevVal;
      }
    } else if (prevVal && typeof prevVal === "object" && merged[k] && typeof merged[k] === "object") {
      merged[k] = preserveGatewaySecretsFromPrev(prevVal, merged[k]);
    }
  }
  delete merged.hasPayuKey;
  delete merged.hasPayuSalt;
  delete merged.hasGatewaySecret;
  return merged;
}

export function sanitizeSystemWebsiteForResponse(site: any): any {
  if (!site || typeof site !== "object") return site;
  const copy = { ...site };
  if (copy.paymentSettings && typeof copy.paymentSettings === "object") {
    copy.paymentSettings = stripGatewaySecretsFromRecord(copy.paymentSettings);
  }
  if (copy.paymentGateway && typeof copy.paymentGateway === "object") {
    copy.paymentGateway = stripGatewaySecretsFromRecord(copy.paymentGateway);
  }
  return copy;
}

export function sanitizeHotelForResponse(hotel: any): any {
  if (!hotel || typeof hotel !== "object") return hotel;
  const { password, ownerPassword, ...rawRest } = hotel;
  const rest = { ...rawRest };
  if (rest.emailSettings && typeof rest.emailSettings === "object") {
    const { pass, ...safeEmail } = rest.emailSettings;
    rest.emailSettings = safeEmail;
  }
  if (Array.isArray(rest.paymentModes)) {
    rest.paymentModes = rest.paymentModes.map((m: any) => stripGatewaySecretsFromRecord(m));
  }
  if (rest.paymentGateway && typeof rest.paymentGateway === "object") {
    rest.paymentGateway = stripGatewaySecretsFromRecord(rest.paymentGateway);
  }
  if (rest.gatewaySettings && typeof rest.gatewaySettings === "object") {
    rest.gatewaySettings = stripGatewaySecretsFromRecord(rest.gatewaySettings);
  }
  for (const k of Object.keys(rest)) {
    if (isGatewaySecretField(k)) {
      delete rest[k];
    }
  }
  return rest;
}

/** Minimal hotel projection for /api/auth/login, blocked-account screens, and /api/public/hotel-status. */
export function sanitizeHotelForLoginResponse(hotel: any): any {
  if (!hotel || typeof hotel !== "object") return null;
  const out: Record<string, any> = {
    id: hotel.id,
    name: hotel.name,
    status: hotel.status || "Approved",
    subscriptionPlan: hotel.subscriptionPlan,
    subscriptionStatus: hotel.subscriptionStatus,
    subscriptionStartDate: hotel.subscriptionStartDate,
    subscriptionEndDate: hotel.subscriptionEndDate,
    trialStartDate: hotel.trialStartDate,
    packageId: hotel.packageId,
    roomTierLimit: hotel.roomTierLimit,
    logoUrl: hotel.logoUrl || "",
  };
  if (hotel.hotelName) out.hotelName = hotel.hotelName;
  if (hotel.city) out.city = hotel.city;
  if (hotel.ownerName) out.ownerName = hotel.ownerName;
  if (hotel.username) out.username = hotel.username;
  if (hotel.renewalRequest && typeof hotel.renewalRequest === "object") {
    out.renewalRequest = {
      status: hotel.renewalRequest.status,
      requestedPackageId: hotel.renewalRequest.requestedPackageId,
      requestedPackageName: hotel.renewalRequest.requestedPackageName,
      requestedPlan: hotel.renewalRequest.requestedPlan,
      requestedAmount: hotel.renewalRequest.requestedAmount,
      paymentMethod: hotel.renewalRequest.paymentMethod,
      transactionReference: hotel.renewalRequest.transactionReference,
      requestedAt: hotel.renewalRequest.requestedAt,
    };
  }
  return out;
}

/** Public guest-facing hotel projection for /api/public/hotel-booking (excludes customGuests, bank details & secrets). */
export function sanitizeHotelForPublicBooking(hotel: any): any {
  if (!hotel || typeof hotel !== "object") return null;
  return {
    id: hotel.id,
    name: hotel.name,
    address: hotel.address || "",
    city: hotel.city || "",
    phoneNumber: hotel.phoneNumber || "",
    whatsappNumber: hotel.whatsappNumber || "",
    emailAddress: hotel.emailAddress || "",
    website: hotel.website || "",
    logoUrl: hotel.logoUrl || "",
    gstNumber: hotel.gstNumber || "",
    isGstEnabled: hotel.isGstEnabled,
    defaultGstRate: hotel.defaultGstRate,
    foodGstRate: hotel.foodGstRate,
    roomRateIncludesGst: hotel.roomRateIncludesGst,
    checkInTime: hotel.checkInTime,
    checkOutTime: hotel.checkOutTime,
    currency: hotel.currency || "INR",
    status: hotel.status || "Approved",
  };
}

export function sanitizeStaffForResponse(staffItem: any): any {
  if (!staffItem || typeof staffItem !== "object") return staffItem;
  const { password, plainPassword, ...rest } = staffItem;
  return rest;
}

export let pendingDomainSyncKeys = new Set<string>();
export let pendingDomainSyncData: any = null;
export let pendingDomainSyncPrev: any = null;
export let domainSyncRunning = false;

export function scheduleDomainCollectionSync(db: Db, data: any, changedKeys?: Set<string>, previous?: any) {
  if (isMySqlMirrorDisabled(db)) {
    // Only audit_logs is still mirror-synced in MySQL mode (it is append-only / sole historical copy).
    if (changedKeys && changedKeys.size > 0 && !changedKeys.has("auditLogs")) return;
  }
  if (!pendingDomainSyncPrev && previous) {
    pendingDomainSyncPrev = previous;
  }
  pendingDomainSyncData = data;
  if (changedKeys && changedKeys.size > 0) {
    for (const k of changedKeys) pendingDomainSyncKeys.add(k);
  } else if (isMySqlMirrorDisabled(db)) {
    pendingDomainSyncKeys.add("auditLogs");
  } else {
    for (const [k] of DATA_KEY_TO_COLLECTION) pendingDomainSyncKeys.add(k);
  }
  if (domainSyncRunning) return;
  domainSyncRunning = true;
  setImmediate(async () => {
    while (pendingDomainSyncData && pendingDomainSyncKeys.size > 0) {
      const snapData = pendingDomainSyncData;
      const snapPrev = pendingDomainSyncPrev;
      const snapKeys = new Set(pendingDomainSyncKeys);
      pendingDomainSyncKeys.clear();
      pendingDomainSyncPrev = null;
      try {
        await syncAllDomainCollections(db, snapData, snapKeys, snapPrev || undefined);
      } catch (err: any) {
        console.warn("⚠️ Background domain collection sync warning:", err?.message || err);
      }
    }
    domainSyncRunning = false;
  });
}

export async function syncAllDomainCollections(db: Db, data: any, changedKeys?: Set<string>, previous?: any) {
  if (isMySqlMirrorDisabled(db)) {
    // All state entities live in authoritative MySQL `pms_*` tables and are queried via SQL repositories.
    // Only append-only `audit_logs` (whose historical rows exceed memStateDoc's 2,000-entry window) stays synced.
    if (changedKeys && changedKeys.size > 0 && !changedKeys.has("auditLogs")) return;
    const nextLogs = data?.auditLogs;
    if (!Array.isArray(nextLogs) || nextLogs.length === 0) return;
    const prevLogs = previous?.auditLogs;
    const toAppend = Array.isArray(prevLogs) ? diffCollectionRecords(prevLogs, nextLogs).upserts : nextLogs;
    if (toAppend.length > 0) {
      await syncAuditLogsAppendOnly(db, toAppend);
    }
    return;
  }

  const existingNames = await ensureExistingColNames(db);

  const pairsToSync =
    changedKeys && changedKeys.size > 0
      ? DATA_KEY_TO_COLLECTION.filter(([dataKey]) => changedKeys.has(dataKey))
      : DATA_KEY_TO_COLLECTION;

  await Promise.all(
    pairsToSync.map(async ([dataKey, colName]) => {
      const nextItems = data?.[dataKey];
      const prevItems = previous?.[dataKey];
      if (Array.isArray(nextItems) && Array.isArray(prevItems)) {
        const { upserts, removedIds } = diffCollectionRecords(prevItems, nextItems);
        return syncTouchedCollectionDocs(db, colName, upserts, removedIds, existingNames);
      }
      return syncCollectionDocs(db, colName, nextItems, existingNames);
    })
  );

  if ((!changedKeys || changedKeys.has("hotels")) && Array.isArray(data?.hotels) && data.hotels.length > 0) {
    const userDocs: any[] = [];
    for (const h of data.hotels) {
      if (!h || !h.id) continue;
      const hid = String(h.id);
      const hName = h.name || h.hotelName || "";
      userDocs.push(
        {
          id: `USR-ADMIN-${hid}`,
          username: h.username || "admin",
          email: h.emailAddress || h.email || "",
          phone: h.phoneNumber || "",
          role: "Admin",
          hotelId: hid,
          hotelName: hName,
          status: h.status || "Approved",
          password: h.password || "",
        },
        {
          id: `USR-OWNER-${hid}`,
          username: h.ownerUsername || `${h.username || "admin"}_owner`,
          email: h.emailAddress || h.email || "",
          phone: h.phoneNumber || "",
          role: "Owner",
          hotelId: hid,
          hotelName: hName,
          status: h.status || "Approved",
          password: h.ownerPassword || h.password || "",
        }
      );
    }
    await syncCollectionDocs(db, "user", userDocs, existingNames);
  }
}

export function maskMongoUri(uri: string): string {
  if (!uri) return "";
  return uri.replace(/:\/\/([^:]+):([^@]+)@/, "://***:***@");
}

// ---- interfaces that were declared inside startServer() and are shared with route modules

export interface PasswordResetOtpRecord {
    otp: string;
    expiresAt: number;
    attempts: number;
    accountType: "superadmin" | "hotel" | "staff";
    targetId: string;
    hotelId?: string;
    email: string;
    displayName: string;
    username: string;
  }

export interface SseClient {
    id: string;
    role: string;
    hotelId: string;
    username: string;
    res: express.Response;
  }

// ---- setters: ES modules cannot assign imported bindings, so route modules call these instead
export function setActiveMongoUri(value: typeof activeMongoUri): void {
  activeMongoUri = value;
}
export function setActiveStateWrites(value: typeof activeStateWrites): void {
  activeStateWrites = value;
}
export function setAtlasFlushPending(value: typeof atlasFlushPending): void {
  atlasFlushPending = value;
}
export function setAtlasFlushRunning(value: typeof atlasFlushRunning): void {
  atlasFlushRunning = value;
}
export function setAuditSeqCounter(value: typeof auditSeqCounter): void {
  auditSeqCounter = value;
}
export function setCachedExistingColNames(value: typeof cachedExistingColNames): void {
  cachedExistingColNames = value;
}
export function setDomainSyncRunning(value: typeof domainSyncRunning): void {
  domainSyncRunning = value;
}
export function setMemStateDoc(value: typeof memStateDoc): void {
  memStateDoc = value;
}
export function setMemStateLastRemoteCheckMs(value: typeof memStateLastRemoteCheckMs): void {
  memStateLastRemoteCheckMs = value;
}
export function setMemStateLoadPromise(value: typeof memStateLoadPromise): void {
  memStateLoadPromise = value;
}
export function setMongoClient(value: typeof mongoClient): void {
  mongoClient = value;
}
export function setMongoDb(value: typeof mongoDb): void {
  mongoDb = value;
}
export function setPendingDomainSyncData(value: typeof pendingDomainSyncData): void {
  pendingDomainSyncData = value;
}
export function setPendingDomainSyncKeys(value: typeof pendingDomainSyncKeys): void {
  pendingDomainSyncKeys = value;
}
export function setPendingDomainSyncPrev(value: typeof pendingDomainSyncPrev): void {
  pendingDomainSyncPrev = value;
}
export function setRawMongoDb(value: typeof rawMongoDb): void {
  rawMongoDb = value;
}
export function setRemoteFreshnessCheckRunning(value: typeof remoteFreshnessCheckRunning): void {
  remoteFreshnessCheckRunning = value;
}
export function setStateWriteChain(value: typeof stateWriteChain): void {
  stateWriteChain = value;
}
