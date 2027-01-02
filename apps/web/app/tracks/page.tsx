"use client";

import { useEffect, useMemo, useState } from "react";
import type { Enrollment, Track } from "@pcic/shared";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

const configuredApiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(
  /\/+$/,
  "",
);
const API_V1_BASE = configuredApiUrl.endsWith("/api/v1")
  ? configuredApiUrl
  : configuredApiUrl.endsWith("/api")
    ? `${configuredApiUrl}/v1`
    : `${configuredApiUrl}/api/v1`;
const MAX_ACTIVE_TRACKS = 2;

class ApiResponseError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function normalizeDomain(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function responseErrorMessage(response: Response) {
  const body = (await response.json().catch(() => ({}))) as { message?: string };
  return body.message ?? `The request failed with status ${response.status}.`;
}

const MOCK_TRACKS: Track[] = [
  {
    id: "00000000-0000-0000-0000-000000000101",
    slug: "code-crafters-foundations",
    title: "Code Crafters Foundations",
    summary:
      "Build core programming fluency, algorithmic problem-solving, and practical software applications.",
    difficulty: "beginner",
    estimatedWeeks: 6,
    projectCount: 3,
    totalXp: 600,
    domain: { slug: "code-crafters", name: "Code Crafters" },
  },
  {
    id: "00000000-0000-0000-0000-000000000102",
    slug: "data-science-essentials",
    title: "Data Science Essentials",
    summary:
      "Work with structured datasets, uncover patterns with statistics, and build clear analytical workflows.",
    difficulty: "intermediate",
    estimatedWeeks: 8,
    projectCount: 4,
    totalXp: 800,
    domain: { slug: "data-science", name: "Data Science" },
  },
  {
    id: "00000000-0000-0000-0000-000000000103",
    slug: "cyber-security-fundamentals",
    title: "Cyber Security Fundamentals",
    summary:
      "Understand system vulnerabilities, network fundamentals, and practical security defenses.",
    difficulty: "beginner",
    estimatedWeeks: 6,
    projectCount: 3,
    totalXp: 600,
    domain: { slug: "cyber-security", name: "Cyber Security" },
  },
];

export default function TracksPage() {
  const { name, role, domain, session, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const accessToken = session?.access_token;
  const [tracks, setTracks] = useState<Track[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [search, setSearch] = useState("");
  const [selectedDomain, setSelectedDomain] = useState(domain);
  const [allDomains, setAllDomains] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usingMock, setUsingMock] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (authLoading) return;
      if (!accessToken) {
        setTracks([]);
        setEnrollments([]);
        setUsingMock(false);
        setError("Sign in to browse and enrol in tracks.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      const headers = { Authorization: `Bearer ${accessToken}` };

      try {
        const [tracksRes, enrollmentsRes] = await Promise.all([
          fetch(`${API_V1_BASE}/tracks`, { headers }),
          fetch(`${API_V1_BASE}/tracks/enrollments`, { headers }),
        ]);

        const failedResponses = [tracksRes, enrollmentsRes].filter((response) => !response.ok);
        const failedResponse =
          failedResponses.find((response) => response.status >= 400 && response.status < 500) ??
          failedResponses[0];
        if (failedResponse) {
          throw new ApiResponseError(
            failedResponse.status,
            await responseErrorMessage(failedResponse),
          );
        }

        const tracksJson = (await tracksRes.json()) as { tracks?: Track[] };
        const enrollmentsJson = (await enrollmentsRes.json()) as { enrollments?: Enrollment[] };

        if (!cancelled) {
          setTracks(tracksJson.tracks ?? []);
          setEnrollments(enrollmentsJson.enrollments ?? []);
          setUsingMock(false);
        }
      } catch (cause) {
        if (!cancelled) {
          if (cause instanceof ApiResponseError && cause.status >= 400 && cause.status < 500) {
            setTracks([]);
            setEnrollments([]);
            setUsingMock(false);
            setError(cause.message);
          } else {
            setTracks(MOCK_TRACKS);
            setEnrollments([]);
            setUsingMock(true);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, authLoading]);

  const domainOptions = useMemo(
    () => [...new Map(tracks.map((track) => [track.domain.slug, track.domain])).values()],
    [tracks],
  );

  useEffect(() => {
    const fallbackDomain = domainOptions[0]?.slug;
    if (!fallbackDomain) return;
    const requested = domain
      ? domainOptions.find(
          (option) =>
            normalizeDomain(option.slug) === normalizeDomain(domain) ||
            normalizeDomain(option.name) === normalizeDomain(domain),
        )
      : undefined;
    setSelectedDomain((current) => {
      const currentOption = domainOptions.find((option) => option.slug === current);
      return requested?.slug ?? currentOption?.slug ?? fallbackDomain;
    });
  }, [domain, domainOptions]);

  const activeEnrollments = useMemo(
    () => enrollments.filter((e) => e.status === "active"),
    [enrollments],
  );

  const enrolledTrackIds = useMemo(
    () => new Set(activeEnrollments.map((e) => e.trackId)),
    [activeEnrollments],
  );

  const atLimit = activeEnrollments.length >= MAX_ACTIVE_TRACKS;

  const filteredTracks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tracks.filter(
      (track) =>
        (allDomains || track.domain.slug === selectedDomain) &&
        (!query ||
          track.title.toLowerCase().includes(query) ||
          track.domain.name.toLowerCase().includes(query) ||
          track.difficulty.toLowerCase().includes(query) ||
          (track.summary ?? "").toLowerCase().includes(query)),
    );
  }, [allDomains, search, selectedDomain, tracks]);

  async function handleEnrol(trackId: string) {
    if (enrollingId || withdrawingId || enrolledTrackIds.has(trackId) || atLimit) return;

    setEnrollingId(trackId);
    setError(null);

    if (usingMock) {
      setEnrollments((prev) => [
        ...prev,
        {
          id: `mock-${trackId}`,
          trackId,
          status: "active",
          enrolledAt: new Date().toISOString(),
          completedAt: null,
        },
      ]);
      setEnrollingId(null);
      return;
    }

    try {
      const res = await fetch(`${API_V1_BASE}/tracks/${trackId}/enrol`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken ?? ""}` },
      });

      const body = (await res.json().catch(() => ({}))) as {
        enrollment?: Enrollment;
        message?: string;
      };

      if (!res.ok || !body.enrollment) {
        setError(body.message ?? "Could not enrol in this track.");
        return;
      }

      const created = body.enrollment;
      setEnrollments((prev) => [...prev.filter((e) => e.trackId !== trackId), created]);
    } catch {
      setError("Network error while enrolling. Please try again.");
    } finally {
      setEnrollingId(null);
    }
  }

  async function handleWithdraw(trackId: string) {
    if (enrollingId || withdrawingId || !enrolledTrackIds.has(trackId)) return;

    setWithdrawingId(trackId);
    setError(null);

    if (usingMock) {
      setEnrollments((prev) =>
        prev.map((enrollment) =>
          enrollment.trackId === trackId ? { ...enrollment, status: "withdrawn" } : enrollment,
        ),
      );
      setWithdrawingId(null);
      return;
    }

    try {
      const res = await fetch(`${API_V1_BASE}/tracks/${trackId}/withdraw`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken ?? ""}` },
      });

      const body = (await res.json().catch(() => ({}))) as {
        enrollment?: Enrollment;
        message?: string;
      };

      if (!res.ok || !body.enrollment) {
        setError(body.message ?? "Could not withdraw from this track.");
        return;
      }

      const updated = body.enrollment;
      setEnrollments((prev) => [
        ...prev.filter((enrollment) => enrollment.trackId !== trackId),
        updated,
      ]);
    } catch {
      setError("Network error while withdrawing. Please try again.");
    } finally {
      setWithdrawingId(null);
    }
  }

  return (
    <AppShell
      name={name}
      role={role}
      pathname="/tracks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Learning Tracks"
          title="Browse and enrol in tracks"
          description="Explore published learning tracks and enrol in up to 2 active tracks at a time."
        />

        <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
            <span>
              {filteredTracks.length} of {tracks.length} published tracks
            </span>
            <span>·</span>
            <span>
              Active enrolments:{" "}
              <strong className="font-semibold text-foreground">
                {activeEnrollments.length} / {MAX_ACTIVE_TRACKS}
              </strong>
            </span>
            {usingMock && (
              <>
                <span>·</span>
                <Badge variant="mut">Mock data</Badge>
              </>
            )}
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter tracks..."
            aria-label="Filter learning tracks"
            className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-56"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="track-domain" className="text-sm font-medium text-foreground">
            Domain
          </label>
          <select
            id="track-domain"
            value={selectedDomain}
            disabled={allDomains || domainOptions.length === 0}
            onChange={(event) => setSelectedDomain(event.target.value)}
            className="h-9 rounded-[10px] border border-border bg-card px-3 text-sm text-foreground disabled:opacity-60"
          >
            {domainOptions.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant={allDomains ? "default" : "outline"}
            aria-pressed={allDomains}
            onClick={() => setAllDomains((enabled) => !enabled)}
          >
            {allDomains ? "Show selected domain" : "All domains"}
          </Button>
        </div>

        {error && (
          <div className="rounded-[10px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-sm text-muted-foreground">Loading published tracks...</div>
        ) : filteredTracks.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            No published tracks match your filter.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredTracks.map((track) => {
              const isEnrolled = enrolledTrackIds.has(track.id);
              const isEnrolling = enrollingId === track.id;
              const isWithdrawing = withdrawingId === track.id;

              return (
                <Card key={track.id} className="flex flex-col justify-between">
                  <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="secondary">{track.domain.name}</Badge>
                        <Badge variant="mut" className="capitalize">
                          {track.difficulty}
                        </Badge>
                      </div>

                      <div>
                        <h2 className="text-lg font-semibold text-foreground">{track.title}</h2>
                        {track.summary && (
                          <p className="mt-1.5 text-sm text-muted-foreground">{track.summary}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-xs text-muted-foreground">
                        {track.estimatedWeeks ? `${track.estimatedWeeks} weeks` : "Self-paced"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {track.projectCount} {track.projectCount === 1 ? "project" : "projects"} ·{" "}
                        {track.totalXp} XP
                      </span>

                      {isEnrolled ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge>Enrolled</Badge>
                          <Button asChild size="sm" variant="outline">
                            <a href={`/tracks/${track.id}`}>Progress</a>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isWithdrawing || isEnrolling}
                            onClick={() => void handleWithdraw(track.id)}
                          >
                            {isWithdrawing ? "Withdrawing..." : "Withdraw"}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          disabled={atLimit || isEnrolling || isWithdrawing}
                          onClick={() => void handleEnrol(track.id)}
                        >
                          {isEnrolling
                            ? "Enrolling..."
                            : isWithdrawing
                              ? "Withdrawing..."
                              : atLimit
                                ? "Max 2 active"
                                : "Enrol"}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
