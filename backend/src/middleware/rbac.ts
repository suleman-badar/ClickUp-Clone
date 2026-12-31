import type { WorkspaceRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { ApiResponse } from "../lib/response";
import { workspaceRepository } from "../repositories/workspace.repository";

export const ALL_ROLES: WorkspaceRole[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];
export const WRITE_TASK_ROLES: WorkspaceRole[] = ["OWNER", "ADMIN", "MEMBER"];
export const MANAGE_WORKSPACE_ROLES: WorkspaceRole[] = ["OWNER", "ADMIN"];
export const OWNER_ONLY: WorkspaceRole[] = ["OWNER"];

const uuidSchema = z.string().uuid();

export function requireWorkspaceRole(allowedRoles: WorkspaceRole[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!req.user) {
      ApiResponse.error(res, 401, "Unauthorized");
      return;
    }

    const workspaceId = req.params.workspaceId;
    if (typeof workspaceId !== "string" || !uuidSchema.safeParse(workspaceId).success) {
      ApiResponse.error(res, 400, "Invalid workspace ID");
      return;
    }

    const membership = await workspaceRepository.findMembership(
      workspaceId,
      req.user.id
    );

    if (!membership || !allowedRoles.includes(membership.role)) {
      ApiResponse.error(res, 403, "Forbidden");
      return;
    }

    req.membership = membership;
    next();
  };
}

export function canInviteRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole
): boolean {
  if (targetRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") {
    return targetRole === "MEMBER" || targetRole === "VIEWER";
  }
  return false;
}

export function canRemoveMember(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
  isSelf: boolean
): boolean {
  if (isSelf || targetRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") {
    return targetRole === "MEMBER" || targetRole === "VIEWER";
  }
  return false;
}

export function canManageProjects(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canAccessProject(
  role: WorkspaceRole,
  isProjectMember: boolean
): boolean {
  if (role === "VIEWER") return isProjectMember;
  return true;
}
