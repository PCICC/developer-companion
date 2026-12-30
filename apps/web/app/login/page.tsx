"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card, CardContent, FieldError, Input, Label } from "@pcic/ui";
import { createClient } from "../../lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next") || "/";
  const nextUrl =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";
  const callbackError = searchParams.get("error");

  const [role, setRole] = useState<"member" | "mentor">("member");
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    callbackError ? "Authentication failed. Please try again." : "",
  );
  const [successMessage, setSuccessMessage] = useState("");

  const supabase = createClient();

  function resetMessages() {
    setErrorMessage("");
    setSuccessMessage("");
  }

  // Once a session exists (password or OTP), route by PCIC eligibility status.
  async function routeAfterLogin(accessToken: string) {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/eligibility/status`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    if (response.status === 404) {
      router.replace("/application-status");
      router.refresh();
      return;
    }

    if (!response.ok) {
      await supabase.auth.signOut();
      setErrorMessage("Could not verify your application status. Please try again.");
      return;
    }

    const result = (await response.json()) as {
      status?: string;
    };

    if (result.status === "approved") {
      router.replace(nextUrl);
    } else {
      router.replace("/application-status");
    }

    router.refresh();
  }

  async function verifyMentorAndRoute(accessToken: string) {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/auth/me`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        },
      );

      if (response.status === 401) {
        setErrorMessage("Your session has expired. Please sign in again.");
        return;
      }
      if (response.status === 403) {
        setErrorMessage(
          "Mentor access is not active for this account. Contact PCIC support if you believe this is an error.",
        );
        return;
      }
      if (!response.ok) {
        setErrorMessage("Could not verify your mentor access. Please try again.");
        return;
      }

      const result = (await response.json()) as { role?: string };
      if (result.role !== "mentor") {
        setErrorMessage("This account does not have Mentor access. Choose Member to sign in.");
        return;
      }

      router.replace("/mentor");
      router.refresh();
    } catch {
      setErrorMessage("Could not reach the server. Check your connection and try again.");
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    resetMessages();
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      if (!normalizedEmail) {
        setErrorMessage("Please enter your email address.");
        return;
      }

      if (mode === "password") {
        if (!password) {
          setErrorMessage("Please enter your password.");
          return;
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          setErrorMessage("Email or password is incorrect. Please try again.");
          return;
        }

        const accessToken = data.session?.access_token;

        if (!accessToken) {
          setErrorMessage("Your login session could not be retrieved.");
          await supabase.auth.signOut();
          return;
        }

        if (role === "mentor") {
          await verifyMentorAndRoute(accessToken);
        } else {
          await routeAfterLogin(accessToken);
        }
      } else if (otpStep === "request") {
        // Send a 6-digit code. shouldCreateUser: false keeps sign-in from
        // creating brand-new accounts (that's what /signup is for).
        const { error } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            shouldCreateUser: false,
          },
        });

        if (error) {
          setErrorMessage("Could not send a code. Check the email address and try again.");
          return;
        }

        setEmail(normalizedEmail);
        setToken("");
        setOtpStep("verify");
        setSuccessMessage("We sent a 6-digit code to your email.");
      } else {
        const { data, error } = await supabase.auth.verifyOtp({
          email: normalizedEmail,
          token,
          type: "email",
        });

        if (error) {
          setErrorMessage("That code is wrong or has expired. Check it or request a new one.");
          return;
        }

        const accessToken = data.session?.access_token;

        if (!accessToken) {
          setErrorMessage("Your login session could not be retrieved.");
          await supabase.auth.signOut();
          return;
        }

        await routeAfterLogin(accessToken);
      }
    } catch {
      setErrorMessage("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border border-border shadow-lg">
      <div className="h-1.5 w-full rounded-t-[inherit] bg-primary" />

      <CardContent className="p-7">
        <h2 className="font-heading text-2xl font-semibold text-foreground">
          {role === "mentor" ? "Mentor sign in" : "Welcome back"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {role === "mentor"
            ? "Sign in to open your PCIC mentor workspace."
            : "Sign in to track your milestones, submit work, and earn XP."}
        </p>

        <div
          className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1"
          role="tablist"
          aria-label="Account type"
        >
          {(["member", "mentor"] as const).map((selectedRole) => (
            <button
              key={selectedRole}
              type="button"
              role="tab"
              aria-selected={role === selectedRole}
              disabled={loading}
              onClick={() => {
                setRole(selectedRole);
                setMode("password");
                setOtpStep("request");
                setPassword("");
                setToken("");
                resetMessages();
              }}
              className={`rounded-lg py-2 text-sm font-semibold capitalize transition-all ${
                role === selectedRole
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {selectedRole}
            </button>
          ))}
        </div>

        {role === "member" && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
            {(["password", "otp"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setOtpStep("request");
                  setToken("");
                  resetMessages();
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === m
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "password" ? "Password" : "Email Code"}
              </button>
            ))}
          </div>
        )}

        {errorMessage && (
          <div className="mt-4">
            <FieldError>{errorMessage}</FieldError>
          </div>
        )}

        {successMessage && (
          <div className="mt-4 rounded-xl border border-primary/40 bg-primary/10 p-4 text-center text-sm font-semibold text-foreground">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="student@university.edu"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || (role === "member" && mode === "otp" && otpStep === "verify")}
            />
          </div>

          {(role === "mentor" || mode === "password") && (
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-muted-foreground transition hover:text-primary"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>
          )}

          {role === "member" && mode === "otp" && otpStep === "verify" && (
            <div>
              <Label htmlFor="token">Verification code</Label>
              <Input
                id="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                required
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, "").slice(0, 6))}
                disabled={loading}
              />
            </div>
          )}

          <Button
            type="submit"
            className="mt-2 w-full"
            disabled={
              loading ||
              (role === "member" && mode === "otp" && otpStep === "verify" && token.length !== 6)
            }
          >
            {loading
              ? "Signing in…"
              : role === "mentor" || mode === "password"
                ? "Sign In"
                : otpStep === "request"
                  ? "Send Code"
                  : "Verify and Sign In"}
          </Button>

          {role === "member" && mode === "otp" && otpStep === "verify" && (
            <Button
              type="button"
              variant="alt"
              className="w-full"
              disabled={loading}
              onClick={() => {
                setOtpStep("request");
                setToken("");
                resetMessages();
              }}
            >
              Use a different email
            </Button>
          )}
        </form>

        {role === "member" && (
          <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
            New to PCIC?{" "}
            <Link
              href="/signup"
              className="font-bold text-foreground underline underline-offset-4 hover:text-primary"
            >
              Apply for membership
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card px-6 py-4">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-hero font-heading text-lg font-bold text-white">
            P
          </span>
          <div className="text-left">
            <span className="block font-heading text-base font-bold text-foreground">PCIC</span>
            <span className="block font-mono text-[0.6rem] uppercase tracking-wider text-muted-foreground">
              Developer Companion
            </span>
          </div>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-[440px]">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            ← Back to dashboard
          </Link>

          <Suspense
            fallback={
              <Card className="border border-border p-8 text-center text-sm text-muted-foreground shadow-md">
                Loading…
              </Card>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
