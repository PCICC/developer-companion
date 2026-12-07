import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// ANON KEY ONLY. The `service_role` key must NEVER appear in this app: it
// bypasses all row-level security. Server code here runs under the user's own
// RLS context via their session cookies. Enforced by scripts/check-keys.sh.
export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24ifQ.dummy";

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component; safe to ignore.
        }
      },
    },
  });
}
