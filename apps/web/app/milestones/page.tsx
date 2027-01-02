"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppShell,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FieldError,
  Meta,
  PageHeader,
  Progress,
  TrailChart,
} from "@pcic/ui";
import type { MilestoneProgressStatus, TrackMilestones } from "@pcic/shared";
import { useAuth } from "../../lib/auth/auth-context";
import { completeMilestone, fetchMemberMilestones, getAccessToken } from "../../lib/milestones/api";

const STATUS_BADGE: Record<
  MilestoneProgressStatus,
  { label: string; variant: "ok" | "wait" | "attn" | "secondary" }
> = {
  complete: { label: "Completed", variant: "ok" },
  submitted: { label: "Submitted", variant: "wait" },
  in_progress: { label: "In progress", variant: "wait" },
  available: { label: "Available", variant: "attn" },
  locked: { label: "Locked", variant: "secondary" },
};

export default function MilestonesPage() {
  const router = useRouter();
  const { name, role, domain, isAuthenticated, signOut } = useAuth();

  const [tracks, setTracks] = useState<TrackMilestones[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string>("");
  const [totalXpEarned, setTotalXpEarned] = useState(0);
  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");

  const loadMilestones = useCallback(async () => {
    setErrorMessage("");
    try {
      const token = await getAccessToken();
      if (!token) {
        router.replace("/login?next=/milestones");
        return;
      }

      const data = await fetchMemberMilestones(token);
      setTracks(data.tracks);
      setTotalXpEarned(data.summary.totalXpEarned);

      setSelectedTrackId((prev) => {
        if (prev && data.tracks.some((t) => t.id === prev)) return prev;
        return data.tracks[0]?.id ?? "";
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not load milestones.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadMilestones();
  }, [loadMilestones]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) ?? tracks[0] ?? null,
    [tracks, selectedTrackId],
  );

  async function handleMarkComplete(milestoneId: string, milestoneTitle: string) {
    setErrorMessage("");
    setNoticeMessage("");
    setCompletingId(milestoneId);

    try {
      const token = await getAccessToken();
      if (!token) {
        router.replace("/login?next=/milestones");
        return;
      }

      const result = await completeMilestone(token, milestoneId);

      setTracks((prev) =>
        prev.map((track) => {
          const containsTarget = track.milestones.some((m) => m.id === milestoneId);
          if (!containsTarget) return track;

          const updatedMilestones = track.milestones.map((m) =>
            m.id === milestoneId
              ? {
                  ...m,
                  status: result.milestoneProgress.status,
                  completedAt: result.milestoneProgress.completedAt,
                }
              : m,
          );
          const completedCount = updatedMilestones.filter((m) => m.status === "complete").length;

          return {
            ...track,
            enrollmentStatus: result.trackCompleted
              ? "completed"
              : (track.enrollmentStatus ?? "active"),
            completedCount,
            milestones: updatedMilestones,
          };
        }),
      );

      if (result.xpAwarded > 0) {
        setTotalXpEarned((xp) => xp + result.xpAwarded);
      }

      if (result.alreadyCompleted) {
        setNoticeMessage(`"${milestoneTitle}" is already marked complete.`);
      } else if (result.trackCompleted) {
        setNoticeMessage(
          `Completed "${milestoneTitle}" (+${String(result.xpAwarded)} XP) — you finished the entire track!`,
        );
      } else {
        setNoticeMessage(
          result.xpAwarded > 0
            ? `Marked "${milestoneTitle}" complete! +${String(result.xpAwarded)} XP earned.`
            : `Marked "${milestoneTitle}" complete!`,
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not mark milestone complete.");
    } finally {
      setCompletingId(null);
    }
  }

  const completionPct =
    activeTrack && activeTrack.totalCount > 0
      ? Math.round((activeTrack.completedCount / activeTrack.totalCount) * 100)
      : 0;

  return (
    <AppShell
      name={name}
      role={role}
      domain={activeTrack?.domainName ?? domain}
      pathname="/milestones"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Milestones"
          title="Track milestones"
          description="Follow your learning steps and mark each milestone complete as you finish it."
          actions={
            <Link href="/">
              <Button variant="alt" size="sm">
                Back to dashboard
              </Button>
            </Link>
          }
        />

        {errorMessage && <FieldError>{errorMessage}</FieldError>}

        {noticeMessage && (
          <div className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-semibold text-foreground">
            {noticeMessage}
          </div>
        )}

        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Loading your milestones...
            </CardContent>
          </Card>
        ) : tracks.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 p-8 text-center">
              <h2 className="font-heading text-lg font-semibold">No published milestones yet</h2>
              <p className="text-sm text-muted-foreground">
                Published tracks and milestones will appear here once available.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {tracks.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {tracks.map((track) => {
                  const active = track.id === activeTrack?.id;
                  return (
                    <Button
                      key={track.id}
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() => setSelectedTrackId(track.id)}
                    >
                      {track.domainName}: {track.title}
                    </Button>
                  );
                })}
              </div>
            )}

            {activeTrack && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="info">{activeTrack.domainName}</Badge>
                          {activeTrack.enrollmentStatus === "completed" ? (
                            <Badge variant="ok">Track completed</Badge>
                          ) : (
                            <Badge variant="wait">In progress</Badge>
                          )}
                        </div>
                        <CardTitle className="mt-2">{activeTrack.title}</CardTitle>
                        {activeTrack.summary && (
                          <Meta className="mt-1 block">{activeTrack.summary}</Meta>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                          Total XP
                        </span>
                        <p className="font-heading text-xl font-bold text-primary">
                          {totalXpEarned} XP
                        </p>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-2">
                    {activeTrack.milestones.length > 0 && (
                      <div className="overflow-x-auto">
                        <div className="mx-auto max-w-3xl">
                          <TrailChart
                            milestones={activeTrack.milestones.map((m) => m.title)}
                            completedCount={activeTrack.completedCount}
                            doneInCurrent={0}
                            totalInCurrent={1}
                            showStart={activeTrack.completedCount === 0}
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="mb-2 flex justify-between text-sm">
                        <span>
                          {activeTrack.completedCount} of {activeTrack.totalCount} milestones
                          completed
                        </span>
                        <b>{completionPct}%</b>
                      </div>
                      <Progress value={completionPct} />
                    </div>
                  </CardContent>
                </Card>

                <div className="space-y-4">
                  {activeTrack.milestones.map((milestone, index) => {
                    const badge = STATUS_BADGE[milestone.status];
                    const isComplete = milestone.status === "complete";
                    const isLocked = milestone.status === "locked";
                    const isBusy = completingId === milestone.id;

                    return (
                      <Card
                        key={milestone.id}
                        className={isComplete ? "border-primary/40 bg-card" : undefined}
                      >
                        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-muted-foreground">
                                M{index + 1}
                              </span>
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                              {milestone.xpValue > 0 && (
                                <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                                  +{milestone.xpValue} XP
                                </span>
                              )}
                              {milestone.estimatedHours !== null && (
                                <Meta>{milestone.estimatedHours} hrs est.</Meta>
                              )}
                            </div>

                            <h3 className="font-heading text-lg font-semibold text-foreground">
                              {milestone.title}
                            </h3>

                            {milestone.description && (
                              <p className="text-sm text-muted-foreground">
                                {milestone.description}
                              </p>
                            )}

                            {milestone.objectives.length > 0 && (
                              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                                {milestone.objectives.map((obj) => (
                                  <li key={obj}>{obj}</li>
                                ))}
                              </ul>
                            )}

                            {isComplete && milestone.completedAt && (
                              <p className="pt-1 font-mono text-xs text-muted-foreground">
                                Completed on {new Date(milestone.completedAt).toLocaleDateString()}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center sm:pt-1">
                            {isComplete ? (
                              <Button size="sm" variant="alt" disabled>
                                ✓ Completed
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                disabled={isLocked || isBusy}
                                onClick={() => handleMarkComplete(milestone.id, milestone.title)}
                              >
                                {isBusy ? "Saving..." : "Mark complete"}
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
