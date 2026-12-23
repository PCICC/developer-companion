"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
} from "@pcic/ui";
import { createClient } from "../../lib/supabase/client";

const DOMAINS = [
  {
    slug: "code_crafters",
    name: "Code Crafters",
    description: "Web and mobile application engineering",
  },
  {
    slug: "cyber_security",
    name: "Cyber Security",
    description: "Security fundamentals, tooling, defensive practice",
  },
  {
    slug: "data_science",
    name: "Data Science",
    description: "Data analysis, machine learning & visualisation",
  },
] as const;

type Step = "form" | "code";

export default function SignUpPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState<Step>("form");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [domain, setDomain] = useState<string>("code_crafters");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [token, setToken] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSignUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!fullName.trim() || !normalizedEmail || !studentId.trim() || !password) {
      setErrorMessage("Please fill in all required fields.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/auth/signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: normalizedEmail,
            studentId: studentId.trim(),
            password,
          }),
          signal: controller.signal,
        },
      );

      const body = (await response.json()) as { message?: string };

      if (!response.ok) {
        setErrorMessage(body.message ?? "Something went wrong. Please try again.");
        return;
      }

      try {
        localStorage.setItem("pcic-selected-domain", domain);
      } catch {
        // Ignore localStorage write errors.
      }

      setEmail(normalizedEmail);
      setStep("code");
    } catch (submitError) {
      if (submitError instanceof Error && submitError.name === "AbortError") {
        setErrorMessage("The request timed out. Please try again.");
      } else {
        setErrorMessage("Could not reach the server. Check your connection and try again.");
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setNotice("");
    setLoading(true);

    try {
      // Step 1: Verify the applicant's email.
      const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "signup",
      });

      if (verifyError) {
        setErrorMessage("That code is wrong or has expired. Check it or request a new one.");
        return;
      }

      // Step 2: Get the authenticated user's access token.
      const accessToken = verifyData.session?.access_token;

      if (!accessToken) {
        setErrorMessage("Email verified, but your login session was not created. Please log in.");
        return;
      }

      // Step 3: Ask the API to process PCIC eligibility.
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/eligibility/process`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      const result = (await response.json()) as {
        status?: string;
        message?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          result.message ??
            "Your email is verified, but eligibility processing failed. Please try again later.",
        );
        return;
      }

      // Step 4: Redirect according to the application decision.
      if (result.status === "approved") {
        router.replace("/");
      } else {
        router.replace("/application-status");
      }

      router.refresh();
    } catch {
      setErrorMessage(
        "Could not complete verification and eligibility processing. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setErrorMessage("");
    setNotice("");
    setLoading(true);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });

      if (resendError) {
        setErrorMessage("Could not send a new code. Please wait a moment and try again.");
      } else {
        setNotice("A new 6-digit code was sent to your email.");
      }
    } catch {
      setErrorMessage("Could not send a new code. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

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

      <main className="flex flex-1 items-start justify-center px-4 py-12">
        <div className="w-full max-w-[520px]">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            ← Back to home
          </Link>

          <Card>
            {step === "form" ? (
              <>
                <CardHeader className="text-center">
                  <CardTitle className="font-heading text-2xl">Join PCIC</CardTitle>
                  <CardDescription>
                    Create your account and submit your membership application.
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {errorMessage && (
                    <div className="mb-4">
                      <FieldError>{errorMessage}</FieldError>
                    </div>
                  )}

                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div>
                      <Label htmlFor="fullName">Full name</Label>
                      <Input
                        id="fullName"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <Label htmlFor="email">Email address</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="Enter your email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <Label htmlFor="studentId">Student ID</Label>
                      <Input
                        id="studentId"
                        name="studentId"
                        type="text"
                        autoComplete="off"
                        placeholder="Enter your student ID"
                        required
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <Label htmlFor="domain">Choose your learning domain</Label>
                      <select
                        id="domain"
                        name="domain"
                        value={domain}
                        onChange={(e) => setDomain(e.target.value)}
                        disabled={loading}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                      >
                        {DOMAINS.map((item) => (
                          <option key={item.slug} value={item.slug}>
                            {item.name} — {item.description}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Create a password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={loading}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        Use at least 8 characters.
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="confirmPassword">Confirm password</Label>
                      <Input
                        id="confirmPassword"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Re-enter password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <Button type="submit" className="mt-6 w-full" disabled={loading}>
                      {loading ? "Creating account..." : "Submit Application"}
                    </Button>
                  </form>

                  <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link
                      href="/login"
                      className="font-bold text-foreground underline underline-offset-4 hover:text-primary"
                    >
                      Sign in here
                    </Link>
                  </div>
                </CardContent>
              </>
            ) : (
              <>
                <CardHeader className="text-center">
                  <CardTitle className="font-heading text-2xl">Check your email</CardTitle>
                  <CardDescription>
                    Enter the 6-digit verification code we sent to{" "}
                    <strong className="text-foreground">{email}</strong>.
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {errorMessage && (
                    <div className="mb-4">
                      <FieldError>{errorMessage}</FieldError>
                    </div>
                  )}

                  {notice && (
                    <div className="mb-4 rounded-xl border border-primary/40 bg-primary/10 p-3.5 text-center text-sm font-semibold text-foreground">
                      {notice}
                    </div>
                  )}

                  <form onSubmit={handleVerify} className="space-y-4">
                    <div>
                      <Label htmlFor="token" className="mt-0">
                        Verification code
                      </Label>
                      <Input
                        id="token"
                        name="token"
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

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loading || token.length !== 6}
                    >
                      {loading ? "Verifying..." : "Verify and continue"}
                    </Button>
                  </form>

                  <div className="mt-4 text-center">
                    <Button
                      type="button"
                      variant="alt"
                      className="w-full"
                      onClick={handleResend}
                      disabled={loading}
                    >
                      Send a new code
                    </Button>
                  </div>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
