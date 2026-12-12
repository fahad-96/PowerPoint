import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { prisma } from "../db";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { getAuth } from "../types";
import { activeSessionFilter } from "../services/sessions";
import { AppError } from "../utils/errors";
import { asyncHandler, paginated, sendSuccess } from "../utils/response";
import { tokenSearchClauses } from "../utils/search";
import { idParams, paginationQuery } from "../validations/common";
import { resetPasswordSchema, userCreateSchema, userUpdateSchema } from "../validations/user";

export const userRouter = Router();
userRouter.use(requireAuth, requireRole("OWNER"));
const safeUserSelect = { id: true, shopId: true, name: true, email: true, phone: true, role: true, isActive: true, lastLoginAt: true, createdAt: true, updatedAt: true } satisfies Prisma.UserSelect;

userRouter.get("/", validate({ query: paginationQuery }), asyncHandler(async (req, res) => {
  const query = req.query as unknown as import("zod").infer<typeof paginationQuery>;
  const where: Prisma.UserWhereInput = { shopId: getAuth(req).shopId, ...(query.search ? { AND: tokenSearchClauses(["name", "email", "phone"], query.search) as Prisma.UserWhereInput[] } : {}) };
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, select: safeUserSelect, orderBy: { createdAt: query.sortOrder }, skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.user.count({ where }),
  ]);
  sendSuccess(res, paginated(items, total, query.page, query.limit));
}));

userRouter.post("/", validate({ body: userCreateSchema }), asyncHandler(async (req, res) => {
  const { shopId } = getAuth(req);
  const input = req.body as import("zod").infer<typeof userCreateSchema>;
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AppError("An account with this email already exists", 409, "EMAIL_EXISTS");
  const password = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({ data: { ...input, password, shopId }, select: safeUserSelect });
  sendSuccess(res, { user }, 201);
}));

userRouter.get("/:id", validate({ params: idParams }), asyncHandler(async (req, res) => {
  const user = await prisma.user.findFirst({ where: { id: String(req.params.id), shopId: getAuth(req).shopId }, select: safeUserSelect });
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  sendSuccess(res, { user });
}));

async function ensureOwnerRemain(shopId: string, userId: string, nextRole?: string, nextActive?: boolean) {
  const current = await prisma.user.findFirst({ where: { id: userId, shopId } });
  if (!current) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  if (current.role === "OWNER" && (nextActive === false || (nextRole && nextRole !== "OWNER"))) {
    const owners = await prisma.user.count({ where: { shopId, role: "OWNER", isActive: true, id: { not: userId } } });
    if (owners === 0) throw new AppError("The shop must retain at least one active owner", 409, "LAST_OWNER");
  }
  return current;
}

const update = asyncHandler(async (req: import("express").Request, res: import("express").Response) => {
  const { shopId, userId: actorId } = getAuth(req);
  const input = req.body as import("zod").infer<typeof userUpdateSchema>;
  const existing = await ensureOwnerRemain(shopId, String(req.params.id), input.role, input.isActive);
  if (existing.id === actorId && input.isActive === false) throw new AppError("You cannot deactivate your own account", 409, "SELF_DEACTIVATION");
  if (input.email) {
    const duplicate = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (duplicate && duplicate.id !== existing.id) throw new AppError("An account with this email already exists", 409, "EMAIL_EXISTS");
  }
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({ where: { id: existing.id }, data: input, select: safeUserSelect });
    if (input.isActive === false) await tx.userSession.updateMany({ where: { userId: existing.id, shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } });
    return updated;
  });
  sendSuccess(res, { user });
});
userRouter.put("/:id", validate({ params: idParams, body: userUpdateSchema }), update);
userRouter.patch("/:id", validate({ params: idParams, body: userUpdateSchema }), update);

userRouter.post("/:id/reset-password", validate({ params: idParams, body: resetPasswordSchema }), asyncHandler(async (req, res) => {
  const existing = await prisma.user.findFirst({ where: { id: String(req.params.id), shopId: getAuth(req).shopId } });
  if (!existing) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  const password = await bcrypt.hash(req.body.newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: existing.id }, data: { password } }),
    prisma.userSession.updateMany({ where: { userId: existing.id, shopId: existing.shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } }),
  ]);
  sendSuccess(res, { message: "Password reset successfully" });
}));

userRouter.delete("/:id", validate({ params: idParams }), asyncHandler(async (req, res) => {
  const { shopId, userId } = getAuth(req);
  if (String(req.params.id) === userId) throw new AppError("You cannot delete your own account", 409, "SELF_DELETION");
  const existing = await ensureOwnerRemain(shopId, String(req.params.id), undefined, false);
  await prisma.$transaction([
    prisma.user.update({ where: { id: existing.id }, data: { isActive: false } }),
    prisma.userSession.updateMany({ where: { userId: existing.id, shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } }),
  ]);
  sendSuccess(res, { id: existing.id, deleted: true, isActive: false });
}));
