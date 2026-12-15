import { Router } from "express";
import { z } from "zod";
import { allRoles, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { cashBookReport, dashboardReport, dayBookReport, gstr1Report, gstr3bReport, profitLossReport, salesPurchaseAnalytics, stockMovementReport, stockReport } from "../services/reports";
import { getAuth } from "../types";
import { asyncHandler, sendSuccess } from "../utils/response";
import { dateQuery } from "../validations/common";

export const reportRouter = Router();
reportRouter.use(requireAuth, requireRole(...allRoles));

function dates(req: import("express").Request): z.infer<typeof dateQuery> {
  return req.query as unknown as z.infer<typeof dateQuery>;
}

reportRouter.get("/dashboard", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  const auth = getAuth(req);
  sendSuccess(res, await dashboardReport(auth.shopId, startDate, endDate, auth.role === "OWNER"));
}));
reportRouter.get("/gstr1", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await gstr1Report(getAuth(req).shopId, startDate, endDate));
}));
reportRouter.get("/gstr3b", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await gstr3bReport(getAuth(req).shopId, startDate, endDate));
}));
reportRouter.get("/stock", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await stockReport(getAuth(req).shopId, startDate, endDate));
}));
reportRouter.get("/profit-loss", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await profitLossReport(getAuth(req).shopId, startDate, endDate));
}));
reportRouter.get("/sales-purchases", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await salesPurchaseAnalytics(getAuth(req).shopId, startDate, endDate));
}));
reportRouter.get("/daybook", validate({ query: dateQuery }), asyncHandler(async (req, res) => {
  const { startDate, endDate } = dates(req);
  sendSuccess(res, await dayBookReport(getAuth(req).shopId, startDate, endDate));
}));
const stockMovementQuery = dateQuery.extend({ search: z.string().trim().max(120).optional() });
reportRouter.get("/stock-movements", validate({ query: stockMovementQuery }), asyncHandler(async (req, res) => {
  const query = req.query as unknown as z.infer<typeof stockMovementQuery>;
  sendSuccess(res, await stockMovementReport(getAuth(req).shopId, query.startDate, query.endDate, query.search));
}));
const cashBookQuery = dateQuery.extend({
  paymentMode: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "ADJUSTMENT", "OTHER"]).optional(),
});
reportRouter.get("/cashbook", requireRole("OWNER", "MANAGER", "ACCOUNTANT"), validate({ query: cashBookQuery }), asyncHandler(async (req, res) => {
  const query = req.query as unknown as z.infer<typeof cashBookQuery>;
  sendSuccess(res, await cashBookReport(getAuth(req).shopId, query.startDate, query.endDate, query.paymentMode));
}));
