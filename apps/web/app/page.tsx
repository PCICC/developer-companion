"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppShell,
  Badge,
  BadgeItem,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Hero,
  KeyValue,
  ListRow,
  Meta,
  Progress,
  TrailChart,
} from "@pcic/ui";
import type { TrackMilestones } from "@pcic/shared";
import { useAuth } from "../lib/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { completeMilestone, fetchMemberMilestones, getAccessToken } from "../lib/milestones/api";

interface EnrolledTrackProgress {
  track: {
    id: string;
    title: string;
    summary: string;
    domain: { slug: string; name: string } | null;
  };
  enrollment: {
    id: string;
    status: string;
    enrolledAt: string;
    completedAt: string | null;
  };
  completedCount: number;
  totalCount: number;
  percentage: number;
  milestones: {
    id: string;
    title: string;
    position: number;
    status: "locked" | "available" | "in_progress" | "submitted" | "complete";
  }[];
}

export default function HomePage() {
  const router = useRouter();
  const { name, role, domain, isAuthenticated, signOut } = useAuth();
  const firstName = name?.trim().split(/\s+/)[0] || "Student";
  const activeTrack = domain?.trim() || "Code Crafters";

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [trailTrack, setTrailTrack] = useState<TrackMilestones | null>(null);
  const [enrolledTracks, setEnrolledTracks] = useState<EnrolledTrackProgress[]>([]);
  const [markingMilestone, setMarkingMilestone] = useState(false);
  const [trailMessage, setTrailMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function checkAccess() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const accessToken = data.session?.access_token;

        if (!accessToken) {
          router.replace("/login");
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

        if (!response.ok) {
          if (response.status === 401) {
            router.replace("/login");
          } else {
            router.replace("/application-status");
          }
          return;
        }

        const result = (await response.json()) as {
          status?: string;
        };

        if (result.status === "approved") {
          if (!cancelled) setAuthorized(true);
          const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(
            /\/+$/,
            "",
          );
          try {
            const enrollmentsRes = await fetch(`${apiBase}/api/v1/tracks/enrollments`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (enrollmentsRes.ok) {
              const enrollmentsJson = (await enrollmentsRes.json()) as {
                enrollments?: { trackId: string; status: string }[];
              };
              const activeEnrollments = (enrollmentsJson.enrollments ?? []).filter(
                (e) => e.status === "active",
              );
              const progressResults = await Promise.all(
                activeEnrollments.slice(0, 2).map(async (e) => {
                  const res = await fetch(`${apiBase}/api/v1/tracks/${e.trackId}/progress`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                  });
                  return res.ok ? ((await res.json()) as EnrolledTrackProgress) : null;
                }),
              );
              if (!cancelled) {
                setEnrolledTracks(
                  progressResults.filter((p): p is EnrolledTrackProgress => p !== null),
                );
              }
            }
          } catch {
            // Keep empty enrolled tracks if fetch fails.
          }
          try {
            const milestoneData = await fetchMemberMilestones(accessToken);
            if (!cancelled && milestoneData.tracks.length > 0) {
              const matched =
                milestoneData.tracks.find(
                  (t) =>
                    t.domainName.toLowerCase() === activeTrack.toLowerCase() ||
                    t.domainSlug === activeTrack,
                ) ?? milestoneData.tracks[0];
              if (matched) setTrailTrack(matched);
            }
          } catch {
            // Keep fallback trail display if milestones cannot be fetched yet.
          }
        } else {
          router.replace("/application-status");
        }
      } catch {
        router.replace("/login");
      } finally {
        if (!cancelled) setCheckingAccess(false);
      }
    }

    void checkAccess();

    return () => {
      cancelled = true;
    };
  }, [router, activeTrack]);

  const primaryEnrolled = enrolledTracks[0] ?? null;
  const nextEnrolledMilestone =
    primaryEnrolled?.milestones.find((m) => m.status !== "complete" && m.status !== "locked") ??
    null;

  const totalEnrolledMilestones = enrolledTracks.reduce((sum, t) => sum + t.totalCount, 0);
  const completedEnrolledMilestones = enrolledTracks.reduce((sum, t) => sum + t.completedCount, 0);
  const overallCompletionPct =
    totalEnrolledMilestones > 0
      ? Math.round((completedEnrolledMilestones / totalEnrolledMilestones) * 100)
      : 0;

  const nextMilestone =
    trailTrack?.milestones.find((m) => m.status !== "complete" && m.status !== "locked") ?? null;

  async function handleCompleteNextMilestone() {
    if (!nextMilestone || !trailTrack) return;
    setTrailMessage("");
    setMarkingMilestone(true);

    try {
      const accessToken = await getAccessToken();
      if (!accessToken) {
        router.replace("/login");
        return;
      }

      const result = await completeMilestone(accessToken, nextMilestone.id);

      setTrailTrack((prev) => {
        if (!prev) return prev;
        const updatedMilestones = prev.milestones.map((m) =>
          m.id === nextMilestone.id
            ? {
                ...m,
                status: result.milestoneProgress.status,
                completedAt: result.milestoneProgress.completedAt,
              }
            : m,
        );
        return {
          ...prev,
          enrollmentStatus: result.trackCompleted
            ? "completed"
            : (prev.enrollmentStatus ?? "active"),
          completedCount: updatedMilestones.filter((m) => m.status === "complete").length,
          milestones: updatedMilestones,
        };
      });

      setTrailMessage(
        result.xpAwarded > 0
          ? `Marked "${nextMilestone.title}" complete (+${String(result.xpAwarded)} XP).`
          : `Marked "${nextMilestone.title}" complete.`,
      );
    } catch (err) {
      setTrailMessage(err instanceof Error ? err.message : "Could not mark milestone complete.");
    } finally {
      setMarkingMilestone(false);
    }
  }

  if (checkingAccess || !authorized) {
    return <main className="mx-auto max-w-md p-6">Checking your membership access...</main>;
  }

  return (
    <AppShell
      name={name}
      role={role}
      domain={activeTrack}
      pathname="/"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <p className="mb-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Dashboard
      </p>
      <Hero
        title={
          <>
            Welcome back, <em>{firstName}.</em>
          </>
        }
        description="Pick up right where you left off in your active track."
      />

      <div className="mt-7 grid min-w-0 gap-6">
        {/* Full-Width Learning Trail */}
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle>Your learning trail</CardTitle>
                <Meta className="mt-0.5 block">
                  {trailTrack ? trailTrack.title : `${activeTrack} milestones`}
                </Meta>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/milestones"
                  className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                  All milestones →
                </Link>
                {trailTrack &&
                trailTrack.totalCount > 0 &&
                trailTrack.completedCount === trailTrack.totalCount ? (
                  <Badge variant="ok">Completed</Badge>
                ) : (
                  <Badge variant="wait">In progress</Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto pt-1 pb-4">
            <div className="mx-auto max-w-3xl">
              <TrailChart
                milestones={
                  trailTrack && trailTrack.milestones.length > 0
                    ? trailTrack.milestones.map((m) => m.title)
                    : ["Research", "Design", "Build", "Launch"]
                }
                completedCount={trailTrack ? trailTrack.completedCount : 1}
                doneInCurrent={trailTrack ? 0 : 2}
                totalInCurrent={trailTrack ? 1 : 4}
                showStart={trailTrack ? trailTrack.completedCount === 0 : false}
              />
            </div>

            {trailTrack && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                <div className="text-sm text-muted-foreground">
                  {nextMilestone ? (
                    <>
                      Next milestone:{" "}
                      <strong className="font-semibold text-foreground">
                        {nextMilestone.title}
                      </strong>
                      {nextMilestone.xpValue > 0 && (
                        <span className="ml-2 font-mono text-xs text-primary">
                          +{nextMilestone.xpValue} XP
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="font-semibold text-foreground">All milestones completed!</span>
                  )}
                  {trailMessage && (
                    <span className="ml-3 text-xs font-medium text-primary">{trailMessage}</span>
                  )}
                </div>

                {nextMilestone && (
                  <Button
                    size="sm"
                    disabled={markingMilestone}
                    onClick={handleCompleteNextMilestone}
                  >
                    {markingMilestone ? "Saving..." : "Mark milestone complete"}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Enrolled Active Tracks (M2-9) */}
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Your active tracks</CardTitle>
              <Meta className="mt-0.5 block">
                {enrolledTracks.length > 0
                  ? `${enrolledTracks.length} of 2 active track slots used`
                  : "Enrol in up to 2 tracks to start learning"}
              </Meta>
            </div>
            <Link
              href="/tracks"
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Browse tracks →
            </Link>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {enrolledTracks.length === 0 ? (
              <div className="col-span-full flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-border p-4 sm:flex-row sm:items-center">
                <p className="text-sm text-muted-foreground">
                  You are not enrolled in any tracks yet.
                </p>
                <Button size="sm" onClick={() => router.push("/tracks")}>
                  Explore tracks
                </Button>
              </div>
            ) : (
              enrolledTracks.map((item) => (
                <div
                  key={item.track.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="ok">{item.track.domain?.name ?? "Track"}</Badge>
                      <Meta>
                        {item.completedCount}/{item.totalCount} milestones
                      </Meta>
                    </div>
                    <h3 className="font-heading text-base font-semibold">{item.track.title}</h3>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Progress</span>
                      <b>{item.percentage}%</b>
                    </div>
                    <Progress value={item.percentage} />
                    <Button
                      size="sm"
                      variant="alt"
                      className="w-full"
                      onClick={() => router.push(`/tracks/${item.track.id}`)}
                    >
                      Continue track
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Compact Next Task with aligned buttons */}
        <Card className="min-w-0 border-2 border-primary">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="attn">Next task</Badge>
                <Meta>{primaryEnrolled ? primaryEnrolled.track.title : "No active track"}</Meta>
              </div>
              <h2 className="font-heading text-lg font-semibold leading-snug">
                {nextEnrolledMilestone
                  ? nextEnrolledMilestone.title
                  : primaryEnrolled
                    ? "All milestones completed!"
                    : "Choose a learning track to begin"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {nextEnrolledMilestone
                  ? "Open your track page to view the milestone brief and continue your progress."
                  : primaryEnrolled
                    ? "You have completed every milestone in this track."
                    : "Browse published tracks and enrol to unlock your next milestone."}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:justify-end">
              {primaryEnrolled ? (
                <Button
                  size="sm"
                  onClick={() => router.push(`/tracks/${primaryEnrolled.track.id}`)}
                >
                  Open track
                </Button>
              ) : (
                <Button size="sm" onClick={() => router.push("/tracks")}>
                  Explore tracks
                </Button>
              )}
              <Button size="sm" variant="alt" onClick={() => router.push("/tracks")}>
                All tracks
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Two-column row: Progress summary (left) & Announcements (right) matched in height */}
        <div className="grid min-w-0 items-stretch gap-6 md:grid-cols-2">
          <Card className="flex h-full min-w-0 flex-col">
            <CardHeader>
              <CardTitle>Progress summary</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-4">
              <KeyValue
                items={[
                  { label: "Active tracks", value: `${enrolledTracks.length} of 2` },
                  {
                    label: "Milestones completed",
                    value: `${completedEnrolledMilestones} of ${totalEnrolledMilestones}`,
                  },
                  {
                    label: "XP earned",
                    value: `${trailTrack ? trailTrack.completedCount * 100 : 0} XP`,
                  },
                ]}
              />
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Overall track completion</span>
                  <b>{overallCompletionPct}%</b>
                </div>
                <Progress value={overallCompletionPct} />
              </div>
            </CardContent>
          </Card>

          <Card className="flex h-full min-w-0 flex-col">
            <CardHeader>
              <CardTitle>Announcements</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-center divide-y divide-border">
              <ListRow className="py-3">
                <div className="min-w-0 flex-1 pr-3">
                  <b className="block text-sm font-semibold">Weekly community update</b>
                  <Meta className="mt-0.5 block">New learning opportunities</Meta>
                </div>
                <Badge variant="attn" className="shrink-0">
                  New
                </Badge>
              </ListRow>
              <ListRow className="py-3">
                <div className="min-w-0 flex-1 pr-3">
                  <b className="block text-sm font-semibold">Mentor office hours</b>
                  <Meta className="mt-0.5 block">Session schedule available</Meta>
                </div>
              </ListRow>
            </CardContent>
          </Card>
        </div>

        {/* Achievements below */}
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>Achievements</CardTitle>
            <a
              href="/profile"
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              View all badges →
            </a>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <BadgeItem title="Joined a learning track" earned />
            <BadgeItem title="First task started" earned />
            <BadgeItem title="First submission" />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
