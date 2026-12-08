import type { Request, Response } from "express";
import { isCapitalContributionType } from "@directstay/shared/billing/financeEngine";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";
import { claimIdempotencyKey, completeIdempotencyKey, getStateRevision, releaseIdempotencyKey, IdempotencyConflictError } from "../../db/statePersistence";
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from "../payments/payments.service";
import { IS_LOCAL_READONLY_SANDBOX, getMongoDatabase, rawMongoDb, setMemStateDoc, syncCollectionDocs, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createFinanceSettlementsController(legacyCtx: LegacyRouteContext) {
  const { appendFinancialAuditLog, processedFinanceIdempotencyKeys, verifyFinanceAccess } = legacyCtx;

  const payFinanceInvoice = async (req: Request, res: Response) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const targetId = String(req.params.id || "").trim();
    const { amount, paymentMethod, referenceNo, notes, requestId } = req.body || {};

    const dedupeKey = requestId ? `INVPAY:${auth.effectiveHotelId}:${String(requestId).trim()}` : "";
    if (dedupeKey && processedFinanceIdempotencyKeys.has(dedupeKey)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        error: "Duplicate payment prevented: This invoice payment was already processed.",
      });
    }

    try {
      const db = await getMongoDatabase();
      let claimRecId: string | null = null;
      if (requestId) {
        const claim = await claimIdempotencyKey({
          db,
          rawDb: rawMongoDb,
          hotelId: auth.effectiveHotelId,
          scope: "fin_inv_pay",
          key: String(requestId).trim(),
          isSandbox: IS_LOCAL_READONLY_SANDBOX,
        });
        if (claim.action === "replay" && claim.cachedResponse) {
          return res.status(claim.cachedResponse.status || 200).json(claim.cachedResponse.body);
        }
        claimRecId = claim.recordId || null;
      }

      const routeOut = await withStateWriteLock(async () => {
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingInvoices: any[] = Array.isArray(currentState.invoices)
          ? currentState.invoices
          : [];

        const invIndex = existingInvoices.findIndex(
          (i) => i && (i.id === targetId || i.invoiceNumber === targetId)
        );
        if (invIndex === -1) {
          return {
            status: 404,
            body: { success: false, error: `Invoice "${targetId}" not found.` },
          };
        }

        const targetInv = existingInvoices[invIndex];
        if ((targetInv.hotelId || "hotel-1") !== auth.effectiveHotelId) {
          return {
            status: 403,
            body: { success: false, error: "Forbidden: Cross-hotel invoice settlement is blocked." },
          };
        }

        const finalAmt = Math.max(0, Number(targetInv.finalAmount ?? targetInv.totalAmount ?? 0));
        let prevPaid = 0;
        if (targetInv.amountPaid !== undefined && targetInv.amountPaid !== null) {
          prevPaid = Number(targetInv.amountPaid);
        } else if (targetInv.isPaid || targetInv.paymentStatus === "Paid") {
          prevPaid = finalAmt;
        } else if (targetInv.pendingAmount !== undefined && targetInv.pendingAmount !== null) {
          prevPaid = Math.max(0, finalAmt - Number(targetInv.pendingAmount));
        } else if (targetInv.advancePaid !== undefined && targetInv.advancePaid !== null) {
          prevPaid = Number(targetInv.advancePaid);
        }

        const remainingBefore = Math.max(0, Number((finalAmt - prevPaid).toFixed(2)));
        if (remainingBefore <= 0.01) {
          return {
            status: 409,
            body: {
              success: false,
              duplicate: true,
              error: "Duplicate payment prevented: Invoice is already settled in full.",
            },
          };
        }

        const payAmt =
          amount !== undefined && amount !== null
            ? Number(Number(amount).toFixed(2))
            : remainingBefore;

        if (!Number.isFinite(payAmt) || payAmt <= 0 || payAmt > remainingBefore + 0.01) {
          return {
            status: 400,
            body: {
              success: false,
              error: `Validation Error: Payment amount (₹${payAmt}) must be positive and cannot exceed remaining receivable (₹${remainingBefore}).`,
            },
          };
        }

        if (dedupeKey) processedFinanceIdempotencyKeys.add(dedupeKey);

        const nowIso = new Date().toISOString();
        const todayStr = getTodayIst();
        const newPaid = Number((prevPaid + payAmt).toFixed(2));
        const newOutstanding = Math.max(0, Number((finalAmt - newPaid).toFixed(2)));
        const isNowFullyPaid = newOutstanding <= 0.01;
        const chosenMethod = String(paymentMethod || targetInv.paymentMethod || "Cash");
        const newPayId = `PAY-INV-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

        const prevHistory = Array.isArray(targetInv.paymentHistory) ? [...targetInv.paymentHistory] : [];
        if (prevHistory.length === 0 && prevPaid > 0) {
          prevHistory.push({
            id: `PH-INIT-${targetInv.id}`,
            amount: prevPaid,
            paymentMethod: targetInv.paymentMethod || "Cash",
            date: (targetInv.dateCreated || todayStr).slice(0, 10),
            notes: "Initial / Advance Payment",
          });
        }

        const newPayRow = {
          id: newPayId,
          amount: payAmt,
          paymentMethod: chosenMethod,
          date: todayStr,
          referenceNo: referenceNo ? String(referenceNo) : undefined,
          recordedBy: `${auth.caller.username} (${auth.caller.role})`,
          notes: notes ? String(notes) : isNowFullyPaid ? "Final Invoice Settlement" : "Partial Invoice Payment",
        };
        prevHistory.push(newPayRow);

        const updatedInvoice = {
          ...targetInv,
          paidAmount: newPaid,
          amountPaid: newPaid,
          outstandingAmount: newOutstanding,
          pendingAmount: newOutstanding,
          isPaid: isNowFullyPaid,
          paymentStatus: isNowFullyPaid ? "Paid" : "Partially Paid",
          paymentMethod: chosenMethod,
          paymentHistory: prevHistory,
        };

        const updatedInvoices = [...existingInvoices];
        updatedInvoices[invIndex] = updatedInvoice;
        currentState.invoices = updatedInvoices;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        const stayKey = String(targetInv.bookingId || targetInv.checkInId || targetInv.id);
        await upsertPaymentLedgerEntries(
          db,
          buildLedgerDocsFromStayPayments({
            hotelId: auth.effectiveHotelId,
            stayKey,
            bookingId: targetInv.bookingId,
            checkinId: targetInv.checkInId,
            invoiceId: updatedInvoice.id,
            invoiceNumber: updatedInvoice.invoiceNumber,
            defaultEntryType: "invoice_payment",
            recordedBy: `${auth.caller.username} (${auth.caller.role})`,
            nowIso,
            payments: [newPayRow],
          })
        );

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          "Invoice Payment Received",
          `${auth.caller.username} (${auth.caller.role})`,
          `Collected ₹${payAmt} via ${chosenMethod} against Invoice ${updatedInvoice.invoiceNumber || updatedInvoice.id} (${updatedInvoice.guestName}). Total Paid: ₹${newPaid}, Remaining Receivable: ₹${newOutstanding}.`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "invoices", updatedInvoices),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 200,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            invoice: updatedInvoice,
            auditLog: auditEntry,
          },
        };
      });

      if (claimRecId) {
        if (routeOut.status >= 200 && routeOut.status < 300) {
          await completeIdempotencyKey({ db, rawDb: rawMongoDb, recordId: claimRecId, response: routeOut, isSandbox: IS_LOCAL_READONLY_SANDBOX });
        } else {
          await releaseIdempotencyKey({ db, rawDb: rawMongoDb, recordId: claimRecId, isSandbox: IS_LOCAL_READONLY_SANDBOX });
        }
      }
      return res.status(routeOut.status).json(routeOut.body);
    } catch (err: any) {
      if (dedupeKey) processedFinanceIdempotencyKeys.delete(dedupeKey);
      return res.status(err instanceof IdempotencyConflictError ? 409 : 500).json({
        success: false,
        error: err?.message || "Failed to record invoice payment",
      });
    }
  };

  const payFinancePurchase = async (req: Request, res: Response) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Manager", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const targetId = String(req.params.id || "").trim();
    const { amount, paymentMethod, referenceNo, requestId } = req.body || {};

    const dedupeKey = requestId ? `PURPAY:${auth.effectiveHotelId}:${String(requestId).trim()}` : "";
    if (dedupeKey && processedFinanceIdempotencyKeys.has(dedupeKey)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        error: "Duplicate payment prevented: This supplier payment was already processed.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingPurchases: any[] = Array.isArray(currentState.inventoryPurchases)
          ? currentState.inventoryPurchases
          : [];

        const purIndex = existingPurchases.findIndex(
          (p) => p && (p.id === targetId || p.purchaseNumber === targetId)
        );
        if (purIndex === -1) {
          return {
            status: 404,
            body: { success: false, error: `Inventory Purchase "${targetId}" not found.` },
          };
        }

        const targetPur = existingPurchases[purIndex];
        if ((targetPur.hotelId || "hotel-1") !== auth.effectiveHotelId) {
          return {
            status: 403,
            body: { success: false, error: "Forbidden: Cross-hotel supplier payment is blocked." },
          };
        }

        const grandTotal = Math.max(0, Number(targetPur.grandTotal || 0));
        const prevPaid =
          String(targetPur.paymentStatus || "").toLowerCase() === "paid"
            ? grandTotal
            : Number(targetPur.amountPaid || 0);
        const remainingBefore = Math.max(0, Number((grandTotal - prevPaid).toFixed(2)));

        if (remainingBefore <= 0.01) {
          return {
            status: 409,
            body: {
              success: false,
              duplicate: true,
              error: "Duplicate payment prevented: Inventory purchase bill is already fully paid.",
            },
          };
        }

        const payAmt =
          amount !== undefined && amount !== null
            ? Number(Number(amount).toFixed(2))
            : remainingBefore;

        if (!Number.isFinite(payAmt) || payAmt <= 0 || payAmt > remainingBefore + 0.01) {
          return {
            status: 400,
            body: {
              success: false,
              error: `Validation Error: Payment amount (₹${payAmt}) must be positive and cannot exceed remaining payable (₹${remainingBefore}).`,
            },
          };
        }

        if (dedupeKey) processedFinanceIdempotencyKeys.add(dedupeKey);

        const nowIso = new Date().toISOString();
        const todayStr = getTodayIst();
        const newPaid = Number((prevPaid + payAmt).toFixed(2));
        const newOutstanding = Math.max(0, Number((grandTotal - newPaid).toFixed(2)));
        const newStatus = newOutstanding <= 0.01 ? "Paid" : "Partially Paid";
        const chosenMethod = String(paymentMethod || targetPur.paymentMethod || "Bank Transfer");

        const updatedPurchase = {
          ...targetPur,
          amountPaid: newPaid,
          outstandingAmount: newOutstanding,
          paymentStatus: newStatus,
          paymentMethod: chosenMethod,
          paidDate: todayStr,
          paidBy: `${auth.caller.username} (${auth.caller.role})`,
          paymentReference: referenceNo ? String(referenceNo) : targetPur.paymentReference,
        };

        const updatedPurchases = [...existingPurchases];
        updatedPurchases[purIndex] = updatedPurchase;
        currentState.inventoryPurchases = updatedPurchases;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          "Supplier Purchase Payment Recorded",
          `${auth.caller.username} (${auth.caller.role})`,
          `Paid ₹${payAmt} via ${chosenMethod} to supplier "${updatedPurchase.supplierName}" for PO ${updatedPurchase.purchaseNumber}. Remaining Payable: ₹${newOutstanding}.`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "inventory_purchases", updatedPurchases),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 200,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            purchase: updatedPurchase,
            auditLog: auditEntry,
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      if (dedupeKey) processedFinanceIdempotencyKeys.delete(dedupeKey);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to record supplier payment",
      });
    }
  };

  const createFinanceOwnerTransaction = async (req: Request, res: Response) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const {
      id,
      date,
      directorName,
      type,
      category,
      amount,
      paymentMethod,
      bankAccountName,
      notes,
      referenceNo,
      requestId,
    } = req.body || {};

    const parsedAmount = Math.abs(Number(amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 500_000_000) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Transaction amount must be a positive number.",
      });
    }

    const cleanDirector = String(directorName || "").trim();
    const cleanType = String(type || "").trim();
    if (!cleanDirector || !cleanType) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Director/Owner name and transaction type are required.",
      });
    }

    const dedupeToken = String(requestId || id || "").trim();
    const dedupeKey = dedupeToken ? `OWN:${auth.effectiveHotelId}:${dedupeToken}` : "";
    if (dedupeKey && processedFinanceIdempotencyKeys.has(dedupeKey)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        error: "Duplicate transaction prevented: This owner equity entry was already saved.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingOwnerPayments: any[] = Array.isArray(currentState.ownerPayments)
          ? currentState.ownerPayments
          : [];

        if (dedupeKey) processedFinanceIdempotencyKeys.add(dedupeKey);

        const nowIso = new Date().toISOString();
        const todayStr = getTodayIst();
        const isCapital = isCapitalContributionType(cleanType, category);
        const resolvedCat = isCapital ? "Capital Contribution" : "Owner Drawing";

        const newEntry = {
          id: id ? String(id).trim() : `OWN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          hotelId: auth.effectiveHotelId,
          date: date ? String(date).slice(0, 10) : todayStr,
          directorName: cleanDirector,
          type: cleanType,
          category: resolvedCat,
          amount: Number(parsedAmount.toFixed(2)),
          paymentMethod: String(paymentMethod || "Bank Transfer"),
          bankAccountName: bankAccountName ? String(bankAccountName) : undefined,
          notes: String(notes || `${resolvedCat} (${cleanType})`),
          referenceNo: referenceNo ? String(referenceNo) : undefined,
          recordedBy: `${auth.caller.username} (${auth.caller.role})`,
          status: "Completed",
          idempotencyKey: dedupeToken || undefined,
        };

        const updatedOwnerPayments = [newEntry, ...existingOwnerPayments];
        currentState.ownerPayments = updatedOwnerPayments;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          `Owner ${resolvedCat}`,
          `${auth.caller.username} (${auth.caller.role})`,
          `Recorded ${resolvedCat} ("${cleanType}") of ₹${newEntry.amount} for ${cleanDirector} via ${newEntry.paymentMethod}. Excluded from hotel operating revenue.`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "owner_payments", updatedOwnerPayments),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 201,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            entry: newEntry,
            auditLog: auditEntry,
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      if (dedupeKey) processedFinanceIdempotencyKeys.delete(dedupeKey);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to record owner equity transaction",
      });
    }
  };

  const syncFinanceGateway = async (req: Request, res: Response) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Manager", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const { keyId, keySecret } = req.body || {};
    const resolvedKeyId = String(keyId || process.env.RAZORPAY_KEY_ID || "").trim();
    const resolvedKeySecret = String(keySecret || process.env.RAZORPAY_KEY_SECRET || "").trim();

    if (!resolvedKeyId || !resolvedKeySecret) {
      return res.status(200).json({
        success: true,
        configured: false,
        syncedPayments: [],
        syncedSettlements: [],
        message: "Razorpay API Secret is not configured on the server. Local PMS gateway transactions (Razorpay, UPI, Card, Online) are active and ready for settlement reconciliation.",
      });
    }

    try {
      const basicAuth = Buffer.from(`${resolvedKeyId}:${resolvedKeySecret}`).toString("base64");
      const headers = {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      };

      const [paymentsRes, settlementsRes] = await Promise.all([
        fetch("https://api.razorpay.com/v1/payments?count=50", { headers }).catch(() => null),
        fetch("https://api.razorpay.com/v1/settlements?count=50", { headers }).catch(() => null),
      ]);

      const paymentsJson: any = paymentsRes && paymentsRes.ok ? await paymentsRes.json().catch(() => ({})) : {};
      const settlementsJson: any = settlementsRes && settlementsRes.ok ? await settlementsRes.json().catch(() => ({})) : {};

      const rawPayments: any[] = Array.isArray(paymentsJson?.items) ? paymentsJson.items : [];
      const rawSettlements: any[] = Array.isArray(settlementsJson?.items) ? settlementsJson.items : [];

      return res.status(200).json({
        success: true,
        configured: true,
        syncedPayments: rawPayments,
        syncedSettlements: rawSettlements,
        message: `Synchronized ${rawPayments.length} payment(s) and ${rawSettlements.length} settlement(s) from Razorpay.`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to synchronize with Razorpay API",
      });
    }
  };

  const handleFinanceGatewayWebhook = async (req: Request, res: Response) => {
    const eventId = String(req.headers["x-razorpay-event-id"] || req.body?.event_id || "").trim();
    const eventType = String(req.body?.event || "").trim();
    if (eventId && processedFinanceIdempotencyKeys.has(`RZP_WEBHOOK:${eventId}`)) {
      return res.status(200).json({ success: true, duplicate: true });
    }
    if (eventId) {
      processedFinanceIdempotencyKeys.add(`RZP_WEBHOOK:${eventId}`);
    }
    return res.status(200).json({
      success: true,
      event: eventType || "acknowledged",
    });
  };

  return { payFinanceInvoice, payFinancePurchase, createFinanceOwnerTransaction, syncFinanceGateway, handleFinanceGatewayWebhook };
}
