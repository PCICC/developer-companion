import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next") ?? "/";

  // Only allow safe relative redirect paths.
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";

  const loginUrl = new URL("/login?error=auth_callback_failed", origin);
  const applicationStatusUrl = new URL("/application-status", origin);

  if (!code) {
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();

  try {
    // Step 1: Exchange the email code for an authenticated session.
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.session?.access_token) {
      return NextResponse.redirect(loginUrl);
    }

    const accessToken = data.session.access_token;

    // Step 2: Check the member's PCIC eligibility.
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

    const response = await fetch(`${apiUrl}/api/v1/eligibility/status`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    // No application found: show the application status page.
    if (response.status === 404) {
      return NextResponse.redirect(applicationStatusUrl);
    }

    // Do not allow access when eligibility cannot be verified.
    if (!response.ok) {
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/login?error=eligibility_check_failed", origin));
    }

    const result = (await response.json()) as {
      status?: string;
    };

    // Step 3: Only approved members may continue.
    if (result.status === "approved") {
      return NextResponse.redirect(new URL(next, origin));
    }

    return NextResponse.redirect(applicationStatusUrl);
  } catch {
    await supabase.auth.signOut();

    return NextResponse.redirect(new URL("/login?error=eligibility_check_failed", origin));
  }
}
