"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function acceptInvite() {
    setStatus("loading");
    setError(null);
    const res = await apiFetch(`/api/invites/${token}/accept`, {
      method: "POST",
    });
    if (res.status === 401) {
      router.push(`/signin?next=${encodeURIComponent(`/invite/${token}`)}`);
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      setStatus("error");
      setError(data.message ?? "Unable to accept invitation");
      return;
    }
    router.push("/workspaces");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 text-center">
        <h1 className="text-xl font-bold">Workspace Invitation</h1>
        <p className="mt-2 text-sm text-slate-500">
          Accept this invite to join the workspace with your assigned role.
        </p>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <Button
          onClick={acceptInvite}
          disabled={status === "loading"}
          className="mt-6 w-full"
        >
          {status === "loading" ? "Joining..." : "Accept Invitation"}
        </Button>
      </Card>
    </div>
  );
}
