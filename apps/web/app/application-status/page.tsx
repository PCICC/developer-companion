"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface ApplicationStatus {
  status: "approved" | "pending" | "rejected";
  reason: string | null;
  createdAt: string | null;
  decidedAt: string | null;
}

export default function ApplicationStatusPage() {
  const router = useRouter();
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStatus() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const accessToken = data.session?.access_token;

        if (!accessToken) {
          setError("Please log in to view your application status.");
          return;
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/eligibility/status`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        const result = await response.json();

        if (!response.ok) {
          if (response.status === 404 && result.code === "application_not_found") {
            router.replace("/onboarding");
            return;
          }
          setError(result.message ?? "Could not retrieve your application status.");
          return;
        }

        // Approved members skip this page entirely and go straight to the app.
        if ((result as ApplicationStatus).status === "approved") {
          router.replace("/");
          return;
        }

        setApplication(result as ApplicationStatus);
      } catch {
        setError("Could not connect to the server. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    void loadStatus();
  }, [router]);

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  if (loading) {
    return <main className="mx-auto max-w-md p-6">Loading application status...</main>;
  }

  if (error) {
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="mb-3 text-2xl font-semibold">Application status</h1>
        <p role="alert" className="mb-4 text-sm text-red-700">
          {error}
        </p>
        <Link href="/login" className="font-medium text-blue-600 hover:underline">
          Return to login
        </Link>
      </main>
    );
  }

  if (!application) return null;

  const statusDetails = {
    pending: {
      title: "Application under review",
      description: "Your application needs manual review by the PCIC administration team.",
    },
    rejected: {
      title: "Application not approved",
      description: "You are not a PCIC member.",
    },
    approved: {
      title: "Application approved",
      description: "Your PCIC membership has been approved.",
    },
  };

  const details = statusDetails[application.status];

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-2xl font-semibold">Your PCIC application</h1>

      <div className="rounded-lg border border-neutral-200 p-5 dark:border-neutral-700">
        <p className="mb-2 text-sm text-neutral-500">Status</p>

        <h2 className="mb-3 text-xl font-semibold capitalize">{application.status}</h2>

        <p className="mb-4 text-sm">{details.description}</p>

        {application.reason && (
          <div className="rounded-md bg-neutral-100 p-3 text-sm dark:bg-neutral-800">
            <strong>Reason:</strong> {application.reason}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={logout}
        className="mt-5 block font-medium text-blue-600 hover:underline"
      >
        Log out
      </button>
    </main>
  );
}
