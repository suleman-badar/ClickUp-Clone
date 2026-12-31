import { prisma } from "../lib/prisma";

const projectSummarySelect = {
  id: true,
  workspaceId: true,
  name: true,
  description: true,
  statuses: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { tasks: true, members: true } },
} as const;

export const projectRepository = {
  findAllInWorkspace(workspaceId: string) {
    return prisma.project.findMany({
      where: { workspaceId, workspace: { deletedAt: null } },
      orderBy: { createdAt: "desc" },
      select: projectSummarySelect,
    });
  },

  findAssignedInWorkspace(workspaceId: string, userId: string) {
    return prisma.project.findMany({
      where: {
        workspaceId,
        workspace: { deletedAt: null },
        members: { some: { userId } },
      },
      orderBy: { createdAt: "desc" },
      select: projectSummarySelect,
    });
  },

  findById(projectId: string) {
    return prisma.project.findFirst({
      where: { id: projectId, workspace: { deletedAt: null } },
      select: {
        ...projectSummarySelect,
        members: {
          where: { user: { deletedAt: null } },
          select: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
      },
    });
  },

  create(data: {
    workspaceId: string;
    name: string;
    description?: string | null;
    statuses?: string[];
    createdById: string;
  }) {
    return prisma.project.create({
      data: {
        workspaceId: data.workspaceId,
        name: data.name,
        description: data.description ?? null,
        ...(data.statuses ? { statuses: data.statuses } : {}),
        createdById: data.createdById,
        members: {
          create: { userId: data.createdById },
        },
      },
      select: projectSummarySelect,
    });
  },

  update(
    projectId: string,
    data: { name?: string; description?: string | null; statuses?: string[] }
  ) {
    return prisma.project.update({
      where: { id: projectId },
      data,
      select: projectSummarySelect,
    });
  },

  delete(projectId: string) {
    return prisma.project.delete({ where: { id: projectId } });
  },

  isMember(projectId: string, userId: string) {
    return prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      select: { projectId: true },
    });
  },

  addMember(projectId: string, userId: string) {
    return prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, userId },
      update: {},
      select: {
        projectId: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });
  },

  removeMember(projectId: string, userId: string) {
    return prisma.projectMember.delete({
      where: { projectId_userId: { projectId, userId } },
    });
  },
};
