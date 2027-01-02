"use client";

import { useState } from "react";
import { createClient } from "../lib/supabase/client";

export function MentorSignOutButton() {
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/auth/signout", { method: "POST" });
    } finally {
      window.location.replace("/login");
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={signingOut}
      className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary disabled:opacity-60"
    >
      {signingOut ? "Signing out..." : "Sign out"}
    </button>
  );
}
