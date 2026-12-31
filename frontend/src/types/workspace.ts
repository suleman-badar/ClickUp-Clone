export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  role: WorkspaceRole;
  _count: { members: number; projects: number };
}

export interface WorkspaceMemberItem {
  id: string;
  role: WorkspaceRole;
  user: UserSummary;
}

export interface WorkspaceInvitationItem {
  id: string;
  email: string;
  role: WorkspaceRole;
  token: string;
  expiresAt: string;
}

export interface WorkspaceDetail {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  members: WorkspaceMemberItem[];
  invitations?: WorkspaceInvitationItem[];
}
