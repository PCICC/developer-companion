import type { Session } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "../supabase/server";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function requireMentorAccess(nextPath: string): Promise<Session | null> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
  } catch {
    return null;
  }

  if (response.status === 401) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (!response.ok) {
    return null;
  }

  let result: { role?: string };
  try {
    result = (await response.json()) as { role?: string };
  } catch {
    return null;
  }

  if (result.role !== "mentor") {
    redirect("/");
  }

  return session;
}
