// HTTP routes of the "subscriptions" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { getMongoDatabase, syncCollectionDocs } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function registerSubscriptionsRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { TRUSTED_PLAN_PRICES, persistNotificationsBatch, resolveCallerIdentity } = legacyCtx;
    // ---- moved from legacy/server.ts line 8061
  app.post("/api/subscriptions/renew-request", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required to submit a subscription payment.",
      });
    }

    const { hotelId, plan, utrNumber, paymentMethod = "UPI / Bank Transfer", paymentStatus } =
      req.body || {};
    const targetHotelId = String(hotelId || caller.hotelId || "").trim();

    if (!targetHotelId) {
      return res.status(400).json({
        success: false,
        error: "Target hotelId is required.",
      });
    }

    if (caller.role !== "SuperAdmin" && caller.hotelId !== targetHotelId) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: You can only submit subscription payments for your own hotel.",
      });
    }

    if (paymentStatus && String(paymentStatus).toLowerCase() === "failed") {
      return res.status(400).json({
        success: false,
        error: "Payment failed at gateway. Subscription cannot be renewed or queued.",
      });
    }

    const normalizedPlan =
      plan === "1 Year Pack" || plan === "Yearly"
        ? "Yearly"
        : plan === "6 Month Pack" || plan === "HalfYearly"
        ? "HalfYearly"
        : plan === "1 Month Pack" || plan === "Monthly"
        ? "Monthly"
        : String(plan || "");

    const planConfig = TRUSTED_PLAN_PRICES[normalizedPlan];
    if (!planConfig) {
      return res.status(400).json({
        success: false,
        error: `Invalid subscription plan "${plan}". Allowed plans: Monthly, HalfYearly, Yearly.`,
      });
    }

    const cleanUtr = String(utrNumber || "").trim();
    if (!cleanUtr || cleanUtr.length < 6) {
      return res.status(400).json({
        success: false,
        error: "A valid UTR / Payment Reference number (minimum 6 characters) is required.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const existingPayments: any[] = Array.isArray(currentState.ownerPayments)
        ? currentState.ownerPayments
        : [];
      const existingHotels: any[] = Array.isArray(currentState.hotels)
        ? currentState.hotels
        : [];

      const duplicateUtr = existingPayments.some(
        (p) =>
          String(p?.utrNumber || p?.referenceNo || "")
            .trim()
            .toLowerCase() === cleanUtr.toLowerCase()
      );
      if (duplicateUtr) {
        return res.status(409).json({
          success: false,
          error: `Duplicate payment reference "${cleanUtr}". This UTR has already been submitted.`,
        });
      }

      // Trusted server-side price & 18% GST (9% CGST + 9% SGST) calculation (ignores any client-supplied amount)
      const baseAmount = planConfig.basePrice;
      const gstRate = Number(currentState?.systemWebsite?.paymentSettings?.defaultGstRate ?? 18);
      const gstAmount = Math.round(baseAmount * (gstRate / 100));
      const cgstAmount = Number((gstAmount / 2).toFixed(2));
      const sgstAmount = Number((gstAmount / 2).toFixed(2));
      const totalAmount = baseAmount + gstAmount;

      const targetHotel = existingHotels.find((h) => h && h.id === targetHotelId);
      const paymentRecord = {
        id: `SUB-PAY-${Date.now()}`,
        hotelId: targetHotelId,
        hotelName: targetHotel?.name || targetHotelId,
        date: getTodayIst(),
        directorName: targetHotel?.ownerName || caller.username || "Property Owner",
        type: "Subscription Renewal",
        plan: normalizedPlan,
        baseAmount,
        gstRate,
        gstAmount,
        cgstAmount,
        sgstAmount,
        amount: totalAmount,
        totalAmount,
        paymentMethod: String(paymentMethod),
        utrNumber: cleanUtr,
        referenceNo: cleanUtr,
        status: "Pending",
        notes: `SaaS ${normalizedPlan} renewal (Base ₹${baseAmount} + ${gstRate}% GST [${(gstRate / 2).toFixed(1)}% CGST + ${(gstRate / 2).toFixed(1)}% SGST] ₹${gstAmount} = ₹${totalAmount}) • UTR: ${cleanUtr}`,
      };

      const updatedPayments = [paymentRecord, ...existingPayments];
      currentState.ownerPayments = updatedPayments;

      await db.collection("pms_app_state").replaceOne(
        { _id: "FULL_PMS_BACKUP" as any },
        {
          _id: "FULL_PMS_BACKUP" as any,
          data: currentState,
          updatedAt: new Date().toISOString(),
        },
        { upsert: true }
      );
      await syncCollectionDocs(db, "owner_payments", updatedPayments);

      await persistNotificationsBatch(db, [
        {
          id: `NTF-SUB-REQ-${paymentRecord.id}`,
          hotelId: "SUPERADMIN",
          recipientRole: "SuperAdmin",
          title: `Subscription Payment Submitted: ${paymentRecord.hotelName}`,
          message: `${paymentRecord.hotelName} submitted ₹${totalAmount.toLocaleString("en-IN")} (incl. 5% GST: 2.5% CGST + 2.5% SGST) for the ${normalizedPlan} plan (UTR: ${cleanUtr}).`,
          type: "subscription",
          severity: "info",
          linkPath: "/superadmin/subscriptions",
          entityId: paymentRecord.id,
          dedupeKey: `SUPERADMIN:sub_req:${cleanUtr}`,
        },
      ]);

      return res.status(201).json({
        success: true,
        payment: paymentRecord,
        pricing: {
          plan: normalizedPlan,
          baseAmount,
          gstRate,
          gstAmount,
          totalAmount,
          durationDays: planConfig.days,
        },
        message: "Subscription payment submitted for SuperAdmin verification.",
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to record subscription renewal request.",
      });
    }
  });
    // ---- moved from legacy/server.ts line 8227
  app.post("/api/subscriptions/verify-payment", async (req, res) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated || !caller.role) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Authentication is required.",
      });
    }
    if (caller.role !== "SuperAdmin") {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Only SuperAdmin can verify subscription payments and activate licenses.",
      });
    }

    const { paymentId, decision = "Approved", rejectionReason = "" } = req.body || {};
    if (!paymentId || !["Approved", "Rejected", "Failed"].includes(decision)) {
      return res.status(400).json({
        success: false,
        error: "Valid paymentId and decision ('Approved' | 'Rejected' | 'Failed') are required.",
      });
    }

    try {
      const db = await getMongoDatabase();
      const doc = await db
        .collection("pms_app_state")
        .findOne({ _id: "FULL_PMS_BACKUP" as any });
      const currentState = doc && doc.data ? doc.data : {};
      const existingPayments: any[] = Array.isArray(currentState.ownerPayments)
        ? currentState.ownerPayments
        : [];
      const existingHotels: any[] = Array.isArray(currentState.hotels)
        ? currentState.hotels
        : [];
      const existingPackages: any[] = Array.isArray(currentState.packages)
        ? currentState.packages
        : [];

      // Payments submitted from the hotel's renewal checkout are kept on the hotel (subscriptionPayments); older
      // ones are in ownerPayments.
      const inOwnerPayments = existingPayments.some((p) => p && p.id === paymentId);
      const targetPayment =
        existingPayments.find((p) => p && p.id === paymentId) ||
        existingHotels
          .flatMap((h) => (Array.isArray(h?.subscriptionPayments) ? h.subscriptionPayments : []))
          .find((p: any) => p && p.id === paymentId);
      if (!targetPayment) {
        return res.status(404).json({
          success: false,
          error: `Payment record "${paymentId}" not found.`,
        });
      }

      if (targetPayment.status === "Approved") {
        return res.status(409).json({
          success: false,
          error: `Payment "${paymentId}" has already been verified and applied.`,
        });
      }

      const nowIso = new Date().toISOString();
      const todayStr = nowIso.split("T")[0];
      const nowStamp = nowIso.replace("T", " ").slice(0, 16);

      const matchedPkg = existingPackages.find(
        (pkg) =>
          pkg &&
          ((targetPayment.packageId && pkg.id === targetPayment.packageId) ||
            (targetPayment.packageName &&
              String(pkg.name || "").trim().toLowerCase() === String(targetPayment.packageName).trim().toLowerCase()))
      );

      let updatedHotelRecord: any = null;
      let generatedInvoice: any = null;

      // A Channel Manager add-on payment turns Channel Manager on; the plan and its end date stay as they are.
      const isChannelManagerAddon = targetPayment.kind === "ChannelManagerAddon";

      if (decision === "Approved") {
        const planKey = targetPayment.plan || "Yearly";
        const fallbackDays = planKey === "Monthly" ? 30 : planKey === "HalfYearly" ? 180 : 365;
        const durationDays = Number(matchedPkg?.durationDays || fallbackDays) || 365;

        const baseAmount = Number(
          targetPayment.baseAmount ||
            matchedPkg?.priceYearly ||
            TRUSTED_PLAN_PRICES[planKey]?.basePrice ||
            5999
        );
        const gstRate = Number(
          targetPayment.gstRate ??
            matchedPkg?.gstRate ??
            currentState?.systemWebsite?.paymentSettings?.defaultGstRate ??
            18
        );
        const gstAmount = Number(targetPayment.gstAmount ?? Math.round(baseAmount * (gstRate / 100)));
        const cgstAmount = Number(targetPayment.cgstAmount ?? Number((gstAmount / 2).toFixed(2)));
        const sgstAmount = Number(targetPayment.sgstAmount ?? Number((gstAmount / 2).toFixed(2)));
        const totalAmount = Number(targetPayment.totalAmount || targetPayment.amount || baseAmount + gstAmount);

        const targetHotel = existingHotels.find((h) => h && h.id === targetPayment.hotelId);
        // The paid plan runs from today for exactly its own length: a 1-month payment gives 1 month. Days left on an
        // earlier period are not added on top (SuperAdmin can set a different validity by hand if ever needed).
        const baseStart = new Date();
        const validFromStr = baseStart.toISOString().split("T")[0];
        const nextEnd = new Date(baseStart.getTime());
        nextEnd.setDate(nextEnd.getDate() + durationDays);
        const endDateStr = nextEnd.toISOString().split("T")[0];

        const existingSubInvoicesCount = existingHotels.reduce(
          (sum, h) => sum + (Array.isArray(h?.subscriptionInvoices) ? h.subscriptionInvoices.length : 0),
          0
        );
        const seqNum = String(existingSubInvoicesCount + 1).padStart(4, "0");
        const yr = new Date().getFullYear();
        const invoiceNumber = `DS-SUB-${yr}-${seqNum}`;
        const receiptNumber = `RCPT-${yr}-${seqNum}`;

        const includedModules: string[] = [];
        if (matchedPkg?.modules) {
          Object.entries(matchedPkg.modules).forEach(([k, v]) => {
            if (v) includedModules.push(k.toUpperCase());
          });
        }
        if (isChannelManagerAddon) {
          includedModules.length = 0;
          includedModules.push("CHANNEL MANAGER");
        } else if (includedModules.length === 0) {
          includedModules.push("FRONT DESK", "GST BILLING", "POS", "REPORTS");
        }

        generatedInvoice = {
          id: `SUB-INV-${Date.now()}`,
          invoiceNumber,
          receiptNumber,
          hotelId: targetPayment.hotelId,
          hotelName: targetHotel?.name || targetPayment.hotelName || targetPayment.hotelId,
          ownerName: targetHotel?.ownerName || targetPayment.directorName || "",
          hotelAddress: targetHotel?.address || "",
          hotelPhone: targetHotel?.phoneNumber || "",
          hotelEmail: targetHotel?.emailAddress || "",
          hotelGst: targetHotel?.gstNumber || "",
          packageId: matchedPkg?.id || targetPayment.packageId,
          packageName: matchedPkg?.name || targetPayment.packageName || `${planKey} Plan`,
          subscriptionPlan: planKey,
          roomCapacityLabel: matchedPkg?.roomTierLabel || targetHotel?.roomTierLimit || "Unlimited Rooms",
          includedModules,
          validFrom: validFromStr,
          validUntil: endDateStr,
          baseAmount,
          gstRate,
          gstAmount,
          cgstAmount,
          sgstAmount,
          totalAmount,
          paymentMethod: targetPayment.paymentMethod || "UPI",
          transactionReference: targetPayment.utrNumber || targetPayment.referenceNo || "",
          paymentStatus: "Paid" as const,
          approvedBy: caller.username || "SuperAdmin",
          createdAt: todayStr,
          notes: `Verified payment receipt #${receiptNumber} (UTR: ${targetPayment.utrNumber || targetPayment.referenceNo || "Verified"})`,
        };

        currentState.hotels = existingHotels.map((h) => {
          if (h && h.id === targetPayment.hotelId) {
            const prevInvoices = Array.isArray(h.subscriptionInvoices) ? h.subscriptionInvoices : [];
            const prevSubPayments = Array.isArray(h.subscriptionPayments) ? h.subscriptionPayments : [];
            const updatedSubPayments = prevSubPayments.map((sp: any) =>
              sp && (sp.id === paymentId || (sp.utrNumber && sp.utrNumber === targetPayment.utrNumber))
                ? {
                    ...sp,
                    status: "Approved",
                    verifiedBy: caller.username || "SuperAdmin",
                    verifiedAt: nowStamp,
                    invoiceId: generatedInvoice.id,
                    invoiceNumber,
                    receiptNumber,
                  }
                : sp
            );

            if (isChannelManagerAddon) {
              updatedHotelRecord = {
                ...h,
                channelManagerEnabled: true,
                channelManagerActivatedAt: todayStr,
                subscriptionInvoices: [
                  { ...generatedInvoice, validUntil: h.subscriptionEndDate || generatedInvoice.validUntil },
                  ...prevInvoices,
                ],
                subscriptionPayments: updatedSubPayments,
              };
              return updatedHotelRecord;
            }

            updatedHotelRecord = {
              ...h,
              status: "Approved",
              packageId: matchedPkg?.id || targetPayment.packageId || h.packageId,
              subscriptionPlan: planKey,
              subscriptionStatus: "Active",
              subscriptionPrice: baseAmount,
              subscriptionActivatedAt: todayStr,
              subscriptionEndDate: endDateStr,
              renewalRequest: h.renewalRequest
                ? {
                    ...h.renewalRequest,
                    status: "Approved",
                    paymentVerificationStatus: "Verified",
                    approvedAt: nowStamp,
                    approvedBy: caller.username || "SuperAdmin",
                  }
                : undefined,
              subscriptionInvoices: [generatedInvoice, ...prevInvoices],
              subscriptionPayments: updatedSubPayments,
            };
            return updatedHotelRecord;
          }
          return h;
        });
        await syncCollectionDocs(db, "hotels", currentState.hotels);
      } else {
        // Rejected or Failed — preserve hotel access rules & data without activating
        currentState.hotels = existingHotels.map((h) => {
          if (h && h.id === targetPayment.hotelId) {
            const prevSubPayments = Array.isArray(h.subscriptionPayments) ? h.subscriptionPayments : [];
            const updatedSubPayments = prevSubPayments.map((sp: any) =>
              sp && (sp.id === paymentId || (sp.utrNumber && sp.utrNumber === targetPayment.utrNumber))
                ? {
                    ...sp,
                    status: decision,
                    verifiedBy: caller.username || "SuperAdmin",
                    verifiedAt: nowStamp,
                    notes: rejectionReason ? `${sp.notes || ""} | ${rejectionReason}`.trim() : sp.notes,
                  }
                : sp
            );
            updatedHotelRecord = {
              ...h,
              renewalRequest: h.renewalRequest
                ? {
                    ...h.renewalRequest,
                    status: decision,
                    paymentVerificationStatus: decision,
                    rejectionReason: rejectionReason || undefined,
                  }
                : undefined,
              subscriptionPayments: updatedSubPayments,
            };
            return updatedHotelRecord;
          }
          return h;
        });
        await syncCollectionDocs(db, "hotels", currentState.hotels);
      }

      const updatedPayments = existingPayments.map((p) =>
        p && p.id === paymentId
          ? {
              ...p,
              status: decision,
              verifiedBy: caller.username || "SuperAdmin",
              verifiedAt: nowStamp,
              invoiceId: generatedInvoice?.id || p.invoiceId,
              invoiceNumber: generatedInvoice?.invoiceNumber || p.invoiceNumber,
              receiptNumber: generatedInvoice?.receiptNumber || p.receiptNumber,
              notes: rejectionReason && decision !== "Approved" ? `${p.notes || ""} | ${rejectionReason}`.trim() : p.notes,
            }
          : p
      );
      if (inOwnerPayments) currentState.ownerPayments = updatedPayments;

      await db.collection("pms_app_state").replaceOne(
        { _id: "FULL_PMS_BACKUP" as any },
        {
          _id: "FULL_PMS_BACKUP" as any,
          data: currentState,
          updatedAt: nowIso,
        },
        { upsert: true }
      );
      if (inOwnerPayments) await syncCollectionDocs(db, "owner_payments", updatedPayments);

      await persistNotificationsBatch(db, [
        {
          id: `NTF-SUB-VER-${paymentId}-${decision}`,
          hotelId: targetPayment.hotelId,
          recipientRole: "All",
          title: `Subscription Payment ${decision}`,
          message:
            decision === "Approved" && isChannelManagerAddon
              ? `Your Channel Manager payment (UTR: ${targetPayment.utrNumber || targetPayment.referenceNo}) was verified. Channel Manager is now active. Tax Invoice ${generatedInvoice?.invoiceNumber || ""} generated.`
              : decision === "Approved"
              ? `Your ${generatedInvoice?.packageName || targetPayment.plan || "SaaS"} subscription payment (UTR: ${targetPayment.utrNumber || targetPayment.referenceNo}) was verified. License active until ${updatedHotelRecord?.subscriptionEndDate || "updated term"}. Tax Invoice ${generatedInvoice?.invoiceNumber || ""} generated.`
              : `Your subscription payment (UTR: ${targetPayment.utrNumber || targetPayment.referenceNo}) was marked as ${decision}${rejectionReason ? `: ${rejectionReason}` : ""}.`,
          type: "subscription",
          severity: decision === "Approved" ? "success" : "error",
          linkPath: "/hotelowner/subscription",
          entityId: paymentId,
          dedupeKey: `${targetPayment.hotelId}:sub_verify:${paymentId}:${decision}`,
        },
      ]);

      const hotelPayment = Array.isArray(updatedHotelRecord?.subscriptionPayments)
        ? updatedHotelRecord.subscriptionPayments.find((p: any) => p && p.id === paymentId)
        : undefined;
      return res.json({
        success: true,
        decision,
        payment: updatedPayments.find((p) => p && p.id === paymentId) || hotelPayment,
        hotel: updatedHotelRecord,
        invoice: generatedInvoice,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: "Failed to verify subscription payment.",
      });
    }
  });
  }
}
