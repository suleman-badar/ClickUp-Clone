import { Router } from "express";
import { workspaceController } from "../controllers/workspace.controller";
import { requireAuth } from "../middleware/auth";
import {
  ALL_ROLES,
  MANAGE_WORKSPACE_ROLES,
  OWNER_ONLY,
  requireWorkspaceRole,
} from "../middleware/rbac";

export const workspaceRouter = Router();

workspaceRouter.use(requireAuth);

workspaceRouter.get("/", workspaceController.list);
workspaceRouter.post("/", workspaceController.create);
workspaceRouter.get(
  "/:workspaceId",
  requireWorkspaceRole(ALL_ROLES),
  workspaceController.getDetail
);
workspaceRouter.patch(
  "/:workspaceId",
  requireWorkspaceRole(OWNER_ONLY),
  workspaceController.rename
);
workspaceRouter.delete(
  "/:workspaceId",
  requireWorkspaceRole(OWNER_ONLY),
  workspaceController.softDelete
);
workspaceRouter.post(
  "/:workspaceId/invites",
  requireWorkspaceRole(MANAGE_WORKSPACE_ROLES),
  workspaceController.createInvite
);
workspaceRouter.patch(
  "/:workspaceId/members/:userId",
  requireWorkspaceRole(OWNER_ONLY),
  workspaceController.updateMemberRole
);
workspaceRouter.delete(
  "/:workspaceId/members/:userId",
  requireWorkspaceRole(MANAGE_WORKSPACE_ROLES),
  workspaceController.removeMember
);
