import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import { API_URL, type ApiEnvelope } from "@/lib/api";
import type { UserSummary, WorkspaceSummary } from "@/types/workspace";

export default async function WorkspacesPage() {
  const cookieHeader = (await cookies()).toString();
  if (!cookieHeader) redirect("/signin");

  const meRes = await fetch(`${API_URL}/api/auth/me`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });
  if (!meRes.ok) redirect("/signin");
  const meBody = (await meRes.json()) as ApiEnvelope<{ user: UserSummary }>;
  if (!meBody.data?.user) redirect("/signin");

  const wsRes = await fetch(`${API_URL}/api/workspaces`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });
  const wsBody = wsRes.ok
    ? ((await wsRes.json()) as ApiEnvelope<{ workspaces: WorkspaceSummary[] }>)
    : null;

  return (
    <WorkspaceShell
      user={meBody.data.user}
      initialWorkspaces={wsBody?.data?.workspaces ?? []}
    />
  );
}
