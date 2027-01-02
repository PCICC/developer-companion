"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AuthProvider } from "../lib/auth/auth-context";

export function AppProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The isolated preview never initializes the live Supabase auth client.
  if (pathname === "/mentor/demo") return <>{children}</>;
  return <AuthProvider>{children}</AuthProvider>;
}
