"use client";

import { useEffect, useMemo, useState } from "react";
import type { Enrollment, Track } from "@pcic/shared";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const MAX_ACTIVE_TRACKS = 2;

const MOCK_TRACKS: Track[] = [
  {
    id: "00000000-0000-0000-0000-000000000101",
    slug: "code-crafters-foundations",
    title: "Code Crafters Foundations",
    summary:
      "Build core programming fluency, algorithmic problem-solving, and practical software applications.",
    difficulty: "beginner",
    estimatedWeeks: 6,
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
    domain: { slug: "cyber-security", name: "Cyber Security" },
  },
];

export default function TracksPage() {
  const { name, role, isAuthenticated, signOut } = useAuth();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usingMock, setUsingMock] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [tracksRes, enrollmentsRes] = await Promise.all([
          fetch(`${API_BASE}/v1/tracks`, { credentials: "include" }),
          fetch(`${API_BASE}/v1/tracks/enrollments`, { credentials: "include" }),
        ]);

        if (!tracksRes.ok) {
          throw new Error("Could not load published tracks from API.");
        }

        const tracksJson = (await tracksRes.json()) as { tracks?: Track[] };
        const enrollmentsJson = enrollmentsRes.ok
          ? ((await enrollmentsRes.json()) as { enrollments?: Enrollment[] })
          : { enrollments: [] };

        if (!cancelled) {
          setTracks(tracksJson.tracks ?? []);
          setEnrollments(enrollmentsJson.enrollments ?? []);
          setUsingMock(false);
        }
      } catch {
        if (!cancelled) {
          setTracks(MOCK_TRACKS);
          setEnrollments([]);
          setUsingMock(true);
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
  }, []);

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
    if (!query) return tracks;

    return tracks.filter(
      (track) =>
        track.title.toLowerCase().includes(query) ||
        track.domain.name.toLowerCase().includes(query) ||
        track.difficulty.toLowerCase().includes(query) ||
        (track.summary ?? "").toLowerCase().includes(query),
    );
  }, [search, tracks]);

  async function handleEnrol(trackId: string) {
    if (enrollingId || enrolledTrackIds.has(trackId) || atLimit) return;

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
      const res = await fetch(`${API_BASE}/v1/tracks/${trackId}/enrol`, {
        method: "POST",
        credentials: "include",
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

                      {isEnrolled ? (
                        <Badge>Enrolled</Badge>
                      ) : (
                        <Button
                          size="sm"
                          disabled={atLimit || isEnrolling}
                          onClick={() => void handleEnrol(track.id)}
                        >
                          {isEnrolling ? "Enrolling..." : atLimit ? "Max 2 active" : "Enrol"}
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
