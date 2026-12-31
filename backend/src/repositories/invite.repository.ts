import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "../lib/prisma";

export const inviteRepository = {
  create(data: {
    workspaceId: string;
    email: string;
    role: WorkspaceRole;
    token: string;
    expiresAt: Date;
  }) {
    return prisma.invitation.create({
      data,
      select: {
        id: true,
        email: true,
        role: true,
        token: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  },

  findByTokenWithWorkspace(token: string) {
    return prisma.invitation.findUnique({
      where: { token },
      include: {
        workspace: { select: { id: true, name: true, slug: true, deletedAt: true } },
      },
    });
  },

  acceptInvitation(data: {
    invitationId: string;
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }) {
    return prisma.$transaction([
      prisma.workspaceMember.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: data.workspaceId,
            userId: data.userId,
          },
        },
        create: {
          workspaceId: data.workspaceId,
          userId: data.userId,
          role: data.role,
        },
        update: {},
      }),
      prisma.invitation.update({
        where: { id: data.invitationId },
        data: { acceptedAt: new Date() },
      }),
    ]);
  },
};
