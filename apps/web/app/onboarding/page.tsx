"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileUpdateSchema, type ProfileUpdate } from "@pcic/shared";
import { Card } from "@pcic/ui";
import { createClient } from "@/lib/supabase/client";
import { PeakCraftWelcome } from "@/components/onboarding/peak-craft-welcome";
import {
  clearOnboardingDraft,
  EMPTY_PROFILE_DRAFT,
  loadOnboardingDraft,
  ONBOARDING_STEPS,
  saveOnboardingDraft,
} from "@/lib/onboarding/draft";

export default function OnboardingPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [data, setData] = useState<ProfileUpdate>(EMPTY_PROFILE_DRAFT);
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
      setShowWelcome(boundedIndex === 0 && !saved.data.fullName.trim());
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

  function updateField<K extends keyof ProfileUpdate>(key: K, value: ProfileUpdate[K]) {
    setFieldError(null);
    setSubmitError(null);
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function validateCurrentStep(): boolean {
    if (!currentStep) return false;
    setFieldError(null);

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
    }

    if (currentStep.id === "handle" && data.handle !== null) {
      const handleCheck = ProfileUpdateSchema.shape.handle.safeParse(data.handle);
      if (!handleCheck.success) {
        setFieldError(handleCheck.error.issues[0]?.message ?? "Invalid handle.");
        return false;
      }
    }

    if (currentStep.id === "academics" && data.yearOfStudy !== null) {
      const yearCheck = ProfileUpdateSchema.shape.yearOfStudy.safeParse(data.yearOfStudy);
      if (!yearCheck.success) {
        setFieldError(yearCheck.error.issues[0]?.message ?? "Year of study must be 1–10.");
        return false;
      }
    }

    if (currentStep.id === "bio" && data.bio !== null) {
      const bioCheck = ProfileUpdateSchema.shape.bio.safeParse(data.bio);
      if (!bioCheck.success) {
        setFieldError(bioCheck.error.issues[0]?.message ?? "Bio must be 300 characters or fewer.");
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

    const parsed = ProfileUpdateSchema.safeParse(data);
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Please review your profile details.");
      return;
    }

    if (!accessToken || !userId) {
      setSubmitError("Your session expired. Please log in again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/profile/me`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(parsed.data),
        },
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setSubmitError(
          (result as { message?: string }).message ??
            "Could not save your profile. Please try again.",
        );
        return;
      }

      clearOnboardingDraft(userId);
      router.replace("/application-status");
    } catch {
      setSubmitError("Could not connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !currentStep) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-foreground">
        <div className="w-full max-w-[480px]">
          <Card className="border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-md">
            Loading onboarding...
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-hero font-heading text-lg font-bold text-white">
            P
          </span>
          <span className="text-sm font-semibold tracking-tight">PCIC Developer Companion</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[520px]">
          {showWelcome ? (
            <PeakCraftWelcome
              onStart={() => setShowWelcome(false)}
              onSkipToForm={() => setShowWelcome(false)}
            />
          ) : (
            <Card className="overflow-hidden border border-border bg-card shadow-lg">
              <div className="h-1.5 w-full rounded-t-[inherit] bg-primary" />

              <div className="space-y-6 p-6 sm:p-8">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>
                      Step {stepIndex + 1} of {ONBOARDING_STEPS.length}
                    </span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  {currentStep.title}
                </h1>

                {currentStep.id === "identity" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Let&apos;s start with what teammates should call you.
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
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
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
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {currentStep.id === "handle" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Choose a unique handle using letters, numbers, and underscores (optional).
                    </p>
                    <div className="space-y-1.5">
                      <label htmlFor="handle" className="block text-sm font-medium text-foreground">
                        Handle
                      </label>
                      <input
                        id="handle"
                        type="text"
                        value={data.handle ?? ""}
                        onChange={(e) =>
                          updateField(
                            "handle",
                            e.target.value.trim() === "" ? null : e.target.value,
                          )
                        }
                        placeholder="e.g., abebe_dev"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {currentStep.id === "academics" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      What year of study are you currently in? (optional)
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((year) => {
                        const selected = data.yearOfStudy === year;
                        return (
                          <button
                            key={year}
                            type="button"
                            onClick={() => updateField("yearOfStudy", selected ? null : year)}
                            className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                              selected
                                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                : "border-border bg-background text-foreground hover:bg-secondary"
                            }`}
                          >
                            Y{year}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {currentStep.id === "bio" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Tell us briefly what you&apos;re learning or building (optional, max 300
                      chars).
                    </p>
                    <div className="space-y-1.5">
                      <textarea
                        id="bio"
                        rows={4}
                        maxLength={300}
                        value={data.bio ?? ""}
                        onChange={(e) =>
                          updateField("bio", e.target.value.trim() === "" ? null : e.target.value)
                        }
                        placeholder="e.g., Exploring web development, Python, and cloud fundamentals."
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                      />
                      <p className="text-right text-xs text-muted-foreground">
                        {(data.bio ?? "").length}/300
                      </p>
                    </div>
                  </div>
                )}

                {currentStep.id === "review" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Everything looks good? Save your profile to continue.
                    </p>
                    <dl className="space-y-3 rounded-xl border border-border bg-background p-4 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Full name</dt>
                        <dd className="font-medium text-foreground">{data.fullName || "—"}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Display name</dt>
                        <dd className="font-medium text-foreground">{data.displayName || "—"}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Handle</dt>
                        <dd className="font-medium text-foreground">
                          {data.handle ? `@${data.handle}` : "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Year of study</dt>
                        <dd className="font-medium text-foreground">{data.yearOfStudy ?? "—"}</dd>
                      </div>
                      <div className="border-t border-border pt-3">
                        <dt className="mb-1 text-muted-foreground">Bio</dt>
                        <dd className="font-medium text-foreground">{data.bio || "—"}</dd>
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

                <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={submitting}
                    className="rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary/80 disabled:opacity-40"
                  >
                    Back
                  </button>

                  {stepIndex < ONBOARDING_STEPS.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                    >
                      Continue
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSubmit()}
                      disabled={submitting}
                      className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {submitting ? "Saving..." : "Save & finish"}
                    </button>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
