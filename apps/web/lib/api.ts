"use client";

import { createClient } from "@/lib/supabase/client";

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error("Could not verify your session. Please sign in again.");
  }
  if (!data.session) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${data.session.access_token}`);
  if (init.body) headers.set("Content-Type", "application/json");

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1${path}`,
    { ...init, headers },
  );
  const body = (await response.json()) as { message?: string } & T;
  if (!response.ok) {
    throw new Error(body.message ?? "The request could not be completed.");
  }
  return body;
}
