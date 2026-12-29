"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileUpdateSchema, SaveProfileSchema } from "@pcic/shared";
import { Card } from "@pcic/ui";
import { createClient } from "@/lib/supabase/client";
import { PeakCraftWelcome } from "@/components/onboarding/peak-craft-welcome";
import {
  clearOnboardingDraft,
  EMPTY_PROFILE_DRAFT,
  loadOnboardingDraft,
  ONBOARDING_STEPS,
  saveOnboardingDraft,
  type OnboardingDraft,
} from "@/lib/onboarding/draft";

const DOMAIN_OPTIONS = [
  {
    id: "code_crafters",
    title: "Code Crafters",
    subtitle: "Web & mobile engineering, APIs, and full-stack product building.",
  },
  {
    id: "cyber_security",
    title: "Cyber Security",
    subtitle: "Security fundamentals, defensive tooling, and safe systems.",
  },
  {
    id: "data_science",
    title: "Data Science",
    subtitle: "Data analysis, machine learning, and insight visualization.",
  },
] as const;

const SKILL_LEVELS = [
  {
    id: "beginner",
    title: "Beginner",
    summary: "Just getting started and excited to learn the fundamentals with a team.",
    altitude: "Base Camp",
  },
  {
    id: "intermediate",
    title: "Intermediate",
    summary: "Comfortable building small projects and ready to ship collaborative features.",
    altitude: "High Ridge",
  },
  {
    id: "advanced",
    title: "Advanced",
    summary: "Experienced with real-world codebases and ready to architect or mentor.",
    altitude: "Summit Push",
  },
] as const;

function isGitHubProfileUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const username = url.pathname.replace(/^\/+|\/+$/g, "");
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "github.com" || url.hostname === "www.github.com") &&
      /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(username)
    );
  } catch {
    return false;
  }
}

export function OnboardingModal({ onComplete }: { onComplete: () => void }) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [data, setData] = useState<OnboardingDraft["data"]>(EMPTY_PROFILE_DRAFT);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function initSession() {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;

      if (!session) {
        router.replace("/login");
        return;
      }

      setUserId(session.user.id);
      setAccessToken(session.access_token);

      const saved = loadOnboardingDraft(session.user.id);
      const boundedIndex = Math.min(Math.max(saved.stepIndex, 0), ONBOARDING_STEPS.length - 1);
      setStepIndex(boundedIndex);
      setData(saved.data);
      setShowWelcome(boundedIndex === 0 && !saved.data.fullName.trim() && !saved.data.domainId);
      setLoading(false);
    }

    void initSession();
  }, [router]);

  useEffect(() => {
    if (!userId || loading) return;
    saveOnboardingDraft(userId, { stepIndex, data });
  }, [userId, loading, stepIndex, data]);

  const currentStep = ONBOARDING_STEPS[stepIndex];
  function updateField<K extends keyof OnboardingDraft["data"]>(
    key: K,
    value: OnboardingDraft["data"][K],
  ) {
    setFieldError(null);
    setSubmitError(null);
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function validateCurrentStep(): boolean {
    if (!currentStep) return false;
    setFieldError(null);

    if (currentStep.id === "domain" && !data.domainId) {
      setFieldError("Please pick a primary learning domain to continue.");
      return false;
    }

    if (currentStep.id === "level" && !data.skillLevel) {
      setFieldError("Please select your current experience level.");
      return false;
    }

    if (currentStep.id === "identity") {
      const displayName = data.displayName?.trim() ?? "";
      const displayNameCheck = SaveProfileSchema.shape.displayName.safeParse(displayName);
      if (!displayNameCheck.success) {
        setFieldError(
          displayName
            ? (displayNameCheck.error.issues[0]?.message ?? "Enter a valid display name.")
            : "Please enter your display name.",
        );
        return false;
      }

      const githubUrl = data.githubUrl?.trim() ?? "";
      if (!githubUrl) {
        setFieldError("Please enter your GitHub profile URL.");
        return false;
      }

      const githubCheck = SaveProfileSchema.shape.githubUrl.safeParse(githubUrl);
      if (!githubCheck.success || !isGitHubProfileUrl(githubUrl)) {
        setFieldError("Enter a valid GitHub profile URL, such as https://github.com/username.");
        return false;
      }
    }

    return true;
  }

  function handleNext() {
    if (!validateCurrentStep()) return;
    setStepIndex((prev) => Math.min(prev + 1, ONBOARDING_STEPS.length - 1));
  }

  function handleBack() {
    setFieldError(null);
    setSubmitError(null);
    if (stepIndex === 0) {
      setShowWelcome(true);
      return;
    }
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }

  async function handleSubmit() {
    setSubmitError(null);

    const displayName = data.displayName?.trim() ?? "";
    if (!displayName) {
      setSubmitError("Please enter your display name.");
      return;
    }

    const githubUrl = data.githubUrl?.trim() ?? "";
    if (!githubUrl) {
      setSubmitError("Please enter your GitHub profile URL.");
      return;
    }

    const githubCheck = SaveProfileSchema.shape.githubUrl.safeParse(githubUrl);
    if (!githubCheck.success || !isGitHubProfileUrl(githubUrl)) {
      setSubmitError("Enter a valid GitHub profile URL, such as https://github.com/username.");
      return;
    }

    const parsedProfile = ProfileUpdateSchema.safeParse({
      fullName: displayName,
      displayName,
      handle: null,
      yearOfStudy: data.yearOfStudy,
      bio: data.bio,
      avatarUrl: data.avatarUrl,
    });

    if (!parsedProfile.success) {
      setSubmitError(
        parsedProfile.error.issues[0]?.message ?? "Please review your profile details.",
      );
      return;
    }

    const parsedOnboardingProfile = SaveProfileSchema.safeParse({
      displayName,
      avatarId: "user",
      githubUrl: githubCheck.data,
    });

    if (!parsedOnboardingProfile.success || !data.domainId || !data.skillLevel) {
      setSubmitError(
        parsedOnboardingProfile.success
          ? "Please choose a learning domain and skill level before finishing."
          : (parsedOnboardingProfile.error.issues[0]?.message ??
              "Please review your profile details."),
      );
      return;
    }

    if (!accessToken || !userId) {
      setSubmitError("Your session expired. Please log in again.");
      return;
    }

    setSubmitting(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      };
      const response = await fetch(`${apiBase}/api/v1/profile/me`, {
        method: "PUT",
        headers,
        body: JSON.stringify(parsedProfile.data),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiError = result as {
          code?: string;
          message?: string;
          details?: string;
          requestId?: string;
        };
        setSubmitError(
          [
            "PUT /api/v1/profile/me",
            apiError.message ?? "Could not save your profile.",
            apiError.details,
            apiError.code,
            apiError.requestId && `Request ID: ${apiError.requestId}`,
          ]
            .filter(Boolean)
            .join(" — "),
        );
        return;
      }

      const completionRequests = [
        {
          path: "/api/v1/onboarding/domain",
          body: { domainId: data.domainId },
        },
        {
          path: "/api/v1/onboarding/skill-level",
          body: { skillLevel: data.skillLevel },
        },
        {
          path: "/api/v1/onboarding/profile",
          body: parsedOnboardingProfile.data,
        },
      ];

      for (const request of completionRequests) {
        const completionResponse = await fetch(`${apiBase}${request.path}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(request.body),
        });
        const completionResult = await completionResponse.json().catch(() => ({}));
        if (!completionResponse.ok) {
          const apiError = completionResult as {
            code?: string;
            message?: string;
            details?: string;
            requestId?: string;
          };
          setSubmitError(
            [
              `PATCH ${request.path}`,
              apiError.message ?? "Could not complete onboarding.",
              apiError.details,
              apiError.code,
              apiError.requestId && `Request ID: ${apiError.requestId}`,
            ]
              .filter(Boolean)
              .join(" — "),
          );
          return;
        }
      }

      clearOnboardingDraft(userId);
      onComplete();
    } catch {
      setSubmitError("Could not connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !currentStep) {
    return (
      <div className="fixed inset-0 z-50 flex min-h-0 items-stretch justify-center bg-foreground/35 sm:items-center sm:p-3">
        <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-background shadow-xl sm:h-auto sm:max-h-[calc(100dvh-1.5rem)] sm:rounded-3xl sm:border sm:border-border">
          <Card className="border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-md">
            Loading onboarding...
          </Card>
        </div>
      </div>
    );
  }

  const selectedDomain = DOMAIN_OPTIONS.find((d) => d.id === data.domainId);
  const selectedLevel = SKILL_LEVELS.find((l) => l.id === data.skillLevel);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Peak Craft onboarding"
      className="fixed inset-0 z-50 flex min-h-0 items-stretch justify-center overflow-y-auto bg-foreground/35 sm:items-center sm:p-6"
    >
      <div
        className={`flex h-full w-full flex-col overflow-hidden sm:h-auto sm:max-h-[calc(100dvh-3rem)] ${
          showWelcome
            ? "max-w-lg rounded-2xl bg-background p-0 text-foreground shadow-xl sm:border sm:border-border"
            : "max-w-lg bg-background shadow-xl sm:rounded-2xl sm:border sm:border-border"
        }`}
      >
        {!showWelcome && (
          <header className="shrink-0 border-b border-border bg-card">
            <div className="mx-auto flex w-full items-center gap-3 px-5 py-2.5">
              <div className="flex shrink-0 items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg bg-primary font-heading text-sm font-bold text-primary-foreground">
                  P
                </span>
                <span className="hidden text-xs font-semibold tracking-tight text-foreground sm:inline">
                  Peak Craft
                </span>
              </div>
            </div>
          </header>
        )}

        <main className={`min-h-0 flex-1 ${"overflow-hidden p-0"}`}>
          <div className={showWelcome ? "h-full w-full" : "w-full"}>
            {showWelcome ? (
              <PeakCraftWelcome onStart={() => setShowWelcome(false)} />
            ) : (
              <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none">
                <div className="border-b border-border bg-card px-5 py-3">
                  <div className="flex items-center text-xs text-muted-foreground">
                    <span className="font-medium text-muted-foreground">
                      Step {stepIndex + 1} of {ONBOARDING_STEPS.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 px-6 py-5">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    {currentStep.title}
                  </h1>

                  {currentStep.id === "intro" && (
                    <div className="space-y-3">
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Choose your track, set your level, and add your GitHub so we can match you
                        with projects and teammates.
                      </p>
                      <div className="grid grid-cols-1 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        {[
                          { num: "1", title: "Domain", desc: "Pick your track" },
                          { num: "2", title: "Level", desc: "Set your level" },
                          { num: "3", title: "Identity", desc: "Display name & GitHub" },
                        ].map((item) => (
                          <div key={item.num} className="flex flex-col gap-1.5 px-4 py-3 text-left">
                            <div className="flex items-center gap-2">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-muted-foreground">
                                {item.num}
                              </span>
                              <span className="text-sm font-semibold text-foreground">
                                {item.title}
                              </span>
                            </div>
                            <span className="text-xs leading-snug text-muted-foreground">
                              {item.desc}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentStep.id === "domain" && (
                    <div className="space-y-2.5">
                      <p className="max-w-md text-sm leading-snug text-muted-foreground">
                        Pick your primary track first. You can explore others later.
                      </p>
                      <div className="grid gap-2">
                        {DOMAIN_OPTIONS.map((option) => {
                          const selected = data.domainId === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() =>
                                updateField(
                                  "domainId",
                                  option.id as OnboardingDraft["data"]["domainId"],
                                )
                              }
                              className={`rounded-xl border px-4 py-2.5 text-left transition ${
                                selected
                                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                                  : "border-border bg-background hover:border-primary/60 hover:bg-secondary/50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {option.title}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                                {option.subtitle}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {currentStep.id === "level" && (
                    <div className="space-y-3">
                      <p className="text-sm leading-snug text-muted-foreground text-balance">
                        Pick your starting point so we match you with the right tasks.
                      </p>
                      <div className="grid gap-2">
                        {SKILL_LEVELS.map((level) => {
                          const selected = data.skillLevel === level.id;
                          return (
                            <button
                              key={level.id}
                              type="button"
                              onClick={() =>
                                updateField(
                                  "skillLevel",
                                  level.id as OnboardingDraft["data"]["skillLevel"],
                                )
                              }
                              className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                                selected
                                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                                  : "border-border bg-background hover:border-primary/60 hover:bg-secondary/50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {level.title}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                {level.summary}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {currentStep.id === "identity" && (
                    <div className="space-y-2.5">
                      <p className="text-sm leading-snug text-muted-foreground text-balance">
                        Set how teammates see you and link your GitHub.
                      </p>
                      <div className="space-y-1">
                        <label
                          htmlFor="displayName"
                          className="block text-sm font-medium text-foreground"
                        >
                          Display name
                        </label>
                        <input
                          id="displayName"
                          type="text"
                          required
                          value={data.displayName ?? ""}
                          onChange={(e) =>
                            updateField(
                              "displayName",
                              e.target.value.trim() === "" ? null : e.target.value,
                            )
                          }
                          placeholder="e.g., Abe"
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="githubUrl"
                          className="block text-sm font-medium text-foreground"
                        >
                          GitHub profile URL
                        </label>
                        <input
                          id="githubUrl"
                          type="url"
                          required
                          value={data.githubUrl ?? ""}
                          onChange={(e) =>
                            updateField(
                              "githubUrl",
                              e.target.value.trim() === "" ? null : e.target.value,
                            )
                          }
                          placeholder="https://github.com/username"
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
                        />
                      </div>
                    </div>
                  )}

                  {currentStep.id === "review" && (
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Double-check your Peak Craft profile before finishing your climb.
                      </p>
                      <dl className="space-y-3 rounded-xl border border-border bg-background p-4 text-sm">
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">Domain</dt>
                          <dd className="font-medium text-foreground">
                            {selectedDomain?.title ?? "â€”"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">Skill level</dt>
                          <dd className="font-medium text-foreground">
                            {selectedLevel?.title ?? "â€”"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">Display name</dt>
                          <dd className="font-medium text-foreground">
                            {data.displayName || "â€”"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">GitHub</dt>
                          <dd className="truncate font-medium text-foreground">
                            {data.githubUrl || "â€”"}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {fieldError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-400"
                    >
                      {fieldError}
                    </p>
                  )}

                  {submitError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-400"
                    >
                      {submitError}
                    </p>
                  )}
                </div>
              </Card>
            )}
          </div>
        </main>

        {!showWelcome && (
          <footer className="shrink-0 border-t border-border bg-card/95 px-5 py-2.5 sm:px-6">
            <div className="mx-auto flex w-full items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBack}
                disabled={submitting}
                className="rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Back
              </button>

              {stepIndex < ONBOARDING_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={submitting}
                  className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save & finish"}
                </button>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
