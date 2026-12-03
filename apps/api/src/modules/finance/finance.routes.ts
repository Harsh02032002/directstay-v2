// HTTP routes of the "finance" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { canRoleApproveExpense, isCapitalContributionType } from "@directstay/shared/billing/financeEngine";
import { claimIdempotencyKey, completeIdempotencyKey, getStateRevision, releaseIdempotencyKey, IdempotencyConflictError } from "../../db/statePersistence";
import { buildLedgerDocsFromStayPayments, upsertPaymentLedgerEntries } from "../payments/payments.service";
import { buildAuthoritativeHubSummary } from "./finance.service";
import { IS_LOCAL_READONLY_SANDBOX, getMongoDatabase, memStateDoc, rawMongoDb, setMemStateDoc, syncCollectionDocs, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerFinanceRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    const { appendFinancialAuditLog, processedFinanceIdempotencyKeys, verifyFinanceAccess } = legacyCtx;
    // ---- moved from legacy/server.ts line 10675
  // 1. GET /api/finance/summary — Hotel-scoped Single Source of Truth Financial Summary
  app.get("/api/finance/summary", async (req, res) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    try {
      const db = await getMongoDatabase();
      const hub = await buildAuthoritativeHubSummary(db, {
        hotelId: auth.effectiveHotelId,
        fromDate: req.query.fromDate ? String(req.query.fromDate) : undefined,
        toDate: req.query.toDate ? String(req.query.toDate) : undefined,
        date: req.query.date ? String(req.query.date) : undefined,
      });
      return res.status(200).json({
        success: true,
        stateRevision: hub.stateRevision,
        hotelId: auth.effectiveHotelId,
        summary: hub.financialSummary,
        billingSummary: hub.billingSummary,
        dayFinancials: hub.dayFinancials,
        cashDrawer: hub.cashDrawer,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to compute hotel financial summary",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10706
  app.get("/api/finance/hub-summary", async (req, res) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }
    try {
      const db = await getMongoDatabase();
      const hub = await buildAuthoritativeHubSummary(db, {
        hotelId: auth.effectiveHotelId,
        fromDate: req.query.fromDate ? String(req.query.fromDate) : undefined,
        toDate: req.query.toDate ? String(req.query.toDate) : undefined,
        date: req.query.date ? String(req.query.date) : undefined,
        lite: String(req.query.scope || '') === 'day',
        includePreviousDay: String(req.query.includePreviousDay || '') === '1',
      });
      return res.status(200).json({ success: true, ...hub });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to compute Finance Hub summary",
      });
    }
  });
    // ---- moved from legacy/server.ts line 10896
  // 2. POST /api/finance/expenses — Create Expense (Separates Recording, Approval & Payment)
  app.post("/api/finance/expenses", async (req, res) => {
    const auth = verifyFinanceAccess(req);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const {
      id,
      category,
      subcategory,
      department,
      vendorId,
      vendorName,
      vendorGstNumber,
      invoiceReference,
      date,
      dueDate,
      description,
      baseAmount,
      taxRate,
      taxAmount,
      amount,
      paymentMethod,
      paymentSource,
      approvalStatus,
      paymentStatus,
      billFileName,
      billFileData,
      notes,
      requestId,
      idempotencyKey,
    } = req.body || {};

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 100_000_000) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Expense amount must be a positive number.",
      });
    }

    const cleanCategory = String(category || "").trim();
    const cleanDescription = String(description || "").trim();
    if (!cleanCategory || !cleanDescription) {
      return res.status(400).json({
        success: false,
        error: "Validation Error: Expense category and description are required.",
      });
    }

    const dedupeToken = String(idempotencyKey || requestId || id || "").trim();
    const dedupeKey = dedupeToken ? `EXP:${auth.effectiveHotelId}:${dedupeToken}` : "";
    if (dedupeKey && processedFinanceIdempotencyKeys.has(dedupeKey)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        error: "Duplicate request: This expense has already been recorded.",
      });
    }

    try {
      const db = await getMongoDatabase();
      let claimRecId: string | null = null;
      if (dedupeKey) {
        const claim = await claimIdempotencyKey({
          db,
          rawDb: rawMongoDb,
          hotelId: auth.effectiveHotelId,
          scope: "fin_expense_create",
          key: dedupeToken,
          isSandbox: IS_LOCAL_READONLY_SANDBOX,
        });
        if (claim.action === "replay" && claim.cachedResponse) {
          return res.status(claim.cachedResponse.status || 201).json(claim.cachedResponse.body);
        }
        claimRecId = claim.recordId || null;
      }

      const routeOut = await withStateWriteLock(async () => {
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingExpenses: any[] = Array.isArray(currentState.expenses)
          ? currentState.expenses
          : [];

        if (
          dedupeToken &&
          existingExpenses.some(
            (e) =>
              e &&
              (e.hotelId || "hotel-1") === auth.effectiveHotelId &&
              (e.id === dedupeToken || e.idempotencyKey === dedupeToken)
          )
        ) {
          return {
            status: 409,
            body: {
              success: false,
              duplicate: true,
              error: "Duplicate expense prevented: An expense with this reference already exists.",
            },
          };
        }

        if (dedupeKey) processedFinanceIdempotencyKeys.add(dedupeKey);

        const nowIso = new Date().toISOString();
        const todayStr = nowIso.slice(0, 10);
        const canApprove = canRoleApproveExpense(auth.caller.role);

        // Phase 5 Rule: Recording an expense defaults to Pending Approval & Unpaid unless caller is an approver who explicitly approved/paid it
        const resolvedApprovalStatus =
          canApprove && approvalStatus === "Approved" ? "Approved" : "Pending";
        const resolvedPaymentStatus =
          resolvedApprovalStatus === "Approved" && paymentStatus === "Paid" ? "Paid" : "Unpaid";

        const totalAmt = Number(parsedAmount.toFixed(2));
        const paidAmt = resolvedPaymentStatus === "Paid" ? totalAmt : 0;
        const outstandingAmt = Number((totalAmt - paidAmt).toFixed(2));

        const expenseId = id ? String(id).trim() : `EXP-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const newExpense = {
          id: expenseId,
          hotelId: auth.effectiveHotelId,
          expenseNo: `EXP-${1000 + existingExpenses.filter((e) => (e?.hotelId || "hotel-1") === auth.effectiveHotelId).length + 1}`,
          department: String(department || "General Operations"),
          category: cleanCategory,
          subcategory: subcategory ? String(subcategory) : undefined,
          vendorId: vendorId ? String(vendorId) : undefined,
          vendorName: vendorName ? String(vendorName).trim() : undefined,
          vendorGstNumber: vendorGstNumber ? String(vendorGstNumber).trim() : undefined,
          invoiceReference: invoiceReference ? String(invoiceReference).trim() : undefined,
          date: date ? String(date).slice(0, 10) : todayStr,
          dueDate: dueDate ? String(dueDate).slice(0, 10) : date ? String(date).slice(0, 10) : todayStr,
          description: cleanDescription,
          baseAmount: baseAmount !== undefined ? Number(baseAmount) : totalAmt - Number(taxAmount || 0),
          taxRate: taxRate !== undefined ? Number(taxRate) : 0,
          taxAmount: taxAmount !== undefined ? Number(taxAmount) : 0,
          gstAmount: taxAmount !== undefined ? Number(taxAmount) : 0,
          amount: totalAmt,
          amountPaid: paidAmt,
          outstandingAmount: outstandingAmt,
          paymentSource: paymentSource || "Bank Account",
          paymentMethod: paymentMethod || "Bank Transfer",
          paymentStatus: resolvedPaymentStatus,
          paidDate: resolvedPaymentStatus === "Paid" ? todayStr : undefined,
          paidBy: resolvedPaymentStatus === "Paid" ? auth.caller.username : undefined,
          approvalStatus: resolvedApprovalStatus,
          status: resolvedApprovalStatus,
          approvedBy: resolvedApprovalStatus === "Approved" ? auth.caller.username : undefined,
          approvedDate: resolvedApprovalStatus === "Approved" ? todayStr : undefined,
          billFileName: billFileName || undefined,
          billFileData: billFileData || undefined,
          notes: notes ? String(notes) : undefined,
          createdBy: auth.caller.username || auth.caller.role,
          idempotencyKey: dedupeToken || expenseId,
          auditHistory: [
            {
              action: "Expense Recorded",
              status: `${resolvedApprovalStatus} / ${resolvedPaymentStatus}`,
              performedBy: `${auth.caller.username} (${auth.caller.role})`,
              dateTime: nowIso.replace("T", " ").slice(0, 19),
              notes: cleanDescription,
            },
          ],
        };

        const updatedExpenses = [newExpense, ...existingExpenses];
        currentState.expenses = updatedExpenses;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          "Expense Created",
          `${auth.caller.username} (${auth.caller.role})`,
          `Recorded expense ${newExpense.expenseNo} (${cleanCategory}) for ₹${totalAmt} [Approval: ${resolvedApprovalStatus}, Payment: ${resolvedPaymentStatus}].`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "expenses", updatedExpenses),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 201,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            expense: newExpense,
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
        error: err?.message || "Failed to record expense",
      });
    }
  });
    // ---- moved from legacy/server.ts line 11117
  // 3. POST /api/finance/expenses/:id/approve — Approve or Reject Expense (RBAC Enforced; Does NOT Auto-Pay!)
  app.post("/api/finance/expenses/:id/approve", async (req, res) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Manager", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const targetId = String(req.params.id || "").trim();
    const { decision, notes } = req.body || {};
    const resolvedDecision = decision === "Rejected" ? "Rejected" : "Approved";

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingExpenses: any[] = Array.isArray(currentState.expenses)
          ? currentState.expenses
          : [];

        const expIndex = existingExpenses.findIndex(
          (e) => e && (e.id === targetId || e.expenseNo === targetId)
        );
        if (expIndex === -1) {
          return {
            status: 404,
            body: { success: false, error: `Expense "${targetId}" not found.` },
          };
        }

        const targetExp = existingExpenses[expIndex];
        if ((targetExp.hotelId || "hotel-1") !== auth.effectiveHotelId) {
          return {
            status: 403,
            body: { success: false, error: "Forbidden: Cross-hotel expense approval is blocked." },
          };
        }

        const nowIso = new Date().toISOString();
        const todayStr = nowIso.slice(0, 10);

        const prevPayStatus = targetExp.paymentStatus || "Unpaid";
        const totalAmt = Number(targetExp.amount || 0);
        const paidAmt = prevPayStatus === "Paid" ? totalAmt : Number(targetExp.amountPaid || 0);
        const outstandingAmt =
          resolvedDecision === "Rejected" ? 0 : Math.max(0, Number((totalAmt - paidAmt).toFixed(2)));

        const prevHistory = Array.isArray(targetExp.auditHistory) ? targetExp.auditHistory : [];
        const updatedExpense = {
          ...targetExp,
          approvalStatus: resolvedDecision,
          status: resolvedDecision,
          approvedBy: `${auth.caller.username} (${auth.caller.role})`,
          approvedDate: todayStr,
          approvalNotes: notes ? String(notes) : targetExp.approvalNotes,
          paymentStatus: resolvedDecision === "Rejected" ? "Unpaid" : prevPayStatus,
          amountPaid: paidAmt,
          outstandingAmount: outstandingAmt,
          auditHistory: [
            ...prevHistory,
            {
              action: `Expense ${resolvedDecision}`,
              status: `${resolvedDecision} / ${prevPayStatus}`,
              performedBy: `${auth.caller.username} (${auth.caller.role})`,
              dateTime: nowIso.replace("T", " ").slice(0, 19),
              notes: notes ? String(notes) : `Marked ${resolvedDecision}`,
            },
          ],
        };

        const updatedExpenses = [...existingExpenses];
        updatedExpenses[expIndex] = updatedExpense;
        currentState.expenses = updatedExpenses;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          `Expense ${resolvedDecision}`,
          `${auth.caller.username} (${auth.caller.role})`,
          `Expense ${updatedExpense.expenseNo || updatedExpense.id} (₹${totalAmt}) was ${resolvedDecision}. Payment status remains "${updatedExpense.paymentStatus}".`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "expenses", updatedExpenses),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 200,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            expense: updatedExpense,
            auditLog: auditEntry,
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to update expense approval status",
      });
    }
  });
    // ---- moved from legacy/server.ts line 11232
  // 4. POST /api/finance/expenses/:id/pay — Record Full or Partial Payment on an Approved Expense
  app.post("/api/finance/expenses/:id/pay", async (req, res) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Manager", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const targetId = String(req.params.id || "").trim();
    const { amount, paymentMethod, paymentSource, referenceNo, notes, requestId } = req.body || {};

    const dedupeKey = requestId ? `EXPPAY:${auth.effectiveHotelId}:${String(requestId).trim()}` : "";
    if (dedupeKey && processedFinanceIdempotencyKeys.has(dedupeKey)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        error: "Duplicate payment prevented: This expense payment request was already processed.",
      });
    }

    try {
      const result = await withStateWriteLock(async () => {
        const db = await getMongoDatabase();
        const doc = await db
          .collection("pms_app_state")
          .findOne({ _id: "FULL_PMS_BACKUP" as any });
        const currentState = doc && doc.data ? doc.data : {};
        const existingExpenses: any[] = Array.isArray(currentState.expenses)
          ? currentState.expenses
          : [];

        const expIndex = existingExpenses.findIndex(
          (e) => e && (e.id === targetId || e.expenseNo === targetId)
        );
        if (expIndex === -1) {
          return {
            status: 404,
            body: { success: false, error: `Expense "${targetId}" not found.` },
          };
        }

        const targetExp = existingExpenses[expIndex];
        if ((targetExp.hotelId || "hotel-1") !== auth.effectiveHotelId) {
          return {
            status: 403,
            body: { success: false, error: "Forbidden: Cross-hotel expense payment is blocked." },
          };
        }

        const approval = targetExp.approvalStatus || targetExp.status || "Pending";
        if (approval !== "Approved") {
          return {
            status: 400,
            body: {
              success: false,
              error: `Validation Error: Cannot disburse payment for an expense with status "${approval}". Expense must be Approved first.`,
            },
          };
        }

        const totalAmt = Number(targetExp.amount || 0);
        const prevPaid =
          targetExp.paymentStatus === "Paid" ? totalAmt : Number(targetExp.amountPaid || 0);
        const remainingBefore = Math.max(0, Number((totalAmt - prevPaid).toFixed(2)));

        if (remainingBefore <= 0.01) {
          return {
            status: 409,
            body: {
              success: false,
              duplicate: true,
              error: "Duplicate payment prevented: This expense is already fully paid.",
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
        const todayStr = nowIso.slice(0, 10);
        const newPaid = Number((prevPaid + payAmt).toFixed(2));
        const newOutstanding = Math.max(0, Number((totalAmt - newPaid).toFixed(2)));
        const newPayStatus = newOutstanding <= 0.01 ? "Paid" : "Partially Paid";
        const chosenMethod = String(paymentMethod || targetExp.paymentMethod || "Bank Transfer");
        const chosenSource = String(paymentSource || targetExp.paymentSource || "Bank Account");

        const prevHistory = Array.isArray(targetExp.auditHistory) ? targetExp.auditHistory : [];
        const updatedExpense = {
          ...targetExp,
          amountPaid: newPaid,
          outstandingAmount: newOutstanding,
          paymentStatus: newPayStatus,
          paymentMethod: chosenMethod,
          paymentSource: chosenSource,
          paidDate: todayStr,
          paidBy: `${auth.caller.username} (${auth.caller.role})`,
          paymentReference: referenceNo ? String(referenceNo) : targetExp.paymentReference,
          auditHistory: [
            ...prevHistory,
            {
              action: "Expense Payment Disbursed",
              status: `Approved / ${newPayStatus}`,
              performedBy: `${auth.caller.username} (${auth.caller.role})`,
              dateTime: nowIso.replace("T", " ").slice(0, 19),
              notes: `Paid ₹${payAmt} via ${chosenMethod}. Remaining payable: ₹${newOutstanding}.`,
            },
          ],
        };

        const updatedExpenses = [...existingExpenses];
        updatedExpenses[expIndex] = updatedExpense;
        currentState.expenses = updatedExpenses;
        currentState._stateRevision = getStateRevision(currentState) + 1;

        if (chosenMethod.toLowerCase().includes("petty") || chosenSource.toLowerCase().includes("petty")) {
          const existingPetty: any[] = Array.isArray(currentState.pettyCash) ? currentState.pettyCash : [];
          const pcEntry = {
            id: `PC-EXP-${Date.now()}`,
            hotelId: auth.effectiveHotelId,
            date: todayStr,
            type: "Outflow",
            category: updatedExpense.category,
            amount: payAmt,
            handler: auth.caller.username,
            notes: `[${updatedExpense.expenseNo || updatedExpense.id}] ${updatedExpense.description}`,
            approvedBy: updatedExpense.approvedBy || auth.caller.username,
            sourceType: "expense",
            sourceId: updatedExpense.id,
          };
          currentState.pettyCash = [pcEntry, ...existingPetty];
        }

        const auditEntry = appendFinancialAuditLog(
          currentState,
          auth.effectiveHotelId,
          "Expense Payment Recorded",
          `${auth.caller.username} (${auth.caller.role})`,
          `Disbursed ₹${payAmt} via ${chosenMethod} for expense ${updatedExpense.expenseNo || updatedExpense.id}. Status: ${newPayStatus} (Remaining: ₹${newOutstanding}).`
        );

        await db.collection("pms_app_state").replaceOne(
          { _id: "FULL_PMS_BACKUP" as any },
          { _id: "FULL_PMS_BACKUP" as any, data: currentState, updatedAt: nowIso },
          { upsert: true }
        );
        setMemStateDoc({ _id: "FULL_PMS_BACKUP", data: { ...currentState }, updatedAt: nowIso });
        await Promise.all([
          syncCollectionDocs(db, "expenses", updatedExpenses),
          syncCollectionDocs(db, "audit_logs", currentState.auditLogs),
        ]);

        return {
          status: 200,
          body: {
            success: true,
            stateRevision: currentState._stateRevision,
            expense: updatedExpense,
            auditLog: auditEntry,
          },
        };
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      if (dedupeKey) processedFinanceIdempotencyKeys.delete(dedupeKey);
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to record expense payment",
      });
    }
  });
    // ---- moved from legacy/server.ts line 11417
  // 5. POST /api/finance/invoices/:id/pay — Record Full or Partial Payment on a Guest Invoice
  app.post("/api/finance/invoices/:id/pay", async (req, res) => {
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
        const todayStr = nowIso.slice(0, 10);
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
  });
    // ---- moved from legacy/server.ts line 11633
  // 6. POST /api/finance/purchases/:id/pay — Record Supplier Payment on an Inventory Purchase
  app.post("/api/finance/purchases/:id/pay", async (req, res) => {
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
        const todayStr = nowIso.slice(0, 10);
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
  });
    // ---- moved from legacy/server.ts line 11778
  // 7. POST /api/finance/owner-transactions — Record Owner Capital Contribution or Owner Drawing
  app.post("/api/finance/owner-transactions", async (req, res) => {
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
        const todayStr = nowIso.slice(0, 10);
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
  });
    // ---- moved from legacy/server.ts line 11904
  // 8. POST /api/finance/gateway/sync — Synchronize Razorpay / Payment Gateway Payments & Settlements safely with deduplication
  app.post("/api/finance/gateway/sync", async (req, res) => {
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
  });
    // ---- moved from legacy/server.ts line 11958
  // 9. POST /api/finance/gateway/webhook — Idempotent Razorpay Webhook Receiver
  app.post("/api/finance/gateway/webhook", async (req, res) => {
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
  });
  }
}
