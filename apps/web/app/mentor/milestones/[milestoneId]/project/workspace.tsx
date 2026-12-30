"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../../../../lib/auth/auth-context";
import { createClient } from "../../../../../lib/supabase/client";

interface ProjectBrief {
  id?: string;
  title: string;
  problem_statement: string;
  deliverables: string[];
  estimated_hours: number | null;
}

const emptyBrief: ProjectBrief = {
  title: "",
  problem_statement: "",
  deliverables: [],
  estimated_hours: null,
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function ProjectBriefEditorPage() {
  const { milestoneId } = useParams<{ milestoneId: string }>();
  const router = useRouter();
  const { user, name, loading: authLoading, isAuthenticated, signOut } = useAuth();

  const [brief, setBrief] = useState<ProjectBrief>(emptyBrief);
  const [deliverablesText, setDeliverablesText] = useState("");
  const [hoursText, setHoursText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Loading project brief...");
  const [error, setError] = useState("");

  const revision = useRef(0);

  const getToken = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token;
  }, []);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated || !user) {
      router.replace("/login");
      return;
    }

    let cancelled = false;

    async function loadBrief() {
      try {
        const token = await getToken();

        if (!token) {
          router.replace("/login");
          return;
        }

        const response = await fetch(
          `${apiUrl}/api/v1/projects/milestones/${milestoneId}/project`,
          { headers: { Authorization: `Bearer ${token}` } },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message ?? "Could not load the project brief.");
        }

        if (cancelled) return;

        const project = result.project as ProjectBrief | null;
        const loadedBrief = project ?? emptyBrief;

        setBrief(loadedBrief);
        setDeliverablesText((loadedBrief.deliverables ?? []).join("\n"));
        setHoursText(
          loadedBrief.estimated_hours == null ? "" : String(loadedBrief.estimated_hours),
        );
        setLoaded(true);
        setStatus(project ? "Brief loaded" : "New draft");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the brief.");
          setStatus("Load failed");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadBrief();

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, user, milestoneId, getToken, router]);

  useEffect(() => {
    if (!dirty && status !== "Saving...") return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, status]);

  useEffect(() => {
    if (!loaded || !dirty) return;

    const currentRevision = revision.current;

    const timeout = setTimeout(async () => {
      setStatus("Saving...");

      try {
        const token = await getToken();

        if (!token) throw new Error("Your session expired. Please sign in again.");

        const normalizedHours =
          brief.estimated_hours !== null &&
          Number.isFinite(brief.estimated_hours) &&
          brief.estimated_hours >= 1
            ? Math.trunc(brief.estimated_hours)
            : null;

        const response = await fetch(
          `${apiUrl}/api/v1/projects/milestones/${milestoneId}/project`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              title: brief.title,
              problemStatement: brief.problem_statement,
              deliverables: brief.deliverables,
              estimatedHours: normalizedHours,
            }),
          },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message ?? "Could not save the project brief.");
        }

        if (revision.current === currentRevision) {
          const saved = result.project as Partial<ProjectBrief> | undefined;
          setBrief((current) => ({
            ...current,
            ...(saved ?? {}),
            id: saved?.id ?? current.id,
          }));
          setDirty(false);
          setStatus("All changes saved");
          setError("");
        }
      } catch (err) {
        setStatus("Save failed");
        setError(err instanceof Error ? err.message : "Could not save changes.");
      }
    }, 800);

    return () => clearTimeout(timeout);
  }, [brief, dirty, loaded, milestoneId, getToken]);

  function updateBrief(field: keyof ProjectBrief, value: string | number | null | string[]) {
    revision.current += 1;
    setBrief((current) => ({ ...current, [field]: value }));
    setDirty(true);
    setStatus("Unsaved changes");
  }

  function updateDeliverables(value: string) {
    setDeliverablesText(value);
    updateBrief(
      "deliverables",
      value
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
    );
  }

  function updateHours(value: string) {
    setHoursText(value);
    const trimmed = value.trim();
    if (trimmed === "") {
      updateBrief("estimated_hours", null);
      return;
    }
    const parsed = Number(trimmed);
    updateBrief("estimated_hours", Number.isFinite(parsed) ? parsed : null);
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
          title="Project brief editor"
          description="Define the project members will complete for this milestone."
        />

        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading...
          </p>
        ) : error && !loaded ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : (
          <Card>
            <CardContent className="space-y-5 p-4 sm:p-6">
              <label className="grid gap-1.5 text-sm font-medium">
                Project title
                <input
                  maxLength={120}
                  value={brief.title}
                  onChange={(e) => updateBrief("title", e.target.value)}
                  placeholder="e.g. Student Management System"
                  className="h-10 rounded-[10px] border border-border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                />
              </label>

              <label className="grid gap-1.5 text-sm font-medium">
                Problem statement
                <textarea
                  maxLength={5000}
                  rows={6}
                  value={brief.problem_statement}
                  onChange={(e) => updateBrief("problem_statement", e.target.value)}
                  placeholder="Describe the problem this project should solve..."
                  className="resize-y rounded-[10px] border border-border bg-background px-3 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                />
                <span className="text-xs font-normal text-muted-foreground">
                  Up to 5,000 characters.
                </span>
              </label>

              <label className="grid gap-1.5 text-sm font-medium">
                Required deliverables
                <textarea
                  rows={5}
                  value={deliverablesText}
                  onChange={(e) => updateDeliverables(e.target.value)}
                  placeholder={"Working application\nProject documentation\nPresentation"}
                  className="resize-y rounded-[10px] border border-border bg-background px-3 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                />
                <span className="text-xs font-normal text-muted-foreground">
                  Enter one deliverable per line.
                </span>
              </label>

              <label className="grid gap-1.5 text-sm font-medium sm:max-w-xs">
                Estimated hours
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={hoursText}
                  onChange={(e) => updateHours(e.target.value)}
                  placeholder="e.g. 20"
                  className="h-10 rounded-[10px] border border-border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p role="status" className="text-sm text-muted-foreground">
                  {status}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  {brief.id ? (
                    <Link
                      href={`/mentor/projects/${brief.id}/rubric`}
                      className="text-sm font-medium text-primary underline underline-offset-4"
                    >
                      Edit rubric
                    </Link>
                  ) : (
                    <span className="text-xs text-muted-foreground">Save brief to edit rubric</span>
                  )}
                  <Link
                    href={`/projects/${milestoneId}`}
                    className="text-sm font-medium text-primary underline underline-offset-4"
                  >
                    Preview as member
                  </Link>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
