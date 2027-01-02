"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@pcic/ui";
import { useAuth } from "../../../lib/auth/auth-context";

const configuredApiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(
  /\/+$/,
  "",
);
const API_V1_BASE = configuredApiUrl.endsWith("/api/v1")
  ? configuredApiUrl
  : configuredApiUrl.endsWith("/api")
    ? `${configuredApiUrl}/v1`
    : `${configuredApiUrl}/api/v1`;

interface Milestone {
  id: string;
  title: string;
  position: number;
  status: string;
  blockers: string[];
}
interface Progress {
  track: { id: string; title: string; summary: string | null; domain: { name: string } | null };
  milestones: Milestone[];
  completedCount: number;
  totalCount: number;
  progressPercent: number;
}

const statusStyles: Record<string, string> = {
  locked: "bg-muted text-muted-foreground",
  available: "bg-secondary text-foreground",
  in_progress: "bg-primary/10 text-primary",
  submitted: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  complete: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
};

export default function TrackProgressPage() {
  const { trackId } = useParams<{ trackId: string }>();
  const router = useRouter();
  const { name, role, domain, session, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const [data, setData] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!session?.access_token) {
      router.replace(`/login?next=${encodeURIComponent(`/tracks/${trackId}`)}`);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    void fetch(`${API_V1_BASE}/tracks/${encodeURIComponent(trackId)}/progress`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as Progress & { message?: string };
        if (!response.ok) throw new Error(body.message ?? "Could not load track progress.");
        if (!cancelled) setData(body);
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load track progress. Please try again.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, session?.access_token, trackId, router]);

  return (
    <AppShell
      name={name}
      role={role}
      pathname={`/tracks/${trackId}`}
      domain={domain}
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <Link
          href="/tracks"
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          ← All tracks
        </Link>
        {loading ? (
          <div
            role="status"
            className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
          >
            Loading track progress…
          </div>
        ) : error ? (
          <section
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 p-5"
          >
            <h1 className="font-semibold text-foreground">Track progress unavailable</h1>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          </section>
        ) : data ? (
          <>
            <header className="space-y-2">
              {data.track.domain?.name && (
                <p className="text-sm font-medium text-primary">{data.track.domain.name}</p>
              )}
              <h1 className="break-words text-3xl font-bold tracking-tight text-foreground">
                {data.track.title}
              </h1>
              {data.track.summary && (
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                  {data.track.summary}
                </p>
              )}
            </header>
            <section
              aria-label="Overall track progress"
              className="rounded-xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-foreground">Your progress</h2>
                <p className="text-sm text-muted-foreground">
                  {data.completedCount} of {data.totalCount} milestones complete{" "}
                  <span className="font-semibold tabular-nums text-foreground">
                    ({data.progressPercent}%)
                  </span>
                </p>
              </div>
              <div
                className="mt-3 h-3 overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-label="Track completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={data.progressPercent}
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${data.progressPercent}%` }}
                />
              </div>
            </section>
            <section aria-labelledby="milestones-heading" className="space-y-3">
              <h2 id="milestones-heading" className="text-xl font-semibold text-foreground">
                Milestones
              </h2>
              {data.milestones.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
                  This track has no milestones yet.
                </div>
              ) : (
                <ol className="space-y-3">
                  {data.milestones.map((milestone, index) => (
                    <li
                      key={milestone.id}
                      className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 gap-3">
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-foreground">
                            {index + 1}
                          </span>
                          <h3 className="break-words pt-1 font-semibold text-foreground">
                            {milestone.title}
                          </h3>
                        </div>
                        <span
                          className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[milestone.status] ?? statusStyles.available}`}
                        >
                          {milestone.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      {milestone.blockers.map((blocker) => (
                        <p
                          key={blocker}
                          className="mt-3 pl-11 text-sm leading-5 text-muted-foreground"
                        >
                          {blocker}
                        </p>
                      ))}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
            Track progress is unavailable right now.
          </div>
        )}
      </div>
    </AppShell>
  );
}
