"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const supabase = createClient();

  async function handleResetRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");

    if (!email.trim()) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setSubmitted(true);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "An unexpected error occurred.");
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

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-[460px]">
          <Link
            href="/login"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            ← Back to sign in
          </Link>

          <Card className="border border-border/80 shadow-md">
            <CardHeader className="text-center">
              <CardTitle className="font-heading text-2xl">Reset your password</CardTitle>
              <CardDescription>
                Enter the email associated with your PCIC account and we will send a password reset
                link.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {submitted ? (
                <div className="rounded-2xl border border-primary/30 bg-primary/10 p-6 text-center">
                  <span className="mb-3 inline-grid size-12 place-items-center rounded-full bg-primary/20 text-2xl">
                    📬
                  </span>
                  <h3 className="font-heading text-xl font-semibold text-foreground">
                    Instructions Sent
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    If an account exists for <strong className="text-foreground">{email}</strong>,
                    you will receive a link to set a new password shortly.
                  </p>
                  <div className="mt-6">
                    <Link href="/login">
                      <Button variant="alt" className="w-full">
                        Back to Sign In
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {errorMessage && (
                    <div className="mb-4">
                      <FieldError>{errorMessage}</FieldError>
                    </div>
                  )}

                  <form onSubmit={handleResetRequest} className="space-y-4">
                    <div>
                      <Label htmlFor="email" className="mt-0">
                        Email Address
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="student@university.edu"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={loading}
                      />
                    </div>

                    <Button type="submit" className="mt-6 w-full" disabled={loading}>
                      {loading ? "Sending link..." : "Send Reset Link"}
                    </Button>
                  </form>

                  <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
                    Remember your password?{" "}
                    <Link
                      href="/login"
                      className="font-bold text-foreground underline underline-offset-4 hover:text-primary"
                    >
                      Back to Sign In
                    </Link>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
