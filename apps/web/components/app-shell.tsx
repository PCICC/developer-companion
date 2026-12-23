"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { AppShell as SharedAppShell } from "@pcic/ui";
import { createClient } from "@/lib/supabase/client";

interface AppShellProps {
  children: ReactNode;
  name?: string;
  role?: "member" | "mentor" | "new";
  pathname?: string;
  domain?: string;
}

function AppShell({ children, name, role = "member", pathname, domain }: AppShellProps) {
  const currentPathname = usePathname();
  const router = useRouter();
  const [accountName, setAccountName] = useState(name || "Student");
  const [email, setEmail] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    function updateAccount(
      user: {
        email?: string;
        user_metadata?: Record<string, unknown>;
      } | null,
    ) {
      const fullName = user?.user_metadata?.full_name;
      const metadataName = typeof fullName === "string" ? fullName.trim() : "";
      setAccountName(name || metadataName || "Student");
      setEmail(user?.email || "");
    }

    void supabase.auth.getUser().then(({ data }) => updateAccount(data.user));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => updateAccount(session?.user ?? null));

    return () => subscription.unsubscribe();
  }, [name]);

  async function handleSignOut() {
    setSigningOut(true);
    setLogoutError("");

    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
    } catch {
      setLogoutError("You could not be signed out. Please try again.");
      setSigningOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  return (
    <SharedAppShell
      name={accountName}
      role={role}
      pathname={pathname ?? currentPathname}
      domain={domain}
    >
      <header className="mb-6 flex min-w-0 items-center justify-between gap-4 border-b border-border pb-4">
        <a href="/" className="min-w-0 truncate font-heading text-lg font-semibold text-foreground">
          PCIC Developer Companion
        </a>

        <nav
          aria-label="Top navigation"
          className="hidden min-w-0 items-center gap-1 min-[900px]:flex"
        >
          {[
            { href: "/", label: "Home" },
            { href: "/tracks", label: "Tracks" },
            { href: "/work", label: "Work" },
          ].map((item) => {
            const active = (pathname ?? currentPathname) === item.href;

            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="rounded-lg px-2.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:text-foreground"
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <details className="group relative shrink-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-secondary [&::-webkit-details-marker]:hidden">
            <span
              className="grid size-7 place-items-center rounded-full bg-secondary text-xs"
              aria-hidden="true"
            >
              {accountName.charAt(0).toUpperCase()}
            </span>
            <span className="hidden max-w-40 truncate sm:inline">{accountName}</span>
            <span aria-hidden="true">⌄</span>
          </summary>

          <nav
            aria-label="User menu"
            className="absolute right-0 z-30 mt-2 hidden w-56 gap-1 rounded-xl border border-border bg-card p-2 shadow-lg group-open:grid"
          >
            <p className="truncate px-3 py-2 text-xs text-muted-foreground">
              {email || accountName}
            </p>
            <a className="rounded-lg px-3 py-2 text-sm hover:bg-secondary" href="/profile">
              Profile
            </a>
            <a className="rounded-lg px-3 py-2 text-sm hover:bg-secondary" href="/profile">
              Theme settings
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
            >
              {signingOut ? "Signing out…" : "Log out"}
            </button>
            {logoutError && (
              <p role="alert" className="px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {logoutError}
              </p>
            )}
          </nav>
        </details>
      </header>
      {children}
    </SharedAppShell>
  );
}

export { AppShell };
