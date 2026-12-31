import type { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors";
import { ApiResponse } from "../lib/response";
import { workspaceService } from "../services/workspace.service";

const uuidSchema = z.string().uuid();
const workspaceNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(60),
});
const inviteSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});
const updateRoleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]),
});

export const workspaceController = {
  async list(req: Request, res: Response) {
    const workspaces = await workspaceService.listForUser(req.user!.id);
    ApiResponse.ok(res, { workspaces }, "Workspaces fetched");
  },

  async create(req: Request, res: Response) {
    const parsed = workspaceNameSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const workspace = await workspaceService.create(
      req.user!.id,
      parsed.data.name
    );
    ApiResponse.created(res, { workspace }, "Workspace created");
  },

  async getDetail(req: Request, res: Response) {
    const data = await workspaceService.getDetail(
      req.membership!.workspaceId,
      req.membership!.role
    );
    ApiResponse.ok(res, data, "Workspace fetched");
  },

  async rename(req: Request, res: Response) {
    const parsed = workspaceNameSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const workspace = await workspaceService.rename(
      req.membership!.workspaceId,
      parsed.data.name
    );
    ApiResponse.ok(res, { workspace }, "Workspace updated");
  },

  async softDelete(req: Request, res: Response) {
    await workspaceService.softDelete(req.membership!.workspaceId, req.user!.id);
    ApiResponse.ok(res, null, "Workspace deleted");
  },

  async createInvite(req: Request, res: Response) {
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await workspaceService.createInvite({
      workspaceId: req.membership!.workspaceId,
      actorRole: req.membership!.role,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    ApiResponse.created(res, result, "Invitation created");
  },

  async updateMemberRole(req: Request, res: Response) {
    const userId = req.params.userId;
    if (typeof userId !== "string" || !uuidSchema.safeParse(userId).success) {
      throw new AppError(400, "Invalid user ID");
    }

    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Invalid role");
    }

    const member = await workspaceService.updateMemberRole({
      workspaceId: req.membership!.workspaceId,
      targetUserId: userId,
      role: parsed.data.role,
    });
    ApiResponse.ok(res, { member }, "Member role updated");
  },

  async removeMember(req: Request, res: Response) {
    const userId = req.params.userId;
    if (typeof userId !== "string" || !uuidSchema.safeParse(userId).success) {
      throw new AppError(400, "Invalid user ID");
    }

    await workspaceService.removeMember({
      workspaceId: req.membership!.workspaceId,
      actorUserId: req.user!.id,
      actorRole: req.membership!.role,
      targetUserId: userId,
    });
    ApiResponse.ok(res, null, "Member removed");
  },
};
