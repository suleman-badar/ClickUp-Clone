import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "../lib/prisma";

export const workspaceRepository = {
  findMembership(workspaceId: string, userId: string) {
    return prisma.workspaceMember.findFirst({
      where: {
        workspaceId,
        userId,
        workspace: { deletedAt: null },
      },
      select: { id: true, workspaceId: true, userId: true, role: true },
    });
  },

  findMembershipsByUser(userId: string) {
    return prisma.workspaceMember.findMany({
      where: { userId, workspace: { deletedAt: null } },
      orderBy: { joinedAt: "asc" },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            ownerId: true,
            createdAt: true,
            _count: { select: { members: true, projects: true } },
          },
        },
      },
    });
  },

  createWithOwner(data: { name: string; slug: string; ownerId: string }) {
    return prisma.workspace.create({
      data: {
        name: data.name,
        slug: data.slug,
        ownerId: data.ownerId,
        members: {
          create: {
            userId: data.ownerId,
            role: "OWNER",
          },
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        ownerId: true,
        createdAt: true,
        _count: { select: { members: true, projects: true } },
      },
    });
  },

  findDetailById(workspaceId: string, includeInvites: boolean) {
    return prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        name: true,
        slug: true,
        ownerId: true,
        createdAt: true,
        members: {
          where: { user: { deletedAt: null } },
          orderBy: { joinedAt: "asc" },
          select: {
            id: true,
            role: true,
            joinedAt: true,
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
        ...(includeInvites
          ? {
              invitations: {
                where: { acceptedAt: null, expiresAt: { gt: new Date() } },
                orderBy: { createdAt: "desc" },
                select: {
                  id: true,
                  email: true,
                  role: true,
                  token: true,
                  expiresAt: true,
                  createdAt: true,
                },
              },
            }
          : {}),
      },
    });
  },

  updateName(workspaceId: string, name: string) {
    return prisma.workspace.update({
      where: { id: workspaceId },
      data: { name },
      select: { id: true, name: true, slug: true, ownerId: true, createdAt: true },
    });
  },

  softDelete(workspaceId: string, deletedById: string) {
    return prisma.workspace.update({
      where: { id: workspaceId },
      data: { deletedAt: new Date(), deletedById },
    });
  },

  findMemberByEmail(workspaceId: string, email: string) {
    return prisma.workspaceMember.findFirst({
      where: { workspaceId, user: { email, deletedAt: null } },
      select: { id: true },
    });
  },

  findMemberByComposite(workspaceId: string, userId: string) {
    return prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
  },

  updateMemberRole(memberId: string, role: WorkspaceRole) {
    return prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role },
      select: { id: true, userId: true, role: true },
    });
  },

  deleteMember(memberId: string) {
    return prisma.workspaceMember.delete({ where: { id: memberId } });
  },
};
