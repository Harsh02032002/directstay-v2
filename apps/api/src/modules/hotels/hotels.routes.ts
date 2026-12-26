// HTTP routes of the "hotels" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { normalizeInvoiceNumberingSettings, validateInvoiceNumberingSettings, formatDynamicInvoiceNumber, resolveDynamicFinancialYear, getMaxSequenceForSeries } from "@directstay/shared/billing/invoiceNumbering";
import { getMongoDatabase, stateStorageMode, syncAllDomainCollections, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getStateRevision } from "../../db/statePersistence";
import {
  buildPropertyRequestHotel,
  listGroupHotels,
  propertyAccessDenial,
  propertySwitchDenial,
  toPropertySummary,
  validatePropertyRequest,
} from "./propertyGroup";

export function registerHotelsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { activeSessions, appendServerAuditLog, extractSessionToken, persistNotificationsBatch, persistSessionToMongo, broadcastSseEventToAuthorized, ensureInvoiceRegistryIndex, getRegistryMaxSeqForSeries, isNotificationAuthorizedForCaller, resolveCallerIdentity, sanitizeNotificationForClient } = legacyCtx;
    // ---- moved from legacy/server.ts line 4021
  // Read hotel-specific dynamic invoice numbering settings + safe starting minimums
  app.get("/api/hotels/:hotelId/invoice-numbering-settings", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const hotelId = String(req.params.hotelId || "").trim();
    if (!hotelId) {
      return res.status(400).json({ success: false, error: "Missing hotelId." });
    }
    if (caller.role !== "SuperAdmin" && caller.hotelId && caller.hotelId !== hotelId) {
      return res.status(403).json({ success: false, error: "Forbidden: Cross-property access denied." });
    }
    try {
      const db = await getMongoDatabase();
      await ensureInvoiceRegistryIndex(db);
      const stateDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
      const stateData = stateDoc && stateDoc.data ? stateDoc.data : {};
      const hotelsArr: any[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
      const invoicesArr: any[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
      const hotelObj =
        hotelsArr.find((h: any) => h && h.id === hotelId) ||
        (stateStorageMode() !== "mysql" ? await db.collection("hotels").findOne({ id: hotelId }) : null);
      const settings = normalizeInvoiceNumberingSettings(hotelObj);
      const now = new Date();
      const fy = resolveDynamicFinancialYear(now, settings.financialYearStartMonth, settings.financialYearLabel);
      const gstScan = getMaxSequenceForSeries({
        existingInvoices: invoicesArr,
        series: "GST",
        settings,
        hotelId,
        date: now,
      });
      const nonGstScan = getMaxSequenceForSeries({
        existingInvoices: invoicesArr,
        series: "NON_GST",
        settings,
        hotelId,
        date: now,
      });
      const regGstMax = await getRegistryMaxSeqForSeries(db, {
        hotelId,
        series: "GST",
        prefix: settings.gstPrefix,
        financialYear: fy.fyLabel,
        autoResetOnFinancialYear: settings.autoResetOnFinancialYear,
      });
      const regNonGstMax = await getRegistryMaxSeqForSeries(db, {
        hotelId,
        series: "NON_GST",
        prefix: settings.nonGstPrefix,
        financialYear: fy.fyLabel,
        autoResetOnFinancialYear: settings.autoResetOnFinancialYear,
      });
      const maxExistingGstSeq = Math.max(gstScan.maxSequence, regGstMax);
      const maxExistingNonGstSeq = Math.max(nonGstScan.maxSequence, regNonGstMax);

      const isConfigured = Boolean(
        hotelObj?.invoiceNumberingSettings &&
          typeof hotelObj.invoiceNumberingSettings === "object"
      );

      return res.json({
        success: true,
        hotelId,
        isConfigured,
        storedSettings: isConfigured ? hotelObj.invoiceNumberingSettings : null,
        settings,
        currentFinancialYear: fy.fyLabel,
        maxExistingGstSeq,
        maxExistingNonGstSeq,
        nextGstPreview: formatDynamicInvoiceNumber({
          series: "GST",
          sequence: Math.max(settings.gstStartingNumber, maxExistingGstSeq + 1),
          settings,
          date: now,
        }).invoiceNumber,
        nextNonGstPreview: formatDynamicInvoiceNumber({
          series: "NON_GST",
          sequence: Math.max(settings.nonGstStartingNumber, maxExistingNonGstSeq + 1),
          settings,
          date: now,
        }).invoiceNumber,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to load numbering settings." });
    }
  });
    // ---- moved from legacy/server.ts line 4110
  // Update hotel-specific dynamic invoice numbering settings (Authorized Hotel Admins ONLY)
  app.put("/api/hotels/:hotelId/invoice-numbering-settings", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const allowedAdminRoles = new Set(["SuperAdmin", "Admin", "Owner"]);
    if (!allowedAdminRoles.has(String(caller.role || ""))) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Only authorized hotel administrators (Admin / Owner / SuperAdmin) may modify invoice numbering settings.",
      });
    }
    const hotelId = String(req.params.hotelId || "").trim();
    if (!hotelId) {
      return res.status(400).json({ success: false, error: "Missing hotelId." });
    }
    if (caller.role !== "SuperAdmin" && caller.hotelId && caller.hotelId !== hotelId) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Cannot modify invoice numbering settings for another property.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        await ensureInvoiceRegistryIndex(db);
        const stateDoc = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
        const stateData = stateDoc && stateDoc.data ? stateDoc.data : {};
        const hotelsArr: any[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
        const invoicesArr: any[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
        const hotelIdx = hotelsArr.findIndex((h: any) => h && h.id === hotelId);
        const existingHotel =
          hotelIdx >= 0
            ? hotelsArr[hotelIdx]
            : stateStorageMode() !== "mysql"
            ? await db.collection("hotels").findOne({ id: hotelId })
            : null;

        const nextSettings = normalizeInvoiceNumberingSettings(existingHotel, req.body || {});
        const now = new Date();
        const fy = resolveDynamicFinancialYear(
          now,
          nextSettings.financialYearStartMonth,
          nextSettings.financialYearLabel
        );

        // Compute highest already-allocated sequences for the configured prefixes & FY so duplicates are impossible
        const gstScan = getMaxSequenceForSeries({
          existingInvoices: invoicesArr,
          series: "GST",
          settings: nextSettings,
          hotelId,
          date: now,
        });
        const nonGstScan = getMaxSequenceForSeries({
          existingInvoices: invoicesArr,
          series: "NON_GST",
          settings: nextSettings,
          hotelId,
          date: now,
        });
        const regGstMax = await getRegistryMaxSeqForSeries(db, {
          hotelId,
          series: "GST",
          prefix: nextSettings.gstPrefix,
          financialYear: fy.fyLabel,
          autoResetOnFinancialYear: nextSettings.autoResetOnFinancialYear,
        });
        const regNonGstMax = await getRegistryMaxSeqForSeries(db, {
          hotelId,
          series: "NON_GST",
          prefix: nextSettings.nonGstPrefix,
          financialYear: fy.fyLabel,
          autoResetOnFinancialYear: nextSettings.autoResetOnFinancialYear,
        });

        const maxExistingGstSeq = Math.max(gstScan.maxSequence, regGstMax);
        const maxExistingNonGstSeq = Math.max(nonGstScan.maxSequence, regNonGstMax);

        // Allow editing the OTHER series, padding, FY or separator later without tripping
        // duplicate-start errors on an untouched series whose stored starting number wasn't modified.
        const prevConfigured =
          existingHotel?.invoiceNumberingSettings &&
          typeof existingHotel.invoiceNumberingSettings === "object"
            ? normalizeInvoiceNumberingSettings(existingHotel)
            : null;
        const gstStartUnchanged = Boolean(
          prevConfigured &&
            prevConfigured.gstPrefix === nextSettings.gstPrefix &&
            prevConfigured.gstStartingNumber === nextSettings.gstStartingNumber
        );
        const nonGstStartUnchanged = Boolean(
          prevConfigured &&
            prevConfigured.nonGstPrefix === nextSettings.nonGstPrefix &&
            prevConfigured.nonGstStartingNumber === nextSettings.nonGstStartingNumber
        );

        const validation = validateInvoiceNumberingSettings(nextSettings, {
          date: now,
          maxExistingGstSeq: gstStartUnchanged ? 0 : maxExistingGstSeq,
          maxExistingNonGstSeq: nonGstStartUnchanged ? 0 : maxExistingNonGstSeq,
        });

        if (!validation.valid) {
          return {
            status: 400,
            body: {
              success: false,
              error: validation.errors.join(" "),
              errors: validation.errors,
              maxExistingGstSeq,
              maxExistingNonGstSeq,
            },
          };
        }

        const nowIso = new Date().toISOString();
        if (hotelIdx >= 0) {
          hotelsArr[hotelIdx] = {
            ...hotelsArr[hotelIdx],
            invoiceNumberingSettings: nextSettings,
            invoicePrefix: nextSettings.gstPrefix,
            nextInvoiceSequence: nextSettings.gstStartingNumber,
          };
          stateData.hotels = hotelsArr;
          const auditArr: any[] = Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [];
          auditArr.unshift({
            id: `AUD-INVSET-${Date.now()}`,
            hotelId,
            timestamp: nowIso,
            user: caller.username || caller.role || "Admin",
            role: caller.role,
            action: "Invoice Numbering Settings Updated",
            details: `Updated dynamic numbering: GST=${nextSettings.gstPrefix} (start ${nextSettings.gstStartingNumber}), Non-GST=${nextSettings.nonGstPrefix} (start ${nextSettings.nonGstStartingNumber}), Padding=${nextSettings.numberPadding}, FY=${fy.fyLabel}, AutoReset=${nextSettings.autoResetOnFinancialYear ? "ON" : "OFF"}.`,
          });
          stateData.auditLogs = auditArr.slice(0, 2000);
          await db.collection("pms_app_state").replaceOne(
            { _id: "FULL_PMS_BACKUP" as any },
            { _id: "FULL_PMS_BACKUP" as any, data: stateData, updatedAt: nowIso },
            { upsert: true }
          );
        }

        if (stateStorageMode() !== "mysql") {
          await db.collection("hotels").updateOne(
            { id: hotelId },
            {
              $set: {
                invoiceNumberingSettings: nextSettings,
                invoicePrefix: nextSettings.gstPrefix,
                nextInvoiceSequence: nextSettings.gstStartingNumber,
                updatedAt: nowIso,
              },
            }
          );
        }

        return {
          status: 200,
          body: {
            success: true,
            hotelId,
            settings: nextSettings,
            currentFinancialYear: fy.fyLabel,
            maxExistingGstSeq,
            maxExistingNonGstSeq,
            sampleGstNumber: validation.sampleGstNumber,
            sampleNonGstNumber: validation.sampleNonGstNumber,
          },
        };
      });

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      console.error("[Invoice Numbering Settings] Error:", err);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to save invoice numbering settings.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 6136
  // Submit a Subscription Renewal Request from an Active/Expired Hotel Admin or Owner to SuperAdmin
  // STRICT PAYMENT RULE: Never auto-activates membership; always queues as Pending Verification until verified.
  app.post("/api/hotels/renewal-request", async (req, res) => {
    const {
      hotelId,
      requestedPackageId,
      requestedPackageName,
      requestedPlan,
      requestedAmount,
      baseAmount: clientBaseAmount,
      gstRate: clientGstRate,
      paymentMethod,
      upiIdUsed,
      transactionReference,
      isUpgrade,
      previousPackageName,
      notes,
      requestedBy,
    } = req.body || {};

    if (!hotelId) {
      return res.status(400).json({
        success: false,
        error: "Hotel ID is required to submit a renewal request.",
      });
    }

    const cleanRef = String(transactionReference || "").trim();
    if (!cleanRef || cleanRef.length < 6) {
      return res.status(400).json({
        success: false,
        error: "A valid UTR / Payment Reference number (minimum 6 characters) is required before verification.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const existingHotels: any[] = Array.isArray(currentState.hotels) ? currentState.hotels : [];
      const existingPackages: any[] = Array.isArray(currentState.packages) ? currentState.packages : [];
      const existingOwnerPayments: any[] = Array.isArray(currentState.ownerPayments) ? currentState.ownerPayments : [];
      const targetHotel = existingHotels.find((h) => h && h.id === hotelId);
      if (!targetHotel) {
        return res.status(404).json({
          success: false,
          error: "Hotel property not found.",
        });
      }

      // SaaS payments are kept on each hotel (subscriptionPayments); older ones may also be in ownerPayments.
      const sameRef = (p: any) =>
        p &&
        String(p.utrNumber || p.referenceNo || "")
          .trim()
          .toLowerCase() === cleanRef.toLowerCase() &&
        p.status !== "Rejected" &&
        p.status !== "Failed";
      const duplicateRef =
        existingOwnerPayments.some((p) => p && p.type === "Subscription Renewal" && sameRef(p)) ||
        existingHotels.some((h) => Array.isArray(h?.subscriptionPayments) && h.subscriptionPayments.some(sameRef));
      if (duplicateRef) {
        return res.status(409).json({
          success: false,
          error: `Payment reference "${cleanRef}" has already been submitted. Duplicate UTRs are blocked.`,
        });
      }

      const nowIso = new Date().toISOString();
      const nowStr = nowIso.replace("T", " ").slice(0, 16);
      const todayDate = nowIso.split("T")[0];
      const reqPlan = (["Trial", "Monthly", "HalfYearly", "Yearly"].includes(requestedPlan)
        ? requestedPlan
        : "Yearly") as "Trial" | "Monthly" | "HalfYearly" | "Yearly";

      // Resolve authoritative package & GST from MongoDB Package Manager when available
      const matchedPackage = existingPackages.find(
        (p) =>
          p &&
          ((requestedPackageId && (p.id === requestedPackageId || p.code === requestedPackageId)) ||
            (requestedPackageName &&
              String(p.name || "").trim().toLowerCase() === String(requestedPackageName).trim().toLowerCase()))
      );

      const pkgName = String(matchedPackage?.name || requestedPackageName || `${reqPlan} Plan`).trim();
      const resolvedBaseAmount = matchedPackage
        ? reqPlan === "Monthly"
          ? Number(matchedPackage.priceMonthly || matchedPackage.priceYearly || 5999)
          : Number(matchedPackage.priceYearly || matchedPackage.priceMonthly || 5999)
        : Number(clientBaseAmount || requestedAmount) || 5999;

      const defaultGstFromConfig = Number(currentState?.systemWebsite?.paymentSettings?.defaultGstRate ?? 18);
      const resolvedGstRate = Number(matchedPackage?.gstRate ?? clientGstRate ?? defaultGstFromConfig ?? 18);
      const resolvedGstAmount = Math.round(resolvedBaseAmount * (resolvedGstRate / 100));
      const resolvedCgstAmount = Number((resolvedGstAmount / 2).toFixed(2));
      const resolvedSgstAmount = Number((resolvedGstAmount / 2).toFixed(2));
      const resolvedTotalAmount = resolvedBaseAmount + resolvedGstAmount;

      const paymentId = `SUB-PAY-${Date.now()}`;
      const renewalRequest = {
        id: `RNW-${Date.now()}`,
        hotelId: String(hotelId),
        hotelName: String(targetHotel.name || "Hotel Property"),
        requestedPackageId: matchedPackage?.id || (requestedPackageId ? String(requestedPackageId) : undefined),
        requestedPackageName: pkgName,
        requestedPlan: reqPlan,
        requestedAmount: resolvedBaseAmount,
        baseAmount: resolvedBaseAmount,
        gstRate: resolvedGstRate,
        gstAmount: resolvedGstAmount,
        cgstAmount: resolvedCgstAmount,
        sgstAmount: resolvedSgstAmount,
        totalAmount: resolvedTotalAmount,
        paymentMethod: String(paymentMethod || "UPI QR / Direct UPI"),
        upiIdUsed: upiIdUsed ? String(upiIdUsed).trim() : undefined,
        transactionReference: cleanRef,
        isUpgrade: Boolean(isUpgrade),
        previousPackageName: previousPackageName ? String(previousPackageName) : undefined,
        notes: notes ? String(notes).trim() : "",
        status: "Pending" as const,
        paymentVerificationStatus: "Pending Verification" as const,
        requestedAt: nowStr,
        requestedBy: String(requestedBy || targetHotel.ownerName || targetHotel.username || "Hotel Admin"),
      };

      const paymentLedgerEntry = {
        id: paymentId,
        hotelId: String(hotelId),
        hotelName: String(targetHotel.name || "Hotel Property"),
        packageId: renewalRequest.requestedPackageId,
        packageName: pkgName,
        date: todayDate,
        directorName: String(targetHotel.ownerName || renewalRequest.requestedBy || "Hotel Owner"),
        type: "Subscription Renewal",
        plan: reqPlan,
        baseAmount: resolvedBaseAmount,
        gstRate: resolvedGstRate,
        gstAmount: resolvedGstAmount,
        cgstAmount: resolvedCgstAmount,
        sgstAmount: resolvedSgstAmount,
        amount: resolvedTotalAmount,
        totalAmount: resolvedTotalAmount,
        paymentMethod: renewalRequest.paymentMethod,
        upiIdUsed: renewalRequest.upiIdUsed,
        utrNumber: cleanRef,
        referenceNo: cleanRef,
        status: "Pending" as const,
        isUpgrade: Boolean(isUpgrade),
        previousPackageName: renewalRequest.previousPackageName,
        createdAt: nowStr,
        notes:
          renewalRequest.notes ||
          `SaaS ${pkgName} (${reqPlan}) • Base ₹${resolvedBaseAmount} + ${resolvedGstRate}% GST ₹${resolvedGstAmount} = ₹${resolvedTotalAmount} • UTR: ${cleanRef}`,
      };

      const updatedHotels = existingHotels.map((h) => {
        if (!h || h.id !== hotelId) return h;
        const prevPayments = Array.isArray(h.subscriptionPayments) ? h.subscriptionPayments : [];
        return {
          ...h,
          renewalRequest,
          subscriptionPayments: [paymentLedgerEntry, ...prevPayments],
        };
      });

      const saNotif = {
        id: `NTF-RNW-${hotelId}-${Date.now()}`,
        hotelId: "SUPERADMIN",
        recipientRole: "SuperAdmin",
        title: `${isUpgrade ? "Upgrade" : "Renewal"} Payment Pending Verification: ${targetHotel.name}`,
        message: `${targetHotel.name} submitted ₹${resolvedTotalAmount.toLocaleString("en-IN")} (incl. ${resolvedGstRate}% GST) for "${pkgName}" via ${renewalRequest.paymentMethod} (UTR: ${cleanRef}). Verify receipt before activating.`,
        type: "subscription",
        severity: "warning",
        isRead: false,
        createdAt: nowStr,
        linkPath: "/superadmin/dashboard",
        entityId: String(hotelId),
        dedupeKey: `SUPERADMIN:renewal_req:${renewalRequest.id}`,
      };

      const existingNotifs: any[] = Array.isArray(currentState.notifications)
        ? currentState.notifications
        : [];

      const updatedState = {
        ...currentState,
        // Not added to ownerPayments: that list is the hotel's own owner ledger in its Finance Hub, where a SaaS fee
        // would show as an owner withdrawal. SuperAdmin reads the payment from the hotel's subscriptionPayments.
        hotels: updatedHotels,
        notifications: [saNotif, ...existingNotifs],
      };

      await db.collection("pms_app_state").replaceOne(
        { _id: "FULL_PMS_BACKUP" as any },
        {
          _id: "FULL_PMS_BACKUP" as any,
          data: updatedState,
          updatedAt: nowIso,
        },
        { upsert: true }
      );

      await syncAllDomainCollections(db, updatedState, new Set(["hotels", "notifications"]));

      const clean = sanitizeNotificationForClient(saNotif);
      broadcastSseEventToAuthorized("notification", clean, (client) =>
        isNotificationAuthorizedForCaller(clean, client.role, client.hotelId)
      );

      return res.json({
        success: true,
        renewalRequest,
        payment: paymentLedgerEntry,
        message: "Renewal payment submitted for billing verification. Activation occurs once verified.",
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to submit renewal request.",
      });
    }
  });
  // ---- Multi-property accounts (see ./propertyGroup.ts)
  const readHotelsAndStaff = async () => {
    const db = await getMongoDatabase();
    const doc: any = await db.collection("pms_app_state").findOne({ _id: "FULL_PMS_BACKUP" as any });
    const state = doc && doc.data ? doc.data : {};
    return {
      db,
      state,
      hotels: Array.isArray(state.hotels) ? state.hotels : [],
      staff: Array.isArray(state.staff) ? state.staff : [],
    };
  };

  // Properties of the signed-in account (approved ones can be switched to, pending ones wait for SuperAdmin)
  app.get("/api/hotels/my-properties", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) return res.status(401).json({ success: false, error: "Unauthorized" });
    try {
      const { hotels, staff } = await readHotelsAndStaff();
      const denial = propertyAccessDenial(caller, hotels, staff);
      const list = listGroupHotels(hotels, caller.hotelId).map(toPropertySummary);
      return res.json({
        success: true,
        currentHotelId: caller.hotelId,
        canManage: !denial,
        // Staff only ever see their own hotel
        properties: denial ? list.filter((h: any) => h.id === caller.hotelId) : list,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not load properties." });
    }
  });

  // A hotel admin / owner asks for another property; it is created as Pending and the SuperAdmin approves it
  app.post("/api/hotels/property-request", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) return res.status(401).json({ success: false, error: "Unauthorized" });
    const input = req.body || {};
    const invalid = validatePropertyRequest(input);
    if (invalid) return res.status(400).json({ success: false, error: invalid });
    try {
      const created = await withStateWriteLock(async () => {
        const { db, state, hotels, staff } = await readHotelsAndStaff();
        const denial = propertyAccessDenial(caller, hotels, staff);
        if (denial) return { status: 403, body: { success: false, error: denial } };
        const group = listGroupHotels(hotels, caller.hotelId);
        const requester = group.find((h: any) => h.id === caller.hotelId);
        const root = group[0];
        const pendingCount = group.filter((h: any) => h.status === "Pending").length;
        if (pendingCount >= 5) {
          return { status: 429, body: { success: false, error: "You already have 5 property requests waiting for approval." } };
        }
        const wantedName = String(input.name || "").trim().toLowerCase();
        if (group.some((h: any) => String(h.name || "").trim().toLowerCase() === wantedName && h.status !== "Rejected")) {
          return { status: 409, body: { success: false, error: "A property with this name is already on your account." } };
        }
        const hotel = buildPropertyRequestHotel(requester, root, input, caller.username || caller.role);
        // New revision: a SuperAdmin tab holding the older hotel list gets a conflict instead of saving it back
        const nowIso = new Date().toISOString();
        const nextState = {
          ...state,
          hotels: [...hotels, hotel],
          _stateRevision: getStateRevision(state) + 1,
          _stateUpdatedAt: nowIso,
        };
        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: nextState, updatedAt: nowIso },
          { upsert: true }
        );
        await syncAllDomainCollections(db, nextState, new Set(["hotels"]));
        return { status: 201, body: { success: true, property: toPropertySummary(hotel) }, hotel, db, requester };
      });
      if (created.status === 201 && (created as any).hotel) {
        const { hotel, db, requester } = created as any;
        persistNotificationsBatch(db, [
          {
            id: `NTF-PROP-REQ-${hotel.id}`,
            hotelId: "SUPERADMIN",
            recipientRole: "SuperAdmin",
            title: `New Property Request: ${hotel.name}`,
            message: `${requester?.name || "A hotel"} asked to add "${hotel.name}" (${hotel.address}). Approve it from Pending Approval.`,
            type: "system",
            severity: "warning",
            linkPath: "/superadmin/hotels",
            entityId: hotel.id,
            dedupeKey: `SUPERADMIN:property_req:${hotel.id}`,
          },
        ]).catch(() => {});
        void appendServerAuditLog?.({
          hotelId: caller.hotelId,
          action: "Property Requested",
          details: `Requested new property "${hotel.name}" (${hotel.id}); waiting for SuperAdmin approval.`,
          caller,
          entityType: "hotel",
          entityId: hotel.id,
          idPrefix: "AUD-PROP",
        })?.catch?.(() => {});
      }
      return res.status(created.status).json(created.body);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not send the property request." });
    }
  });

  // Switch the signed-in account to another approved property of the same account (issues a new session token)
  app.post("/api/hotels/switch-property", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    const oldToken = extractSessionToken(req);
    if (!caller.authenticated || !oldToken || !activeSessions.has(oldToken)) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const targetHotelId = String(req.body?.hotelId || "").trim();
    if (!targetHotelId) return res.status(400).json({ success: false, error: "hotelId is required." });
    try {
      const { hotels, staff } = await readHotelsAndStaff();
      const denial = propertySwitchDenial(caller, hotels, staff, targetHotelId);
      if (denial) return res.status(403).json({ success: false, error: denial });
      const prev = activeSessions.get(oldToken);
      const token = `ds_sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      const sessionObj = {
        username: prev.username,
        role: prev.role,
        rawRole: prev.rawRole,
        hotelId: targetHotelId,
        isSuperAdmin: false,
        issuedAt: Date.now(),
        expiresAt: prev.expiresAt,
      };
      activeSessions.set(token, sessionObj);
      const persist = persistSessionToMongo(token, sessionObj).catch(() => {});
      await Promise.race([persist, new Promise((resolve) => setTimeout(resolve, 1500))]);
      const target = hotels.find((h: any) => h && h.id === targetHotelId);
      void appendServerAuditLog?.({
        hotelId: targetHotelId,
        action: "Property Switched",
        details: `"${prev.username}" switched from ${caller.hotelId} to "${target?.name || targetHotelId}".`,
        caller: { ...caller, hotelId: targetHotelId },
        entityType: "auth_session",
        entityId: targetHotelId,
        idPrefix: "AUD-AUTH",
      })?.catch?.(() => {});
      return res.json({
        success: true,
        token,
        hotelId: targetHotelId,
        role: prev.role,
        expiresAt: prev.expiresAt,
        hotel: target ? toPropertySummary(target) : null,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not switch property." });
    }
  });
  }
}
