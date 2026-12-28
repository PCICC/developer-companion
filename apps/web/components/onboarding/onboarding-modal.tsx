"use client";

import { useEffect, useMemo, useState } from "react";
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
    accent: "from-[#22d3ee]/20 to-[#081f4b]/10",
  },
  {
    id: "cyber_security",
    title: "Cyber Security",
    subtitle: "Security fundamentals, defensive tooling, and safe systems.",
    accent: "from-[#38bdf8]/20 to-[#081f4b]/10",
  },
  {
    id: "data_science",
    title: "Data Science",
    subtitle: "Data analysis, machine learning, and insight visualization.",
    accent: "from-[#facc15]/20 to-[#081f4b]/10",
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

function normalizeHandle(handle: string | null): string | null {
  const normalized = handle?.trim().replace(/^@+/, "") ?? "";
  return normalized || null;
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
  const progressPct = useMemo(
    () => Math.round(((stepIndex + 1) / ONBOARDING_STEPS.length) * 100),
    [stepIndex],
  );

  const frameClimber = useMemo(() => {
    const ratio = progressPct / 100;
    return {
      x: 28 + ratio * 184,
      y: 44 - ratio * 28,
    };
  }, [progressPct]);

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
      const fullNameCheck = ProfileUpdateSchema.shape.fullName.safeParse(data.fullName);
      if (!fullNameCheck.success) {
        setFieldError(fullNameCheck.error.issues[0]?.message ?? "Please enter your full name.");
        return false;
      }

      const displayNameCheck = ProfileUpdateSchema.shape.displayName.safeParse(data.displayName);
      if (!displayNameCheck.success) {
        setFieldError(displayNameCheck.error.issues[0]?.message ?? "Invalid display name.");
        return false;
      }

      const handleCheck = ProfileUpdateSchema.shape.handle.safeParse(data.handle);
      if (!handleCheck.success) {
        setFieldError(handleCheck.error.issues[0]?.message ?? "Invalid handle.");
        return false;
      }

      const githubCheck = SaveProfileSchema.shape.githubUrl.safeParse(data.githubUrl ?? "");
      if (!githubCheck.success) {
        setFieldError(
          githubCheck.error.issues[0]?.message ??
            "Must be a valid GitHub URL (e.g., https://github.com/username).",
        );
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

    const parsedProfile = ProfileUpdateSchema.safeParse({
      fullName: data.fullName,
      displayName: data.displayName,
      handle: normalizeHandle(data.handle),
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

    const githubCheck = SaveProfileSchema.shape.githubUrl.safeParse(data.githubUrl ?? "");
    if (!githubCheck.success) {
      setSubmitError(
        githubCheck.error.issues[0]?.message ??
          "Must be a valid GitHub URL (e.g., https://github.com/username).",
      );
      return;
    }

    const parsedOnboardingProfile = SaveProfileSchema.safeParse({
      displayName: data.displayName?.trim() || data.fullName.trim(),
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
      <div className="fixed inset-0 z-50 flex min-h-0 items-stretch justify-center bg-[#081f4b]/60 backdrop-blur-md text-foreground sm:items-center sm:p-6">
        <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-background shadow-2xl sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl sm:border sm:border-white/30">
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
      className="fixed inset-0 z-50 flex min-h-0 items-stretch justify-center bg-[#081f4b]/60 text-foreground backdrop-blur-md sm:items-center sm:p-6"
    >
      <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-background shadow-2xl sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl sm:border sm:border-white/30">
        <header className="shrink-0 border-b border-border bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 sm:px-6">
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-[#081f4b] font-heading text-sm font-bold text-[#facc15]">
                P
              </span>
              <span className="hidden text-xs font-semibold tracking-tight text-foreground sm:inline">
                Peak Craft
              </span>
            </div>

            {!showWelcome && (
              <div className="flex flex-1 items-center gap-3">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#081f4b]/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#22d3ee] to-[#facc15] transition-all duration-500 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                  {progressPct}%
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto w-full max-w-xl">
            {showWelcome ? (
              <PeakCraftWelcome onStart={() => setShowWelcome(false)} />
            ) : (
              <Card className="overflow-hidden border border-[#081f4b]/15 bg-card shadow-lg">
                <div className="relative bg-[#081f4b] px-6 pb-3 pt-4 text-white">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#67e8f9]">
                      Step {stepIndex + 1} of {ONBOARDING_STEPS.length}
                    </span>
                    <span className="font-medium text-[#fde047]">{currentStep.title}</span>
                  </div>
                  <svg
                    viewBox="0 0 240 52"
                    className="mt-2 h-12 w-full"
                    role="img"
                    aria-label={`Ascent progress: ${progressPct}%`}
                  >
                    <polygon points="0,52 60,22 120,52" fill="#0d2b63" />
                    <polygon points="90,52 162,12 240,52" fill="#0b2555" />
                    <polygon points="162,12 150,24 162,21 174,24" fill="#facc15" />
                    <polyline
                      fill="none"
                      points="28,44 92,32 148,26 212,16"
                      stroke="#22d3ee"
                      strokeOpacity="0.6"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                    <g
                      className="transition-all duration-500 ease-out"
                      transform={`translate(${frameClimber.x}, ${frameClimber.y})`}
                    >
                      <circle r="7" fill="#22d3ee" opacity="0.25" />
                      <circle r="3.5" fill="#fde047" />
                    </g>
                  </svg>
                </div>

                <div className="space-y-6 p-6 sm:p-8">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    {currentStep.title}
                  </h1>

                  {currentStep.id === "intro" && (
                    <div className="space-y-4">
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        We&apos;ll pick your learning domain, calibrate your skill level, and set up
                        your developer identityâ€”so every project and teammate recommendation fits
                        you.
                      </p>
                      <div className="grid gap-3 rounded-xl border border-[#22d3ee]/25 bg-[#081f4b]/5 p-4 text-xs text-foreground sm:grid-cols-3">
                        <div>
                          <span className="font-semibold text-[#081f4b] dark:text-[#67e8f9]">
                            1. Domain
                          </span>
                          <p className="mt-0.5 text-muted-foreground">Pick your main track</p>
                        </div>
                        <div>
                          <span className="font-semibold text-[#081f4b] dark:text-[#67e8f9]">
                            2. Level
                          </span>
                          <p className="mt-0.5 text-muted-foreground">Set your starting point</p>
                        </div>
                        <div>
                          <span className="font-semibold text-[#081f4b] dark:text-[#67e8f9]">
                            3. Identity
                          </span>
                          <p className="mt-0.5 text-muted-foreground">Add handle &amp; GitHub</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep.id === "domain" && (
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Choose the primary track you want to grow in first. You can always explore
                        others later.
                      </p>
                      <div className="grid gap-3">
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
                              className={`rounded-2xl border p-4 text-left transition ${
                                selected
                                  ? `border-[#22d3ee] bg-gradient-to-r ${option.accent} ring-2 ring-[#22d3ee]/40`
                                  : "border-border bg-background hover:border-[#081f4b]/40 hover:bg-secondary/50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {option.title}
                                </span>
                                {selected && (
                                  <span className="rounded-full bg-[#081f4b] px-2 py-0.5 text-[11px] font-semibold text-[#facc15]">
                                    Selected
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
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
                      <p className="text-sm text-muted-foreground">
                        Be honestâ€”there&apos;s no wrong answer. This helps us match you with the
                        right starter tasks.
                      </p>
                      <div className="grid gap-3">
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
                              className={`rounded-2xl border p-4 text-left transition ${
                                selected
                                  ? "border-[#facc15] bg-[#facc15]/10 ring-2 ring-[#facc15]/40"
                                  : "border-border bg-background hover:border-[#081f4b]/40 hover:bg-secondary/50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {level.title}
                                </span>
                                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  {level.altitude}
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
                    <div className="space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Tell teammates what to call you and optionally link your GitHub profile.
                      </p>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="fullName"
                          className="block text-sm font-medium text-foreground"
                        >
                          Full name *
                        </label>
                        <input
                          id="fullName"
                          type="text"
                          value={data.fullName}
                          onChange={(e) => updateField("fullName", e.target.value)}
                          placeholder="e.g., Abebe Bikila"
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#22d3ee] focus:outline-none focus:ring-2 focus:ring-[#22d3ee]/25"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="displayName"
                          className="block text-sm font-medium text-foreground"
                        >
                          Display name (optional)
                        </label>
                        <input
                          id="displayName"
                          type="text"
                          value={data.displayName ?? ""}
                          onChange={(e) =>
                            updateField(
                              "displayName",
                              e.target.value.trim() === "" ? null : e.target.value,
                            )
                          }
                          placeholder="e.g., Abe"
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#22d3ee] focus:outline-none focus:ring-2 focus:ring-[#22d3ee]/25"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="handle"
                          className="block text-sm font-medium text-foreground"
                        >
                          Handle
                        </label>
                        <input
                          id="handle"
                          type="text"
                          value={data.handle ?? ""}
                          onChange={(e) => updateField("handle", normalizeHandle(e.target.value))}
                          placeholder="e.g., abebe_dev"
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#22d3ee] focus:outline-none focus:ring-2 focus:ring-[#22d3ee]/25"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="githubUrl"
                          className="block text-sm font-medium text-foreground"
                        >
                          GitHub profile URL (optional)
                        </label>
                        <input
                          id="githubUrl"
                          type="url"
                          value={data.githubUrl ?? ""}
                          onChange={(e) =>
                            updateField(
                              "githubUrl",
                              e.target.value.trim() === "" ? null : e.target.value,
                            )
                          }
                          placeholder="https://github.com/username"
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#22d3ee] focus:outline-none focus:ring-2 focus:ring-[#22d3ee]/25"
                        />
                      </div>
                    </div>
                  )}

                  {currentStep.id === "review" && (
                    <div className="space-y-4">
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
                          <dt className="text-muted-foreground">Full name</dt>
                          <dd className="font-medium text-foreground">{data.fullName || "â€”"}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">Display name</dt>
                          <dd className="font-medium text-foreground">
                            {data.displayName || "â€”"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-muted-foreground">Handle</dt>
                          <dd className="font-medium text-foreground">
                            {data.handle ? `@${data.handle}` : "â€”"}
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
          <footer className="shrink-0 border-t border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
            <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBack}
                disabled={submitting}
                className="rounded-xl border border-border bg-secondary px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/80 disabled:opacity-40"
              >
                Back
              </button>

              {stepIndex < ONBOARDING_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-xl bg-[#081f4b] px-6 py-2.5 text-sm font-bold text-[#facc15] shadow-sm transition hover:bg-[#0d2b63]"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={submitting}
                  className="rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#facc15] px-6 py-2.5 text-sm font-bold text-[#081f4b] shadow-sm transition hover:opacity-95 disabled:opacity-50"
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
