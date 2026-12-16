import type { Db } from "mongodb";
import {
  InvoiceNumberSeries,
  InvoiceNumberingSettings,
  formatDynamicInvoiceNumber,
  resolveDynamicFinancialYear,
  getMaxSequenceForSeries,
} from "@directstay/shared/billing/invoiceNumbering";

export function createServerAllocators() {
  let grcRegistryIndexPromise: Promise<void> | null = null;
  const ensureGrcRegistryIndex = async (db: any): Promise<void> => {
    if (!grcRegistryIndexPromise) {
      grcRegistryIndexPromise = db
        .collection("grc_registry")
        .createIndex(
          { hotelId: 1, grcNumberUpper: 1 },
          { unique: true, name: "uniq_hotel_grc_number" }
        )
        .then(() => {})
        .catch((err: any) => {
          grcRegistryIndexPromise = null;
          throw err;
        });
    }
    return grcRegistryIndexPromise;
  };

  const resolveFinancialYearParts = (
    date: Date = new Date(),
    explicitFy?: string | null
  ): { fyLabel: string; fyShortYear: string } => {
    const rawFy = String(explicitFy || "").trim();
    if (rawFy) {
      const m4 = rawFy.match(/^(\d{4})-(\d{2})$/);
      if (m4) return { fyLabel: rawFy, fyShortYear: m4[1].slice(-2) };
      const m2 = rawFy.match(/^(\d{2})$/);
      if (m2) {
        const y4 = 2000 + Number(m2[1]);
        return { fyLabel: `${y4}-${String((y4 + 1) % 100).padStart(2, "0")}`, fyShortYear: m2[1] };
      }
      return { fyLabel: rawFy, fyShortYear: rawFy };
    }
    const y = date.getFullYear();
    const startYear = date.getMonth() >= 3 ? y : y - 1;
    const fyShortYear = String(startYear % 100).padStart(2, "0");
    const nextShort = String((startYear + 1) % 100).padStart(2, "0");
    return { fyLabel: `${startYear}-${nextShort}`, fyShortYear };
  };

  const parseGrcSeqNumber = (grc: unknown): number => {
    const s = String(grc || "").trim();
    if (!s) return 0;
    const slash = s.match(/\/(\d+)\/\d{2,4}(?:-\d{2})?$/);
    const tail = s.match(/(\d+)$/);
    const v = slash ? Number(slash[1]) : tail ? Number(tail[1]) : 0;
    return Number.isFinite(v) && v < 100000000 ? v : 0;
  };

  // Counters only ever grow ($max/$inc), so once this process has floored a counter to N, flooring it again to
  // <= N is a no-op round trip we can skip. Uniqueness is still enforced by the unique registry inserts below.
  const counterFloorCache = new Map<string, number>();
  // Highest invoice_registry sequence seen per series (refreshed from MongoDB on any number collision)
  const invoiceRegistryMaxCache = new Map<string, number>();

  const allocateAtomicGrcFromDb = async (
    db: any,
    opts: {
      hotelId: string;
      prefix?: string;
      financialYear?: string;
      yr2?: string;
      existingMaxSeq?: number;
      minSeq?: number;
      checkinId?: string | null;
      bookingId?: string | null;
      existingUsedSet?: Set<string>;
    }
  ): Promise<{ grcNumber: string; sequence: number; financialYear: string }> => {
    await ensureGrcRegistryIndex(db);
    const cleanPrefix = String(opts.prefix || "GRC").replace(/[-/\s]+$/, "") || "GRC";
    const fyParts = resolveFinancialYearParts(new Date(), opts.financialYear || opts.yr2);
    const fyLabel = fyParts.fyLabel;
    const yr2 = opts.yr2 ? String(opts.yr2) : fyParts.fyShortYear;
    const counterId = `${opts.hotelId}:GRC:${fyLabel}`;
    const floorSeq = Math.max(0, Number(opts.minSeq || 1) - 1, Number(opts.existingMaxSeq || 0));

    // Atomically floor counter at >= floorSeq without ever decreasing an active counter (skipped when this
    // process already floored it at least that high)
    if (floorSeq > (counterFloorCache.get(counterId) ?? -1)) {
      try {
        await db.collection("grc_counters").updateOne(
          { _id: counterId as any },
          {
            $max: { seq: floorSeq },
            $setOnInsert: {
              hotelId: opts.hotelId,
              prefix: cleanPrefix,
              financialYear: fyLabel,
              yr2,
              createdAt: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      } catch (upsertErr: any) {
        if (upsertErr?.code === 11000) {
          await db.collection("grc_counters").updateOne(
            { _id: counterId as any },
            { $max: { seq: floorSeq } }
          );
        } else {
          throw upsertErr;
        }
      }
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
    }
    let grcFloorRefreshed = false;

    for (let attempt = 0; attempt < 50; attempt++) {
      const updated = await db.collection("grc_counters").findOneAndUpdate(
        { _id: counterId as any },
        {
          $inc: { seq: 1 },
          $set: {
            hotelId: opts.hotelId,
            prefix: cleanPrefix,
            financialYear: fyLabel,
            yr2,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      const seqDoc = updated && typeof updated === "object" && "value" in updated ? (updated as any).value : updated;
      const seq = Number(seqDoc?.seq || floorSeq + 1);
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, seq));
      const candidate = `${cleanPrefix}/${seq}/${yr2}`;
      const upper = candidate.toUpperCase();

      // Server-side duplicate validation against historical records + active registry
      if (opts.existingUsedSet?.has(upper)) {
        continue;
      }

      try {
        await db.collection("grc_registry").insertOne({
          hotelId: opts.hotelId,
          grcNumber: candidate,
          grcNumberUpper: upper,
          financialYear: fyLabel,
          sequence: seq,
          checkinId: opts.checkinId || null,
          bookingId: opts.bookingId || null,
          createdAt: new Date().toISOString(),
        });
        opts.existingUsedSet?.add(upper);
        return { grcNumber: candidate, sequence: seq, financialYear: fyLabel };
      } catch (insErr: any) {
        if (insErr?.code === 11000) {
          // Another concurrent request or historical record claimed this exact GRC — advance atomically
          opts.existingUsedSet?.add(upper);
          if (!grcFloorRefreshed && floorSeq > seq) {
            // The counter is behind our floor (e.g. counter doc was reset): re-apply the floor once, as the
            // uncached code did on every call.
            grcFloorRefreshed = true;
            await db.collection("grc_counters").updateOne({ _id: counterId as any }, { $max: { seq: floorSeq } });
            counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
          }
          continue;
        }
        throw insErr;
      }
    }
    throw new Error("Unable to allocate unique GRC number after 50 atomic attempts.");
  };

  // =========================================================================
  // DYNAMIC GST & NON-GST INVOICE NUMBERING (Atomic MongoDB Counters + Registry)
  // Independent per (hotelId, series: 'GST' | 'NON_GST', financialYear).
  // Concurrency-safe across simultaneous multi-staff billing; never reuses
  // cancelled/superseded numbers; never mutates historical invoices.
  // =========================================================================
  let invoiceRegistryIndexReady = false;
  const ensureInvoiceRegistryIndex = async (db: Db) => {
    if (invoiceRegistryIndexReady) return;
    try {
      await db
        .collection("invoice_registry")
        .createIndex({ hotelId: 1, invoiceNumberUpper: 1 }, { unique: true, name: "uniq_hotel_invoice_number" });
      await db
        .collection("invoice_registry")
        .createIndex({ hotelId: 1, series: 1, financialYear: 1 }, { name: "idx_hotel_series_fy" });
      invoiceRegistryIndexReady = true;
    } catch {
      // Ignore if index already exists with equivalent keys
      invoiceRegistryIndexReady = true;
    }
  };

  const getRegistryMaxSeqForSeries = async (
    db: Db,
    opts: {
      hotelId: string;
      series: InvoiceNumberSeries;
      prefix: string;
      financialYear: string;
      autoResetOnFinancialYear: boolean;
    }
  ): Promise<number> => {
    const filter: Record<string, any> = {
      hotelId: opts.hotelId,
      series: opts.series,
      prefix: opts.prefix,
    };
    if (opts.autoResetOnFinancialYear) {
      filter.financialYear = opts.financialYear;
    }
    const topDoc = await db
      .collection("invoice_registry")
      .find(filter)
      .sort({ sequence: -1 })
      .limit(1)
      .next();
    return Math.max(0, Number(topDoc?.sequence || 0));
  };

  const allocateAtomicInvoiceNumberFromDb = async (
    db: Db,
    opts: {
      hotelId: string;
      series: InvoiceNumberSeries;
      settings: InvoiceNumberingSettings;
      existingInvoices?: any[];
      invoiceId?: string | null;
      bookingId?: string | null;
      suffix?: string;
      exemptionReason?: string;
      allocatedBy?: string;
      date?: Date;
    }
  ): Promise<{ invoiceNumber: string; sequence: number; financialYear: string; series: InvoiceNumberSeries }> => {
    await ensureInvoiceRegistryIndex(db);
    const targetDate = opts.date && !Number.isNaN(opts.date.getTime()) ? opts.date : new Date();
    const fy = resolveDynamicFinancialYear(
      targetDate,
      opts.settings.financialYearStartMonth,
      opts.settings.financialYearLabel
    );
    const seriesPrefix = opts.series === "GST" ? opts.settings.gstPrefix : opts.settings.nonGstPrefix;
    const startNum = opts.series === "GST" ? opts.settings.gstStartingNumber : opts.settings.nonGstStartingNumber;
    const counterScope = opts.settings.autoResetOnFinancialYear ? fy.fyLabel : "CONTINUOUS";
    // One counter per prefix: a new prefix (e.g. a hotel moving its old software's series over)
    // starts from its own starting number instead of the old prefix's last sequence. Numbers can
    // never collide across prefixes because the prefix is part of the invoice number.
    const counterId = `${opts.hotelId}:${opts.series}:${counterScope}:${String(seriesPrefix || "").toUpperCase()}`;

    const scanned = getMaxSequenceForSeries({
      existingInvoices: opts.existingInvoices || [],
      series: opts.series,
      settings: opts.settings,
      hotelId: opts.hotelId,
      date: targetDate,
    });
    const registryQuery = {
      hotelId: opts.hotelId,
      series: opts.series,
      prefix: seriesPrefix,
      financialYear: fy.fyLabel,
      autoResetOnFinancialYear: opts.settings.autoResetOnFinancialYear,
    };
    const registryCacheKey = `${opts.hotelId}|${opts.series}|${seriesPrefix}|${
      opts.settings.autoResetOnFinancialYear ? fy.fyLabel : "ALL"
    }`;
    let registryMaxSeq = invoiceRegistryMaxCache.get(registryCacheKey);
    if (registryMaxSeq === undefined) {
      registryMaxSeq = await getRegistryMaxSeqForSeries(db, registryQuery);
      invoiceRegistryMaxCache.set(registryCacheKey, registryMaxSeq);
    }

    const floorSeq = Math.max(0, startNum - 1, scanned.maxSequence, registryMaxSeq);
    const nowIso = new Date().toISOString();

    // Atomically floor counter at >= floorSeq without ever decreasing an active counter (skipped when this
    // process already floored it at least that high)
    if (floorSeq > (counterFloorCache.get(counterId) ?? -1)) {
      try {
        await db.collection("invoice_counters").updateOne(
          { _id: counterId as any },
          {
            $max: { seq: floorSeq },
            $setOnInsert: {
              hotelId: opts.hotelId,
              series: opts.series,
              financialYear: fy.fyLabel,
              counterScope,
              prefix: seriesPrefix,
              padding: opts.settings.numberPadding,
              createdAt: nowIso,
            },
          },
          { upsert: true }
        );
      } catch (upsertErr: any) {
        if (upsertErr?.code === 11000) {
          await db.collection("invoice_counters").updateOne(
            { _id: counterId as any },
            { $max: { seq: floorSeq } }
          );
        } else {
          throw upsertErr;
        }
      }
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, floorSeq));
    }
    let refreshedAfterCollision = false;

    for (let attempt = 0; attempt < 100; attempt++) {
      const updated = await db.collection("invoice_counters").findOneAndUpdate(
        { _id: counterId as any },
        {
          $inc: { seq: 1 },
          $set: {
            hotelId: opts.hotelId,
            series: opts.series,
            financialYear: fy.fyLabel,
            counterScope,
            prefix: seriesPrefix,
            padding: opts.settings.numberPadding,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      const seqDoc =
        updated && typeof updated === "object" && "value" in updated ? (updated as any).value : updated;
      const seq = Number(seqDoc?.seq || floorSeq + 1);
      counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, seq));
      const formatted = formatDynamicInvoiceNumber({
        series: opts.series,
        sequence: seq,
        settings: opts.settings,
        date: targetDate,
        suffix: opts.suffix,
      });
      const upper = formatted.invoiceNumber.toUpperCase();

      if (scanned.usedNumbers.has(upper)) {
        continue;
      }

      try {
        await db.collection("invoice_registry").insertOne({
          hotelId: opts.hotelId,
          invoiceNumber: formatted.invoiceNumber,
          invoiceNumberUpper: upper,
          series: opts.series,
          prefix: seriesPrefix,
          financialYear: fy.fyLabel,
          sequence: seq,
          invoiceId: opts.invoiceId || null,
          bookingId: opts.bookingId || null,
          status: "Finalized",
          exemptionReason: opts.exemptionReason || null,
          allocatedBy: opts.allocatedBy || "System",
          createdAt: new Date().toISOString(),
        });
        scanned.usedNumbers.add(upper);
        invoiceRegistryMaxCache.set(
          registryCacheKey,
          Math.max(invoiceRegistryMaxCache.get(registryCacheKey) ?? 0, seq)
        );
        return {
          invoiceNumber: formatted.invoiceNumber,
          sequence: seq,
          financialYear: fy.fyLabel,
          series: opts.series,
        };
      } catch (insErr: any) {
        if (insErr?.code === 11000) {
          // Concurrent staff request or cancelled historical number claimed this slot — advance atomically
          scanned.usedNumbers.add(upper);
          if (!refreshedAfterCollision) {
            // Our cached registry max may be stale (numbers registered by another path): re-read it once and
            // floor the counter past it, exactly like the uncached code did on every call.
            refreshedAfterCollision = true;
            const freshMax = await getRegistryMaxSeqForSeries(db, registryQuery);
            invoiceRegistryMaxCache.set(registryCacheKey, freshMax);
            if (freshMax > seq) {
              await db.collection("invoice_counters").updateOne(
                { _id: counterId as any },
                { $max: { seq: freshMax } }
              );
              counterFloorCache.set(counterId, Math.max(counterFloorCache.get(counterId) ?? 0, freshMax));
            }
          }
          continue;
        }
        throw insErr;
      }
    }
    throw new Error(`Unable to allocate unique ${opts.series} invoice number after 100 atomic attempts.`);
  };


  return {
    ensureGrcRegistryIndex,
    resolveFinancialYearParts,
    parseGrcSeqNumber,
    allocateAtomicGrcFromDb,
    ensureInvoiceRegistryIndex,
    getRegistryMaxSeqForSeries,
    allocateAtomicInvoiceNumberFromDb,
  };
}
