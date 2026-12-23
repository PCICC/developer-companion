"use client";

import { createBrowserClient } from "@supabase/ssr";

// ANON KEY ONLY. The `service_role` key must NEVER appear in this app: it
// bypasses all row-level security, and this bundle ships to every browser.
// The web app only ever holds the anon key. Enforced by scripts/check-keys.sh.
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24ifQ.dummy";

  return createBrowserClient(url, anonKey);
}
