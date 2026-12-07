"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

const input =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);

    try {
      const supabase = createClient();

      // Step 1: Log in.
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: String(form.get("email")).trim().toLowerCase(),
        password: String(form.get("password")),
      });

      if (signInError) {
        setError("Email or password is incorrect. Please try again.");
        return;
      }

      // Step 2: Get the authenticated user's access token.
      const accessToken = data.session?.access_token;

      if (!accessToken) {
        setError("Login succeeded, but your session could not be retrieved.");
        return;
      }

      // Step 3: Retrieve the user's application status.
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/eligibility/status`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      const result = (await response.json()) as {
        status?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(result.message ?? "Could not retrieve your application status.");
        return;
      }

      // Step 4: Redirect according to the application status.
      if (result.status === "approved") {
        router.replace("/");
      } else {
        router.replace("/application-status");
      }

      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-2xl font-semibold">Log in to PCIC</h1>

      <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
        New to PCIC?{" "}
        <Link className="font-medium text-blue-600 hover:underline" href="/signup">
          Create an account
        </Link>
      </p>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm">Email</span>
          <input name="email" type="email" required autoComplete="email" className={input} />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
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

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {loading ? "Checking your application..." : "Log in"}
        </button>
      </form>
    </main>
  );
}
