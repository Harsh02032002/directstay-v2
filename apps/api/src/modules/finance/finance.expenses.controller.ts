import type { Request, Response } from "express";
import { canRoleApproveExpense } from "@directstay/shared/billing/financeEngine";
import { getTodayIst } from "@directstay/shared/dates/reportingDates";
import { claimIdempotencyKey, completeIdempotencyKey, getStateRevision, releaseIdempotencyKey, IdempotencyConflictError } from "../../db/statePersistence";
import { buildAuthoritativeHubSummary } from "./finance.service";
import { IS_LOCAL_READONLY_SANDBOX, getMongoDatabase, rawMongoDb, setMemStateDoc, syncCollectionDocs, withStateWriteLock } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function createFinanceExpensesController(legacyCtx: LegacyRouteContext) {
  const { appendFinancialAuditLog, processedFinanceIdempotencyKeys, verifyFinanceAccess } = legacyCtx;

  const getFinanceSummary = async (req: Request, res: Response) => {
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
  };

  const getFinanceHubSummary = async (req: Request, res: Response) => {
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
  };

  const createFinanceExpense = async (req: Request, res: Response) => {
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
        const todayStr = getTodayIst();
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
  };

  const approveFinanceExpense = async (req: Request, res: Response) => {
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
        const todayStr = getTodayIst();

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
  };

  const payFinanceExpense = async (req: Request, res: Response) => {
    const auth = verifyFinanceAccess(req, ["SuperAdmin", "Owner", "Admin", "Manager", "Accounts"]);
    if (!auth.ok || !auth.caller || !auth.effectiveHotelId) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    const targetId = String(req.params.id || "").trim();
    const { amount, paymentMethod, paymentSource, referenceNo, notes: _notes, requestId } = req.body || {};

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
        const todayStr = getTodayIst();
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
  };

  return { getFinanceSummary, getFinanceHubSummary, createFinanceExpense, approveFinanceExpense, payFinanceExpense };
}
