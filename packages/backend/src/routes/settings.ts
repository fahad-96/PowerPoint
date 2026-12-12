import { Router } from "express";
import { prisma } from "../db";
import { managers, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { getAuth } from "../types";
import { asyncHandler, sendSuccess } from "../utils/response";
import { settingsUpdateSchema } from "../validations/settings";

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get("/", asyncHandler(async (req, res) => {
  const { shopId } = getAuth(req);
  const settings = await prisma.settings.upsert({ where: { shopId }, update: {}, create: { shopId } });
  sendSuccess(res, { settings });
}));

settingsRouter.put("/", requireRole(...managers), validate({ body: settingsUpdateSchema }), asyncHandler(async (req, res) => {
  const { shopId } = getAuth(req);
  const settings = await prisma.settings.upsert({ where: { shopId }, update: req.body, create: { ...req.body, shopId } });
  sendSuccess(res, { settings });
}));
settingsRouter.patch("/", requireRole(...managers), validate({ body: settingsUpdateSchema }), asyncHandler(async (req, res) => {
  const { shopId } = getAuth(req);
  const settings = await prisma.settings.upsert({ where: { shopId }, update: req.body, create: { ...req.body, shopId } });
  sendSuccess(res, { settings });
}));
