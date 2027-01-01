"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell, Badge, Card, CardContent, PageHeader, Progress } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

type TaskStatus = "Pending" | "Submitted" | "Approved";

interface StoredTask {
  id: number;
  title: string;
  domain: string;
  status: TaskStatus;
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

function getTier(xp: number): { current: Tier; next: Tier | null; progressPct: number } {
  let index = 0;
  for (let i = 0; i < TIERS.length; i++) {
    const tier = TIERS[i];
    if (tier && xp >= tier.minXp) {
      index = i;
    }
  }
  const current = TIERS[index] ?? TIERS[0];
  if (!current) {
    throw new Error("TIERS must not be empty");
  }
  const next = TIERS[index + 1] ?? null;
  if (!next) {
    return { current, next: null, progressPct: 100 };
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
      // Storage unavailable
    }

    try {
      const savedTasks = window.localStorage.getItem(TASKS_KEY);
      if (savedTasks) {
        const parsed = JSON.parse(savedTasks);
        if (Array.isArray(parsed)) {
          setTasks(parsed);
        }
      }
    } catch {
      // Storage unavailable
    }

    try {
      const savedSteps = window.localStorage.getItem(STEPS_KEY);
      if (savedSteps) {
        const parsed = JSON.parse(savedSteps);
        if (parsed && typeof parsed === "object") {
          setCompletedStepCount(Object.values(parsed).filter(Boolean).length);
        }
      }
    } catch {
      // Storage unavailable
    }

    setLoaded(true);
  }, []);

  const userStats = useMemo(() => {
    const approvedCount = tasks.filter((t) => t.status === "Approved").length;
    const submittedCount = tasks.filter((t) => t.status === "Submitted").length;
    // Baseline 240 XP matches Home progress summary + dynamic XP from activity
    const xp = 240 + approvedCount * 100 + submittedCount * 35 + completedStepCount * 10;
    return {
      xp,
      approvedTasks: 2 + approvedCount,
      streakDays: 4,
    };
  }, [tasks, completedStepCount]);

  const tierInfo = useMemo(() => getTier(userStats.xp), [userStats.xp]);

  const leaderboard = useMemo(() => {
    const allMembers: MemberStanding[] = [
      ...PEER_STANDINGS,
      {
        id: "current-user",
        name: displayName,
        track: domain,
        xp: userStats.xp,
        approvedTasks: userStats.approvedTasks,
        streakDays: userStats.streakDays,
        isCurrentUser: true,
      },
    ];

    const filtered =
      scope === "track" ? allMembers.filter((member) => member.track === domain) : allMembers;

    return filtered
      .sort((a, b) => b.xp - a.xp || b.approvedTasks - a.approvedTasks)
      .map((member, index) => ({
        ...member,
        rank: index + 1,
      }));
  }, [displayName, domain, scope, userStats]);

  const userRank = leaderboard.find((m) => m.isCurrentUser)?.rank ?? 1;

  if (!loaded) return null;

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
          eyebrow="Community Standings"
          title="Ranks & leaderboard"
          description="Earn XP by completing task steps, submitting work, and getting milestones approved."
        />

        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Card className="border-primary/40">
            <CardContent className="flex h-full flex-col justify-between gap-5 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Your Current Standing
                  </p>
                  <div className="mt-1.5 flex items-baseline gap-2.5">
                    <h2 className="font-heading text-2xl font-semibold">{tierInfo.current.name}</h2>
                    <span className="text-sm font-semibold text-primary">
                      #{userRank} in {scope === "track" ? domain : "Club"}
                    </span>
                  </div>
                </div>

                <Badge variant="attn">{userStats.xp} XP</Badge>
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

        <section className="space-y-3">
          <h2 className="font-heading text-base font-semibold">Club rank tiers</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TIERS.map((tier, idx) => {
              const isCurrent = tier.name === tierInfo.current.name;
              return (
                <Card
                  key={tier.name}
                  className={isCurrent ? "border-primary bg-card" : "bg-card/70"}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        TIER 0{idx + 1}
                      </span>
                      {isCurrent && <Badge variant="attn">Current</Badge>}
                    </div>
                    <h3 className="mt-2 font-heading text-base font-semibold">{tier.name}</h3>
                    <p className="mt-0.5 font-mono text-xs text-primary">
                      {tier.maxXp ? `${tier.minXp}–${tier.maxXp} XP` : `${tier.minXp}+ XP`}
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
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold">
                            {member.name}
                            {member.isCurrentUser && (
                              <span className="ml-1.5 text-xs font-normal text-primary">(You)</span>
                            )}
                          </p>
                        </div>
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
      </div>
    </AppShell>
  );
}
