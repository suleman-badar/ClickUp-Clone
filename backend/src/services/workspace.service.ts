import crypto from "crypto";
import type { WorkspaceRole } from "@prisma/client";
import { AppError } from "../lib/errors";
import { slugify } from "../lib/utils";
import { canInviteRole, canRemoveMember } from "../middleware/rbac";
import { inviteRepository } from "../repositories/invite.repository";
import { workspaceRepository } from "../repositories/workspace.repository";

export const workspaceService = {
  async listForUser(userId: string) {
    const memberships = await workspaceRepository.findMembershipsByUser(userId);
    return memberships.map((m) => ({
      ...m.workspace,
      role: m.role,
    }));
  },

  async create(userId: string, name: string) {
    const workspace = await workspaceRepository.createWithOwner({
      name,
      slug: slugify(name),
      ownerId: userId,
    });
    return { ...workspace, role: "OWNER" as const };
  },

  async getDetail(workspaceId: string, role: WorkspaceRole) {
    const canSeeInvites = role === "OWNER" || role === "ADMIN";
    const workspace = await workspaceRepository.findDetailById(
      workspaceId,
      canSeeInvites
    );
    if (!workspace) {
      throw new AppError(404, "Workspace not found");
    }
    return { workspace, currentRole: role };
  },

  async rename(workspaceId: string, name: string) {
    return workspaceRepository.updateName(workspaceId, name);
  },

  async softDelete(workspaceId: string, actorUserId: string) {
    await workspaceRepository.softDelete(workspaceId, actorUserId);
  },

  async createInvite(input: {
    workspaceId: string;
    actorRole: WorkspaceRole;
    email: string;
    role: "ADMIN" | "MEMBER" | "VIEWER";
  }) {
    if (!canInviteRole(input.actorRole, input.role)) {
      throw new AppError(403, "Only workspace owners can invite admins");
    }

    const existingMember = await workspaceRepository.findMemberByEmail(
      input.workspaceId,
      input.email
    );
    if (existingMember) {
      throw new AppError(409, "User is already a member of this workspace");
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);

    const invitation = await inviteRepository.create({
      workspaceId: input.workspaceId,
      email: input.email,
      role: input.role,
      token,
      expiresAt,
    });

    const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000";
    return {
      invitation,
      inviteUrl: `${frontendUrl}/invite/${invitation.token}`,
    };
  },

  async updateMemberRole(input: {
    workspaceId: string;
    targetUserId: string;
    role: "ADMIN" | "MEMBER" | "VIEWER";
  }) {
    const target = await workspaceRepository.findMemberByComposite(
      input.workspaceId,
      input.targetUserId
    );
    if (!target) {
      throw new AppError(404, "Member not found");
    }
    if (target.role === "OWNER") {
      throw new AppError(400, "Cannot change workspace owner role");
    }
    return workspaceRepository.updateMemberRole(target.id, input.role);
  },

  async removeMember(input: {
    workspaceId: string;
    actorUserId: string;
    actorRole: WorkspaceRole;
    targetUserId: string;
  }) {
    const target = await workspaceRepository.findMemberByComposite(
      input.workspaceId,
      input.targetUserId
    );
    if (!target) {
      throw new AppError(404, "Member not found");
    }

    const isSelf = target.userId === input.actorUserId;
    if (!canRemoveMember(input.actorRole, target.role, isSelf)) {
      throw new AppError(403, "Forbidden");
    }

    await workspaceRepository.deleteMember(target.id);
  },
};
