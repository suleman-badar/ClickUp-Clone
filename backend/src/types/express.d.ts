import type { WorkspaceRole } from "@prisma/client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  createdAt: Date;
}

export interface WorkspaceMembership {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      membership?: WorkspaceMembership;
    }
  }
}
