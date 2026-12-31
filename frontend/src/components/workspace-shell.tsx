"use client";

import {
  Building2,
  Check,
  Copy,
  LogOut,
  Plus,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Input, Label } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import type {
  UserSummary,
  WorkspaceDetail,
  WorkspaceRole,
  WorkspaceSummary,
} from "@/types/workspace";

const ROLE_STYLES: Record<WorkspaceRole, string> = {
  OWNER: "bg-indigo-100 text-indigo-700",
  ADMIN: "bg-amber-100 text-amber-800",
  MEMBER: "bg-emerald-100 text-emerald-700",
  VIEWER: "bg-slate-200 text-slate-700",
};

export function WorkspaceShell({
  user,
  initialWorkspaces,
}: {
  user: UserSummary;
  initialWorkspaces: WorkspaceSummary[];
}) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState(initialWorkspaces);
  const [activeId, setActiveId] = useState<string | null>(
    initialWorkspaces[0]?.id ?? null
  );
  const [detail, setDetail] = useState<WorkspaceDetail | null>(null);
  const [currentRole, setCurrentRole] = useState<WorkspaceRole | null>(
    initialWorkspaces[0]?.role ?? null
  );

  const [newWsName, setNewWsName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER" | "VIEWER">(
    "MEMBER"
  );
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!activeId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/workspaces/${activeId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!cancelled && body?.data) {
          setDetail(body.data.workspace);
          setCurrentRole(body.data.currentRole);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  async function refreshActive(wsId: string) {
    const res = await apiFetch(`/api/workspaces/${wsId}`);
    if (res.ok) {
      const body = await res.json();
      if (body?.data) {
        setDetail(body.data.workspace);
        setCurrentRole(body.data.currentRole);
      }
    }
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await apiFetch("/api/workspaces", {
      method: "POST",
      body: JSON.stringify({ name: newWsName }),
    });
    const body = await res.json();
    if (!res.ok) {
      setFeedback(body.message ?? "Failed to create workspace");
      return;
    }
    const created = body.data.workspace;
    setWorkspaces((prev) => [...prev, created]);
    setActiveId(created.id);
    setNewWsName("");
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId) return;
    setFeedback(null);
    const res = await apiFetch(`/api/workspaces/${activeId}/invites`, {
      method: "POST",
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    const body = await res.json();
    if (!res.ok) {
      setFeedback(body.message ?? "Invite failed");
      return;
    }
    setInviteEmail("");
    setFeedback(`Invite created! Share link: ${body.data.inviteUrl}`);
    await refreshActive(activeId);
  }

  async function handleRoleChange(
    memberUserId: string,
    role: "ADMIN" | "MEMBER" | "VIEWER"
  ) {
    if (!activeId) return;
    const res = await apiFetch(
      `/api/workspaces/${activeId}/members/${memberUserId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }
    );
    if (res.ok) await refreshActive(activeId);
  }

  async function handleRemoveMember(memberUserId: string) {
    if (!activeId) return;
    const res = await apiFetch(
      `/api/workspaces/${activeId}/members/${memberUserId}`,
      { method: "DELETE" }
    );
    if (res.ok) await refreshActive(activeId);
  }

  async function handleDeleteWorkspace() {
    if (!activeId || !confirm("Delete this workspace?")) return;
    const res = await apiFetch(`/api/workspaces/${activeId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const remaining = workspaces.filter((w) => w.id !== activeId);
      setWorkspaces(remaining);
      setActiveId(remaining[0]?.id ?? null);
    }
  }

  async function handleSignOut() {
    await apiFetch("/api/auth/signout", { method: "POST" });
    router.push("/signin");
    router.refresh();
  }

  function copyInviteLink(token: string) {
    const url = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 1500);
  }

  const isOwner = currentRole === "OWNER";
  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white p-4">
        <div className="mb-6 flex items-center gap-2 font-bold text-indigo-600">
          <Building2 className="h-5 w-5" />
          <span>ClickUp Clone</span>
        </div>

        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspaces
        </p>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              onClick={() => setActiveId(ws.id)}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                ws.id === activeId
                  ? "bg-indigo-50 font-medium text-indigo-700"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span className="truncate">{ws.name}</span>
              <Badge className={ROLE_STYLES[ws.role]}>{ws.role}</Badge>
            </button>
          ))}
        </div>

        <form
          onSubmit={handleCreateWorkspace}
          className="mt-4 space-y-2 border-t border-slate-200 pt-4"
        >
          <Input
            placeholder="New workspace name..."
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            required
            minLength={2}
          />
          <Button type="submit" size="sm" className="w-full">
            <Plus className="h-4 w-4" /> Create Workspace
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleSignOut} title="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-8">
        {!detail ? (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <h2 className="text-lg font-semibold">No workspace selected</h2>
            <p className="mt-1 text-sm text-slate-500">
              Create your first workspace in the sidebar to get started.
            </p>
          </Card>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold">{detail.name}</h1>
                  {currentRole && (
                    <Badge className={ROLE_STYLES[currentRole]}>
                      <Shield className="mr-1 h-3 w-3" />
                      {currentRole}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {currentRole === "VIEWER"
                    ? "Read only access to assigned projects, tasks and dashboard."
                    : "Manage workspace members, roles and upcoming projects."}
                </p>
              </div>
              {isOwner && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteWorkspace}
                >
                  <Trash2 className="h-4 w-4" /> Delete Workspace
                </Button>
              )}
            </div>

            {feedback && (
              <div className="rounded-md border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 break-all">
                {feedback}
              </div>
            )}

            {canManage && (
              <Card className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
                  <UserPlus className="h-4 w-4 text-indigo-600" /> Invite Member
                </h2>
                <form
                  onSubmit={handleInvite}
                  className="flex flex-wrap items-end gap-3"
                >
                  <div className="flex-1 min-w-56 space-y-1.5">
                    <Label htmlFor="invite-email">Email address</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      required
                      placeholder="teammate@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="w-40 space-y-1.5">
                    <Label htmlFor="invite-role">Role</Label>
                    <select
                      id="invite-role"
                      value={inviteRole}
                      onChange={(e) =>
                        setInviteRole(
                          e.target.value as "ADMIN" | "MEMBER" | "VIEWER"
                        )
                      }
                      className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      {isOwner && <option value="ADMIN">Admin</option>}
                      <option value="MEMBER">Member</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  </div>
                  <Button type="submit">Generate Invite Link</Button>
                </form>

                {detail.invitations && detail.invitations.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    <p className="text-xs font-medium text-slate-500">
                      Pending Invitations
                    </p>
                    {detail.invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium">{inv.email}</span>{" "}
                          <Badge className={ROLE_STYLES[inv.role]}>
                            {inv.role}
                          </Badge>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(inv.token)}
                        >
                          {copiedToken === inv.token ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy Link
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            <Card className="p-6">
              <h2 className="mb-4 text-base font-semibold">
                Members ({detail.members.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {detail.members.map((m) => {
                  const isSelf = m.user.id === user.id;
                  const canRemove =
                    !isSelf &&
                    m.role !== "OWNER" &&
                    (isOwner ||
                      (currentRole === "ADMIN" &&
                        (m.role === "MEMBER" || m.role === "VIEWER")));
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {m.user.name} {isSelf && "(You)"}
                        </p>
                        <p className="text-xs text-slate-500">{m.user.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isOwner && m.role !== "OWNER" ? (
                          <select
                            value={m.role}
                            onChange={(e) =>
                              handleRoleChange(
                                m.user.id,
                                e.target.value as "ADMIN" | "MEMBER" | "VIEWER"
                              )
                            }
                            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="MEMBER">MEMBER</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                        ) : (
                          <Badge className={ROLE_STYLES[m.role]}>{m.role}</Badge>
                        )}
                        {canRemove && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMember(m.user.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
