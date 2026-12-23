"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell, Badge, Button, Card, CardContent, PageHeader, Progress } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

type TaskStatus = "Pending" | "Submitted" | "Approved";

interface StoredTask {
  id: number;
  title: string;
  domain: string;
  status: TaskStatus;
  deadline?: string;
}

interface Tier {
  name: string;
  minXp: number;
  maxXp: number | null;
  summary: string;
}

interface MemberStanding {
  id: string;
  name: string;
  track: string;
  xp: number;
  approvedTasks: number;
  streakDays: number;
  isCurrentUser?: boolean;
}

const DOMAIN_KEY = "pcic-selected-domain";
const TASKS_KEY = "pcic-demo-tasks-v2";
const STEPS_KEY = "pcic-task-steps-done";

const TIERS: Tier[] = [
  {
    name: "Explorer",
    minXp: 0,
    maxXp: 199,
    summary: "Onboarding & first track tasks",
  },
  {
    name: "Builder",
    minXp: 200,
    maxXp: 499,
    summary: "Consistent submissions & core skills",
  },
  {
    name: "Crafter",
    minXp: 500,
    maxXp: 999,
    summary: "End-to-end projects & peer reviews",
  },
  {
    name: "Architect",
    minXp: 1000,
    maxXp: null,
    summary: "Capstone delivery & club mentorship",
  },
];

const PEER_STANDINGS: MemberStanding[] = [
  {
    id: "m1",
    name: "Hanna Bekele",
    track: "Code Crafters",
    xp: 680,
    approvedTasks: 6,
    streakDays: 14,
  },
  {
    id: "m2",
    name: "Dawit Tadesse",
    track: "Data Science",
    xp: 590,
    approvedTasks: 5,
    streakDays: 11,
  },
  {
    id: "m3",
    name: "Selamawit Girma",
    track: "Cyber Security",
    xp: 520,
    approvedTasks: 5,
    streakDays: 9,
  },
  {
    id: "m4",
    name: "Bereket Alemu",
    track: "Code Crafters",
    xp: 410,
    approvedTasks: 4,
    streakDays: 7,
  },
  {
    id: "m5",
    name: "Meron Haile",
    track: "Data Science",
    xp: 340,
    approvedTasks: 3,
    streakDays: 6,
  },
  {
    id: "m6",
    name: "Yonas Kebede",
    track: "Code Crafters",
    xp: 290,
    approvedTasks: 3,
    streakDays: 5,
  },
  {
    id: "m7",
    name: "Lidya Tesfaye",
    track: "Cyber Security",
    xp: 215,
    approvedTasks: 2,
    streakDays: 4,
  },
  {
    id: "m8",
    name: "Nahom Desta",
    track: "Data Science",
    xp: 160,
    approvedTasks: 1,
    streakDays: 3,
  },
];

function getTier(xp: number): {
  current: Tier;
  next: Tier | null;
  progressPct: number;
} {
  let index = 0;

  for (let i = 0; i < TIERS.length; i++) {
    const tier = TIERS[i];

    if (tier && xp >= tier.minXp) {
      index = i;
    }
  }

  const current = TIERS[index] ?? TIERS[0];

  if (!current) {
    throw new Error("No rank tiers are configured.");
  }

  const next = TIERS[index + 1] ?? null;

  if (!next) {
    return {
      current,
      next: null,
      progressPct: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const earnedInTier = Math.max(0, xp - current.minXp);

  return {
    current,
    next,
    progressPct: Math.min(100, Math.round((earnedInTier / span) * 100)),
  };
}

export default function RanksPage() {
  const { name, role, isAuthenticated, signOut } = useAuth();

  const [domain, setDomain] = useState("Code Crafters");
  const [tasks, setTasks] = useState<StoredTask[]>([]);
  const [completedStepCount, setCompletedStepCount] = useState(0);
  const [scope, setScope] = useState<"track" | "all">("track");
  const [loaded, setLoaded] = useState(false);

  const displayName = name?.trim() || "Student";

  useEffect(() => {
    try {
      const savedDomain = window.localStorage.getItem(DOMAIN_KEY);

      if (
        savedDomain &&
        ["Code Crafters", "Data Science", "Cyber Security"].includes(savedDomain)
      ) {
        setDomain(savedDomain);
      }
    } catch {
      // Storage unavailable.
    }

    try {
      const savedTasks = window.localStorage.getItem(TASKS_KEY);
      if (savedTasks) {
        const parsed: unknown = JSON.parse(savedTasks);

        if (Array.isArray(parsed)) {
          setTasks(parsed as StoredTask[]);
        }
      }
    } catch {
      // Storage unavailable.
    }

    try {
      const savedSteps = window.localStorage.getItem(STEPS_KEY);

      if (savedSteps) {
        const parsed: unknown = JSON.parse(savedSteps);

        if (parsed && typeof parsed === "object") {
          setCompletedStepCount(Object.values(parsed).filter(Boolean).length);
        }
      }
    } catch {
      // Storage unavailable.
    }

    setLoaded(true);
  }, []);

  const domainTasks = useMemo(
    () => tasks.filter((task) => task.domain === domain),
    [tasks, domain],
  );

  const approved = domainTasks.filter((task) => task.status === "Approved").length;

  const submitted = domainTasks.filter((task) => task.status === "Submitted").length;

  const pending = domainTasks.filter((task) => task.status === "Pending").length;

  const total = domainTasks.length;

  const completion = total > 0 ? Math.round((approved / total) * 100) : 0;

  const submittedAchievements = approved + submitted;

  const userStats = useMemo(
    () => ({
      xp: approved * 100 + submitted * 35 + completedStepCount * 10,
      approvedTasks: approved,
      streakDays: 0,
    }),
    [approved, submitted, completedStepCount],
  );

  const tierInfo = getTier(userStats.xp);

  const leaderboard = useMemo(() => {
    const members =
      scope === "track"
        ? PEER_STANDINGS.filter((member) => member.track === domain)
        : PEER_STANDINGS;

    const userStanding: MemberStanding = {
      id: "current-user",
      name: displayName,
      track: domain,
      xp: userStats.xp,
      approvedTasks: userStats.approvedTasks,
      streakDays: userStats.streakDays,
      isCurrentUser: true,
    };

    return [...members, userStanding]
      .sort((a, b) => b.xp - a.xp)
      .map((member, index) => ({
        ...member,
        rank: index + 1,
      }));
  }, [scope, domain, displayName, userStats]);

  if (!loaded) {
    return (
      <AppShell role="member">
        <div className="p-8 text-sm text-muted-foreground">Loading your progress...</div>
      </AppShell>
    );
  }

  return (
    <AppShell
      name={name}
      role={role}
      domain={domain}
      pathname="/ranks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          title="Your Progress"
          description="Monitor your achievements and growth in your selected learning domain."
        />

        {/* Personal Progress */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">Active learning domain</p>
                  <h2 className="mt-1 text-xl font-semibold">{domain}</h2>
                </div>

                <Button
                  variant="outline"
                  onClick={() => {
                    window.location.href = "/tracks";
                  }}
                >
                  Change domain
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-secondary/50 p-3">
                  <p className="text-xs text-muted-foreground">Total XP</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{userStats.xp}</p>
                </div>

                <div className="rounded-lg bg-secondary/50 p-3">
                  <p className="text-xs text-muted-foreground">Rank</p>
                  <p className="mt-1 text-lg font-semibold">{tierInfo.current.name}</p>
                </div>

                <div className="rounded-lg bg-secondary/50 p-3">
                  <p className="text-xs text-muted-foreground">Approved</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{approved}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">
                    {tierInfo.next
                      ? `${tierInfo.next.minXp - userStats.xp} XP to ${tierInfo.next.name}`
                      : "Top tier reached"}
                  </span>

                  <span className="font-semibold tabular-nums">{tierInfo.progressPct}%</span>
                </div>

                <Progress value={tierInfo.progressPct} />
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-border/70 pt-3.5 text-xs text-muted-foreground">
                <span>
                  <strong className="font-semibold text-foreground">
                    {userStats.approvedTasks}
                  </strong>{" "}
                  approved tasks
                </span>

                <span>·</span>

                <span>
                  <strong className="font-semibold text-foreground">{userStats.streakDays}d</strong>{" "}
                  active streak
                </span>

                <span>·</span>

                <span>
                  Track: <strong className="font-semibold text-foreground">{domain}</strong>
                </span>
              </div>
            </CardContent>
          </Card>

          {/* XP Rules */}
          <Card>
            <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  How XP Is Earned
                </p>

                <h2 className="mt-1 font-heading text-lg font-semibold">Progression rules</h2>
              </div>

              <dl className="grid gap-2.5 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                  <dt className="text-muted-foreground">Approved assignment</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">+100 XP</dd>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                  <dt className="text-muted-foreground">Submitted for review</dt>
                  <dd className="font-mono text-xs font-semibold text-foreground">+35 XP</dd>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
                  <dt className="text-muted-foreground">Checklist step completed</dt>
                  <dd className="font-mono text-xs font-semibold text-foreground">+10 XP</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        {/* Task Summary */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Total tasks</p>
              <p className="mt-1 text-2xl font-semibold">{total}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Approved</p>
              <p className="mt-1 text-2xl font-semibold">{approved}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Submitted</p>
              <p className="mt-1 text-2xl font-semibold">{submitted}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Pending</p>
              <p className="mt-1 text-2xl font-semibold">{pending}</p>
            </CardContent>
          </Card>
        </section>

        {/* Task Completion */}
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Task completion</h2>
                <p className="text-sm text-muted-foreground">
                  Approved tasks compared with all your tasks.
                </p>
              </div>

              <span className="font-semibold tabular-nums">{completion}%</span>
            </div>

            <Progress value={completion} />

            <p className="text-xs text-muted-foreground">
              {submittedAchievements} tasks submitted or approved out of {total}.
            </p>
          </CardContent>
        </Card>

        {/* Rank Tiers */}
        <section className="space-y-3">
          <h2 className="font-heading text-base font-semibold">Club rank tiers</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TIERS.map((tier, index) => {
              const isCurrent = tier.name === tierInfo.current.name;

              return (
                <Card
                  key={tier.name}
                  className={isCurrent ? "border-primary bg-card" : "bg-card/70"}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        TIER 0{index + 1}
                      </span>

                      {isCurrent && <Badge variant="attn">Current</Badge>}
                    </div>

                    <h3 className="mt-2 font-heading text-base font-semibold">{tier.name}</h3>

                    <p className="mt-0.5 font-mono text-xs text-primary">
                      {tier.maxXp !== null ? `${tier.minXp}–${tier.maxXp} XP` : `${tier.minXp}+ XP`}
                    </p>

                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {tier.summary}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Leaderboard */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold">Leaderboard</h2>

              <p className="text-sm text-muted-foreground">
                Standings ranked by total XP and approved tasks.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScope("track")}
                className={`inline-flex h-8 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition ${
                  scope === "track"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {domain}
              </button>

              <button
                type="button"
                onClick={() => setScope("all")}
                className={`inline-flex h-8 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition ${
                  scope === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                All tracks
              </button>
            </div>
          </div>

          <Card>
            <CardContent className="divide-y divide-border p-0">
              {leaderboard.map((member) => {
                const memberTier = getTier(member.xp).current.name;

                return (
                  <div
                    key={member.id}
                    className={`flex items-center justify-between gap-4 px-5 py-3.5 ${
                      member.isCurrentUser ? "bg-primary/8" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`grid size-7 flex-none place-items-center rounded-full font-mono text-xs font-semibold ${
                          member.rank === 1
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {member.rank}
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {member.name}

                          {member.isCurrentUser && (
                            <span className="ml-1.5 text-xs font-normal text-primary">(You)</span>
                          )}
                        </p>

                        <p className="truncate text-xs text-muted-foreground">
                          {member.track} · {member.approvedTasks} approved
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <Badge variant={member.isCurrentUser ? "attn" : "wait"}>{memberTier}</Badge>

                      <span className="w-16 text-right font-mono text-sm font-semibold tabular-nums">
                        {member.xp} XP
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </section>

        {/* Individual Task Progress */}
        <Card>
          <CardContent className="space-y-4 p-6">
            <div>
              <h2 className="text-lg font-semibold">Task progress</h2>

              <p className="text-sm text-muted-foreground">Your learning activity in {domain}.</p>
            </div>

            {domainTasks.length === 0 ? (
              <p className="rounded-lg border p-5 text-sm text-muted-foreground">
                No tasks are available yet. Check your Work page for updates.
              </p>
            ) : (
              <div className="space-y-3">
                {domainTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                  >
                    <div>
                      <h3 className="font-medium">{task.title}</h3>

                      {task.deadline && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Deadline: {task.deadline}
                        </p>
                      )}
                    </div>

                    <Badge
                      variant={
                        task.status === "Approved"
                          ? "ok"
                          : task.status === "Submitted"
                            ? "wait"
                            : "attn"
                      }
                    >
                      {task.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <Button
              variant="outline"
              onClick={() => {
                window.location.href = "/work";
              }}
            >
              Go to Work
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
