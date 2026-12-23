import type { ProfileUpdate } from "@pcic/shared";

export type OnboardingStepId = "identity" | "handle" | "academics" | "bio" | "review";

export const ONBOARDING_STEPS: { id: OnboardingStepId; title: string }[] = [
  { id: "identity", title: "Your name" },
  { id: "handle", title: "Pick a handle" },
  { id: "academics", title: "Year of study" },
  { id: "bio", title: "Short bio" },
  { id: "review", title: "Review & save" },
];

export interface OnboardingDraft {
  stepIndex: number;
  data: ProfileUpdate;
}

export const EMPTY_PROFILE_DRAFT: ProfileUpdate = {
  fullName: "",
  displayName: null,
  handle: null,
  yearOfStudy: null,
  bio: null,
  avatarUrl: null,
};

const draftKey = (userId: string) => `pcic:onboarding-draft:${userId}`;

export function loadOnboardingDraft(userId: string): OnboardingDraft {
  if (typeof window === "undefined") {
    return { stepIndex: 0, data: EMPTY_PROFILE_DRAFT };
  }

  try {
    const raw = window.localStorage.getItem(draftKey(userId));
    if (!raw) return { stepIndex: 0, data: EMPTY_PROFILE_DRAFT };
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    return {
      stepIndex: typeof parsed.stepIndex === "number" ? parsed.stepIndex : 0,
      data: { ...EMPTY_PROFILE_DRAFT, ...(parsed.data ?? {}) },
    };
  } catch {
    return { stepIndex: 0, data: EMPTY_PROFILE_DRAFT };
  }
}

export function saveOnboardingDraft(userId: string, draft: OnboardingDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export function clearOnboardingDraft(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(draftKey(userId));
}
