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
        // Ignore localStorage write errors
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
    setLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "signup",
      });

      if (verifyError) {
        setErrorMessage("That code is wrong or has expired. Check it or request a new one.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setErrorMessage("Could not verify your code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setErrorMessage("");
    setNotice("");
    setLoading(true);

    try {
      const { error: resendError } = await supabase.auth.resend({ type: "signup", email });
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
      {/* Top nav bar — same as login */}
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
            ← Back to dashboard
          </Link>

          <Card className="border border-border shadow-lg">
            <div className="h-1.5 w-full rounded-t-[inherit] bg-primary" />

            {step === "form" ? (
              <>
                <CardHeader className="text-center">
                  <CardTitle className="font-heading text-2xl">Apply for Membership</CardTitle>
                  <CardDescription>
                    Join the club, pick your learning domain, and start building your portfolio.
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {errorMessage && (
                    <div className="mb-5">
                      <FieldError>{errorMessage}</FieldError>
                    </div>
                  )}

                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div>
                      <Label htmlFor="fullName" className="mt-0">
                        Full Name *
                      </Label>
                      <Input
                        id="fullName"
                        type="text"
                        placeholder="Abebe Kebede"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="email" className="mt-0">
                          University Email *
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="student@university.edu"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={loading}
                        />
                      </div>

                      <div>
                        <Label htmlFor="studentId" className="mt-0">
                          Student ID *
                        </Label>
                        <Input
                          id="studentId"
                          type="text"
                          placeholder="UGR/0000/15"
                          autoComplete="off"
                          required
                          value={studentId}
                          onChange={(e) => setStudentId(e.target.value)}
                          disabled={loading}
                        />
                      </div>
                    </div>

                    <div>
                      <Label className="mt-0">Primary Domain Track *</Label>
                      <div className="mt-2 grid grid-cols-1 gap-2.5">
                        {DOMAINS.map((d) => {
                          const isSelected = domain === d.slug;
                          return (
                            <div
                              key={d.slug}
                              onClick={() => !loading && setDomain(d.slug)}
                              className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                                isSelected
                                  ? "border-primary bg-primary/10 shadow-sm"
                                  : "border-border hover:bg-secondary/50"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-heading font-semibold text-foreground">
                                  {d.name}
                                </span>
                                {isSelected && (
                                  <span className="font-mono text-xs font-bold text-primary">
                                    ✓ Selected
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {d.description}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="password" className="mt-0">
                          Password *
                        </Label>
                        <Input
                          id="password"
                          type="password"
                          placeholder="At least 8 characters"
                          autoComplete="new-password"
                          minLength={8}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          disabled={loading}
                        />
                      </div>

                      <div>
                        <Label htmlFor="confirmPassword" className="mt-0">
                          Confirm Password *
                        </Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          placeholder="Re-enter password"
                          autoComplete="new-password"
                          minLength={8}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          disabled={loading}
                        />
                      </div>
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
