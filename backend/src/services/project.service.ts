import type { WorkspaceRole } from "@prisma/client";
import { AppError } from "../lib/errors";
import { canAccessProject, canManageProjects } from "../middleware/rbac";
import { projectRepository } from "../repositories/project.repository";
import { workspaceRepository } from "../repositories/workspace.repository";

function normalizeStatuses(statuses?: string[]): string[] | undefined {
  if (!statuses) return undefined;
  const cleaned = [...new Set(statuses.map((s) => s.trim()).filter(Boolean))];
  if (cleaned.length === 0) {
    throw new AppError(400, "Project must have at least one status");
  }
  return cleaned;
}

export const projectService = {
  async listForWorkspace(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole
  ) {
    if (role === "VIEWER") {
      return projectRepository.findAssignedInWorkspace(workspaceId, userId);
    }
    return projectRepository.findAllInWorkspace(workspaceId);
  },

  async create(input: {
    workspaceId: string;
    userId: string;
    name: string;
    description?: string | null;
    statuses?: string[];
  }) {
    return projectRepository.create({
      workspaceId: input.workspaceId,
      name: input.name,
      description: input.description ?? null,
      statuses: normalizeStatuses(input.statuses),
      createdById: input.userId,
    });
  },

  async getById(projectId: string, userId: string) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new AppError(404, "Project not found");
    }

    const membership = await workspaceRepository.findMembership(
      project.workspaceId,
      userId
    );
    if (!membership) {
      throw new AppError(403, "Forbidden");
    }

    const isAssigned = project.members.some((m) => m.user.id === userId);
    if (!canAccessProject(membership.role, isAssigned)) {
      throw new AppError(403, "Forbidden");
    }

    return { project, currentRole: membership.role };
  },

  async update(
    projectId: string,
    userId: string,
    data: { name?: string; description?: string | null; statuses?: string[] }
  ) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new AppError(404, "Project not found");
    }

    const membership = await workspaceRepository.findMembership(
      project.workspaceId,
      userId
    );
    if (!membership || !canManageProjects(membership.role)) {
      throw new AppError(403, "Forbidden");
    }

    return projectRepository.update(projectId, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined
        ? { description: data.description }
        : {}),
      ...(data.statuses !== undefined
        ? { statuses: normalizeStatuses(data.statuses) }
        : {}),
    });
  },

  async remove(projectId: string, userId: string) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new AppError(404, "Project not found");
    }

    const membership = await workspaceRepository.findMembership(
      project.workspaceId,
      userId
    );
    if (!membership || !canManageProjects(membership.role)) {
      throw new AppError(403, "Forbidden");
    }

    await projectRepository.delete(projectId);
  },

  async addMember(
    projectId: string,
    actorUserId: string,
    targetUserId: string
  ) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new AppError(404, "Project not found");
    }

    const actorMembership = await workspaceRepository.findMembership(
      project.workspaceId,
      actorUserId
    );
    if (!actorMembership || !canManageProjects(actorMembership.role)) {
      throw new AppError(403, "Forbidden");
    }

    const targetMembership = await workspaceRepository.findMembership(
      project.workspaceId,
      targetUserId
    );
    if (!targetMembership) {
      throw new AppError(
        400,
        "User must be a member of the workspace before joining a project"
      );
    }

    return projectRepository.addMember(projectId, targetUserId);
  },

  async removeMember(
    projectId: string,
    actorUserId: string,
    targetUserId: string
  ) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new AppError(404, "Project not found");
    }

    const actorMembership = await workspaceRepository.findMembership(
      project.workspaceId,
      actorUserId
    );
    if (!actorMembership || !canManageProjects(actorMembership.role)) {
      throw new AppError(403, "Forbidden");
    }

    const existing = await projectRepository.isMember(projectId, targetUserId);
    if (!existing) {
      throw new AppError(404, "Project member not found");
    }

    await projectRepository.removeMember(projectId, targetUserId);
  },
};
