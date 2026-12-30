"use client";

import { useEffect, useState } from "react";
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
import { useAuth } from "../lib/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { OnboardingModal } from "@/components/onboarding/onboarding-modal";

export default function HomePage() {
  const router = useRouter();
  const { name, role, domain, isAuthenticated, signOut } = useAuth();
  const firstName = name?.trim().split(/\s+/)[0] || "Student";
  const activeTrack = domain?.trim() || "Code Crafters";

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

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
          const onboardingResponse = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/onboarding`,
            { headers: { Authorization: `Bearer ${accessToken}` } },
          );
          if (onboardingResponse.ok) {
            const onboarding = (await onboardingResponse.json()) as { completed?: boolean };
            if (!cancelled) {
              setAuthorized(true);
              setNeedsOnboarding(!onboarding.completed);
            }
          } else if (!cancelled) {
            setAuthorized(true);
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
  }, [router]);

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
                <Meta className="mt-0.5 block">{activeTrack} milestones</Meta>
              </div>
              <Badge variant="wait">In progress</Badge>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto pt-1 pb-4">
            <div className="mx-auto max-w-3xl">
              <TrailChart
                milestones={["Research", "Design", "Build", "Launch"]}
                completedCount={1}
                doneInCurrent={2}
                totalInCurrent={4}
                showStart={false}
              />
            </div>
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
              View all badges â†’
            </a>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <BadgeItem title="Joined a learning track" earned />
            <BadgeItem title="First task started" earned />
            <BadgeItem title="First submission" />
          </CardContent>
        </Card>
      </div>
      {needsOnboarding && <OnboardingModal onComplete={() => setNeedsOnboarding(false)} />}
    </AppShell>
  );
}
