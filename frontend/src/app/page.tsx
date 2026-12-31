import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";

export default async function HomePage() {
  const cookieHeader = (await cookies()).toString();
  let authenticated = false;

  if (cookieHeader) {
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, {
        headers: { cookie: cookieHeader },
        cache: "no-store",
      });
      authenticated = res.ok;
    } catch {
      authenticated = false;
    }
  }

  redirect(authenticated ? "/workspaces" : "/signin");
}
