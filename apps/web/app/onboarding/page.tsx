"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileUpdateSchema, type ProfileUpdate } from "@pcic/shared";
import { createClient } from "@/lib/supabase/client";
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
    return <main className="mx-auto max-w-md p-6">Loading onboarding...</main>;
  }

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-between p-6">
      <div>
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
            <span>
              Step {stepIndex + 1} of {ONBOARDING_STEPS.length}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <h1 className="mb-2 text-2xl font-semibold">{currentStep.title}</h1>

        {currentStep.id === "identity" && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Let&apos;s start with what teammates should call you.
            </p>
            <div>
              <label htmlFor="fullName" className="mb-1 block text-sm font-medium">
                Full name *
              </label>
              <input
                id="fullName"
                type="text"
                value={data.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="e.g., Abebe Bikila"
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </div>
            <div>
              <label htmlFor="displayName" className="mb-1 block text-sm font-medium">
                Display name (optional)
              </label>
              <input
                id="displayName"
                type="text"
                value={data.displayName ?? ""}
                onChange={(e) =>
                  updateField("displayName", e.target.value.trim() === "" ? null : e.target.value)
                }
                placeholder="e.g., Abe"
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </div>
          </div>
        )}

        {currentStep.id === "handle" && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Choose a unique handle using letters, numbers, and underscores (optional).
            </p>
            <div>
              <label htmlFor="handle" className="mb-1 block text-sm font-medium">
                Handle
              </label>
              <input
                id="handle"
                type="text"
                value={data.handle ?? ""}
                onChange={(e) =>
                  updateField("handle", e.target.value.trim() === "" ? null : e.target.value)
                }
                placeholder="e.g., abebe_dev"
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </div>
          </div>
        )}

        {currentStep.id === "academics" && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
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
                    className={`rounded-md border px-3 py-2 text-sm font-medium transition ${
                      selected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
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
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Tell us briefly what you&apos;re learning or building (optional, max 300 chars).
            </p>
            <div>
              <textarea
                id="bio"
                rows={4}
                maxLength={300}
                value={data.bio ?? ""}
                onChange={(e) =>
                  updateField("bio", e.target.value.trim() === "" ? null : e.target.value)
                }
                placeholder="e.g., Exploring web development, Python, and cloud fundamentals."
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
              <p className="mt-1 text-right text-xs text-neutral-500">
                {(data.bio ?? "").length}/300
              </p>
            </div>
          </div>
        )}

        {currentStep.id === "review" && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Everything looks good? Save your profile to continue.
            </p>
            <dl className="space-y-2 rounded-lg border border-neutral-200 p-4 text-sm dark:border-neutral-700">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Full name</dt>
                <dd className="font-medium">{data.fullName || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Display name</dt>
                <dd className="font-medium">{data.displayName || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Handle</dt>
                <dd className="font-medium">{data.handle ? `@${data.handle}` : "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Year of study</dt>
                <dd className="font-medium">{data.yearOfStudy ?? "—"}</dd>
              </div>
              <div>
                <dt className="mb-1 text-neutral-500">Bio</dt>
                <dd className="font-medium">{data.bio || "—"}</dd>
              </div>
            </dl>
          </div>
        )}

        {fieldError && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {fieldError}
          </p>
        )}

        {submitError && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {submitError}
          </p>
        )}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          disabled={stepIndex === 0 || submitting}
          className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 dark:border-neutral-700"
        >
          Back
        </button>

        {stepIndex < ONBOARDING_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={handleNext}
            className="rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save & finish"}
          </button>
        )}
      </div>
    </main>
  );
}
