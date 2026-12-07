"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

const input =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

type Step = "form" | "code";

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("form");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    const normalizedEmail = String(form.get("email")).trim().toLowerCase();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/auth/signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: form.get("fullName"),
            email: normalizedEmail,
            studentId: form.get("studentId"),
            password: form.get("password"),
          }),
          signal: controller.signal,
        },
      );

      const body = (await response.json()) as { message?: string };

      if (!response.ok) {
        setError(body.message ?? "Something went wrong. Please try again.");
        return;
      }

      setEmail(normalizedEmail);
      setStep("code");
    } catch (submitError) {
      if (submitError instanceof Error && submitError.name === "AbortError") {
        setError("The request timed out. Please try again.");
      } else {
        setError("Could not reach the server. Check your connection and try again.");
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();

      // Step 1: Verify the applicant's email.
      const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "signup",
      });

      if (verifyError) {
        setError("That code is wrong or has expired. Check it or request a new one.");
        return;
      }

      // Step 2: Get the authenticated user's access token.
      const accessToken = verifyData.session?.access_token;

      if (!accessToken) {
        setError("Email verified, but your login session was not created. Please log in.");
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
        setError(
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
      setError("Could not complete verification and eligibility processing. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });

      if (resendError) {
        setError("Could not send a new code. Please wait a moment and try again.");
      } else {
        setNotice("A new code was sent.");
      }
    } catch {
      setError("Could not send a new code. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      {step === "form" ? (
        <>
          <h1 className="mb-4 text-2xl font-semibold">Join PCIC</h1>
          <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
            Already have an account?{" "}
            <Link className="font-medium text-blue-600 hover:underline" href="/login">
              Log in
            </Link>
          </p>

          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm">Full name</span>
              <input name="fullName" required autoComplete="name" className={input} />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm">Email address</span>
              <input name="email" type="email" required autoComplete="email" className={input} />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm">Student ID</span>
              <input name="studentId" required autoComplete="off" className={input} />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm">Password</span>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={input}
              />
              <span className="text-xs opacity-70">
                At least 8 characters, with letters and numbers.
              </span>
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-md bg-red-100 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Sign up"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="mb-4 text-2xl font-semibold">Check your email</h1>
          <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
            Enter the 6-digit code we sent to <span className="font-medium">{email}</span>.
          </p>

          <form onSubmit={onVerify} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm">Verification code</span>
              <input
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={token}
                onChange={(event) => setToken(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className={input}
              />
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-md bg-red-100 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
              >
                {error}
              </p>
            )}

            {notice && (
              <p className="rounded-md bg-green-100 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || token.length !== 6}
              className="w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60"
            >
              {loading ? "Verifying and checking eligibility..." : "Verify and continue"}
            </button>
          </form>

          <button
            type="button"
            onClick={onResend}
            disabled={loading}
            className="mt-4 w-full font-medium text-blue-600 hover:underline disabled:opacity-60"
          >
            Send a new code
          </button>
        </>
      )}
    </main>
  );
}
