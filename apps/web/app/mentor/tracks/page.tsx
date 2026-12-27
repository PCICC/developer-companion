"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../../lib/auth/auth-context";
import { createClient } from "../../../lib/supabase/client";

interface Track {
  id: string;
  title: string;
  summary: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  status: "draft" | "published" | "archived";
  created_at: string;
}

interface Domain {
  id: string;
  name: string;
}
interface Milestone {
  id: string;
  track_id: string;
  position: number;
  title: string;
  estimated_hours: number | null;
}

export default function MentorTracksPage() {
  const router = useRouter();
  const { user, name, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [domainId, setDomainId] = useState("");
  const [summary, setSummary] = useState("");
  const [difficulty, setDifficulty] = useState<Track["difficulty"]>("beginner");

  const loadTracks = useCallback(async () => {
    if (!user) return;
    setTracksLoading(true);
    const supabase = createClient();
    const { data, error: tracksError } = await supabase
      .from("tracks")
      .select("id,title,summary,difficulty,status,created_at")
      .eq("created_by", user.id)
      .order("created_at", { ascending: false });

    if (tracksError) {
      setError("Could not load your tracks. Please try again.");
    } else {
      setTracks((data ?? []) as Track[]);
    }
    setTracksLoading(false);
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !user) {
      router.replace("/login");
      return;
    }
    const activeUser = user;

    let cancelled = false;
    async function loadPage() {
      setPageLoading(true);
      setError("");
      const supabase = createClient();
      const { data: memberships, error: membershipsError } = await supabase
        .from("member_domains")
        .select("domain_id")
        .eq("member_id", activeUser.id)
        .eq("role", "mentor");

      if (cancelled) return;
      if (membershipsError) {
        setError("Could not verify your mentor domains.");
        setPageLoading(false);
        return;
      }

      const mentorDomainIds = (memberships ?? []).map(
        (membership: { domain_id: string }) => membership.domain_id,
      );
      if (mentorDomainIds.length === 0) {
        setAccessDenied(true);
        setPageLoading(false);
        return;
      }

      const { data: domainRows, error: domainsError } = await supabase
        .from("domains")
        .select("id,name")
        .in("id", mentorDomainIds)
        .order("position");

      if (cancelled) return;
      if (domainsError) {
        setError("Could not load your mentor domains.");
        setPageLoading(false);
        return;
      }

      const availableDomains = (domainRows ?? []) as Domain[];
      setDomains(availableDomains);
      setDomainId((current) =>
        availableDomains.some((domain) => domain.id === current)
          ? current
          : (availableDomains[0]?.id ?? ""),
      );

      const { data: trackRows, error: tracksError } = await supabase
        .from("tracks")
        .select("id,title,summary,difficulty,status,created_at")
        .eq("created_by", activeUser.id)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (tracksError) {
        setError("Could not load your tracks.");
      } else {
        const loadedTracks = (trackRows ?? []) as Track[];
        setTracks(loadedTracks);

        if (loadedTracks.length > 0) {
          const { data: milestoneRows, error: milestoneError } = await supabase
            .from("milestones")
            .select("id,track_id,position,title,estimated_hours")
            .in(
              "track_id",
              loadedTracks.map((track) => track.id),
            )
            .order("position", { ascending: true });

          if (cancelled) return;

          if (milestoneError) {
            setError("Could not load milestones.");
          } else {
            setMilestones((milestoneRows ?? []) as Milestone[]);
          }
        } else {
          setMilestones([]);
        }
      }

      setPageLoading(false);
    }

    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, router, user]);

  async function createTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setError("Your session has expired. Sign in again to continue.");
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/tracks`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title, domainId, summary, difficulty }),
        },
      );
      const result = (await response.json()) as {
        track?: Track;
        message?: string;
      };

      if (!response.ok) {
        setError(result.message ?? "Could not create the track.");
        return;
      }

      setTitle("");
      setSummary("");
      await loadTracks();
    } catch {
      setError("Could not create the track. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      name={name}
      role="mentor"
      pathname="/mentor/tracks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Mentor workspace"
          title="My tracks"
          description="Create a draft track for a domain you mentor and manage your tracks."
        />

        {pageLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading your mentor workspace…
          </p>
        ) : accessDenied ? (
          <Card>
            <CardContent className="p-5">
              <h2 className="font-heading text-lg font-semibold">Mentor access required</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your account is not a mentor in any domain.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-heading text-lg font-semibold">Create track</h2>
                <form onSubmit={createTrack} className="mt-4 grid min-w-0 gap-4">
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                      Title
                      <input
                        required
                        maxLength={120}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        className="h-10 min-w-0 rounded-[10px] border border-border bg-background px-3 text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                      />
                    </label>
                    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                      Domain
                      <select
                        required
                        value={domainId}
                        onChange={(event) => setDomainId(event.target.value)}
                        className="h-10 min-w-0 rounded-[10px] border border-border bg-background px-3 text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                      >
                        {domains.map((domain) => (
                          <option key={domain.id} value={domain.id}>
                            {domain.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                    Summary
                    <textarea
                      required
                      maxLength={2000}
                      rows={4}
                      value={summary}
                      onChange={(event) => setSummary(event.target.value)}
                      className="min-w-0 resize-y rounded-[10px] border border-border bg-background px-3 py-2 text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                    />
                    <span className="text-xs font-normal text-muted-foreground">
                      Up to 2,000 characters.
                    </span>
                  </label>

                  <label className="grid min-w-0 gap-1.5 text-sm font-medium sm:max-w-sm">
                    Difficulty
                    <select
                      value={difficulty}
                      onChange={(event) => setDifficulty(event.target.value as Track["difficulty"])}
                      className="h-10 min-w-0 rounded-[10px] border border-border bg-background px-3 text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </label>

                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  )}

                  <div>
                    <Button type="submit" disabled={saving || !domainId}>
                      {saving ? "Creating…" : "Create draft"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <section aria-labelledby="my-tracks-heading" className="space-y-3">
              <h2 id="my-tracks-heading" className="font-heading text-lg font-semibold">
                Your tracks
              </h2>
              {tracksLoading ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Loading tracks…
                </p>
              ) : tracks.length === 0 ? (
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-muted-foreground">
                      You have not created any tracks yet.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid min-w-0 gap-3">
                  {tracks.map((track) => (
                    <Card key={track.id}>
                      <CardContent className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <h3 className="break-words font-semibold">{track.title}</h3>
                          {track.summary && (
                            <p className="mt-1 break-words text-sm text-muted-foreground">
                              {track.summary}
                            </p>
                          )}
                          <p className="mt-2 text-xs capitalize text-muted-foreground">
                            {track.difficulty}
                          </p>
                          <div className="mt-4 space-y-2">
                            <h4 className="text-sm font-semibold">Milestones</h4>

                            {milestones.filter((milestone) => milestone.track_id === track.id)
                              .length === 0 ? (
                              <p className="text-sm text-muted-foreground">
                                No milestones available yet.
                              </p>
                            ) : (
                              milestones
                                .filter((milestone) => milestone.track_id === track.id)
                                .map((milestone) => (
                                  <div
                                    key={milestone.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                                  >
                                    <div>
                                      <p className="text-sm font-medium">{milestone.title}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {milestone.estimated_hours ?? "Not set"} estimated hours
                                      </p>
                                    </div>

                                    <Link
                                      href={`/mentor/milestones/${milestone.id}/project`}
                                      className="text-sm font-medium text-primary underline"
                                    >
                                      Manage project brief
                                    </Link>
                                  </div>
                                ))
                            )}
                          </div>
                        </div>
                        <Badge
                          variant={
                            track.status === "published"
                              ? "ok"
                              : track.status === "draft"
                                ? "wait"
                                : "mut"
                          }
                        >
                          {track.status}
                        </Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
