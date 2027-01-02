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

export default function HomePage() {
  const router = useRouter();
  const { name, role, domain, isAuthenticated, signOut } = useAuth();
  const firstName = name?.trim().split(/\s+/)[0] || "Student";
  const activeTrack = domain?.trim() || "Code Crafters";

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [trailTrack, setTrailTrack] = useState<TrackMilestones | null>(null);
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

        {/* Compact Next Task with aligned buttons */}
        <Card className="min-w-0 border-2 border-primary">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="attn">Next task</Badge>
                <Meta>Due in 7 days</Meta>
              </div>
              <h2 className="font-heading text-lg font-semibold leading-snug">
                Build a responsive web interface
              </h2>
              <p className="text-sm text-muted-foreground">
                Follow the task steps in your workspace, build the interface, and submit your work.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:justify-end">
              <Button
                size="sm"
                onClick={() => {
                  window.location.href = "/work?focus=next";
                }}
              >
                Start this task
              </Button>
              <Button
                size="sm"
                variant="alt"
                onClick={() => {
                  window.location.href = "/tracks";
                }}
              >
                Explore tracks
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
                  { label: "Level", value: "Beginner" },
                  { label: "Approved tasks", value: "2 of 4" },
                  { label: "XP earned", value: "240 XP" },
                ]}
              />
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Track completion</span>
                  <b>50%</b>
                </div>
                <Progress value={50} />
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
