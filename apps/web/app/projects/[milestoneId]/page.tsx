"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../../lib/auth/auth-context";
import { createClient } from "../../../lib/supabase/client";

interface ProjectBrief {
  id: string;
  milestone_id: string;
  title: string;
  problem_statement: string;
  deliverables: string[];
  estimated_hours: number | null;
}

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function MemberProjectPage() {
  const { milestoneId } = useParams<{ milestoneId: string }>();
  const router = useRouter();
  const { user, name, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const [project, setProject] = useState<ProjectBrief | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated || !user) {
      router.replace("/login");
      return;
    }

    let cancelled = false;

    async function loadProject() {
      setLoading(true);
      setError("");

      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;

        if (!token) {
          router.replace("/login");
          return;
        }

        const response = await fetch(
          `${apiUrl}/api/v1/projects/milestones/${milestoneId}/project`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const result = (await response.json()) as {
          project?: ProjectBrief | null;
          message?: string;
        };

        if (!response.ok) {
          throw new Error(
            result.message ??
              (response.status === 403 || response.status === 404
                ? "This project is not available to your account."
                : "Could not load this project. Please try again."),
          );
        }

        if (!cancelled) setProject(result.project ?? null);
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load this project. Please try again.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProject();

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, milestoneId, router, user]);

  return (
    <AppShell
      name={name}
      role="member"
      pathname="/tracks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <PageHeader
          eyebrow="Milestone project"
          title="Project brief"
          description="Review the problem, expected deliverables, and estimated effort for this project."
        />

        {loading ? (
          <Card>
            <CardContent className="p-5">
              <p role="status" className="text-sm text-muted-foreground">
                Loading project brief…
              </p>
            </CardContent>
          </Card>
        ) : error ? (
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-semibold">Project unavailable</h2>
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <Link
                href="/tracks"
                className="inline-flex text-sm font-medium text-primary underline underline-offset-4"
              >
                Back to tracks
              </Link>
            </CardContent>
          </Card>
        ) : !project ? (
          <Card>
            <CardContent className="space-y-2 p-5">
              <h2 className="font-semibold">No project brief yet</h2>
              <p className="text-sm text-muted-foreground">
                Your mentor has not added a project brief for this milestone.
              </p>
              <Link
                href="/tracks"
                className="inline-flex text-sm font-medium text-primary underline underline-offset-4"
              >
                Back to tracks
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-6 p-5 sm:p-7">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Project
                </p>
                <h2 className="break-words text-2xl font-semibold tracking-tight">
                  {project.title || "Untitled project"}
                </h2>
              </div>

              <section aria-labelledby="problem-heading" className="space-y-2">
                <h3 id="problem-heading" className="font-semibold">
                  Problem statement
                </h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">
                  {project.problem_statement || "The problem statement has not been provided yet."}
                </p>
              </section>

              <section aria-labelledby="deliverables-heading" className="space-y-2">
                <h3 id="deliverables-heading" className="font-semibold">
                  Required deliverables
                </h3>
                {project.deliverables?.length ? (
                  <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                    {project.deliverables.map((deliverable, index) => (
                      <li key={`${index}-${deliverable}`} className="break-words">
                        {deliverable}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Deliverables have not been specified yet.
                  </p>
                )}
              </section>

              <section
                aria-labelledby="hours-heading"
                className="space-y-2 border-t border-border pt-5"
              >
                <h3 id="hours-heading" className="font-semibold">
                  Estimated effort
                </h3>
                <p className="text-sm text-muted-foreground">
                  {project.estimated_hours == null
                    ? "Not estimated"
                    : `${project.estimated_hours} ${project.estimated_hours === 1 ? "hour" : "hours"}`}
                </p>
              </section>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
