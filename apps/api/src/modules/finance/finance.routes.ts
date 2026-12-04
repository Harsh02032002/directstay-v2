// HTTP routes of the "finance" area — thin route registration delegating to finance controllers.
import type { Express } from "express";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { createFinanceExpensesController } from "./finance.expenses.controller";
import { createFinanceSettlementsController } from "./finance.settlements.controller";

export function registerFinanceRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot !== "main") return;
  const expenses = createFinanceExpensesController(legacyCtx);
  const settlements = createFinanceSettlementsController(legacyCtx);

  app.get("/api/finance/summary", expenses.getFinanceSummary);
  app.get("/api/finance/hub-summary", expenses.getFinanceHubSummary);
  app.post("/api/finance/expenses", expenses.createFinanceExpense);
  app.post("/api/finance/expenses/:id/approve", expenses.approveFinanceExpense);
  app.post("/api/finance/expenses/:id/pay", expenses.payFinanceExpense);
  app.post("/api/finance/invoices/:id/pay", settlements.payFinanceInvoice);
  app.post("/api/finance/purchases/:id/pay", settlements.payFinancePurchase);
  app.post("/api/finance/owner-transactions", settlements.createFinanceOwnerTransaction);
  app.post("/api/finance/gateway/sync", settlements.syncFinanceGateway);
  app.post("/api/finance/gateway/webhook", settlements.handleFinanceGatewayWebhook);
}
