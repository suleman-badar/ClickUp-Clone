import { prisma } from "../lib/prisma";

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  createdAt: true,
} as const;

export const userRepository = {
  findActiveById(id: string) {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: safeUserSelect,
    });
  },

  findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
  },

  findActiveByEmailWithPassword(email: string) {
    return prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
  },

  create(data: { name: string; email: string; passwordHash: string }) {
    return prisma.user.create({
      data,
      select: safeUserSelect,
    });
  },
};
