import type { ProfileUpdate, SaveDomain, SaveSkillLevel } from "@pcic/shared";

export type OnboardingStepId = "intro" | "domain" | "level" | "identity" | "review";

export const ONBOARDING_STEPS: { id: OnboardingStepId; title: string }[] = [
  { id: "intro", title: "Welcome to the Ridge" },
  { id: "domain", title: "Choose Your Domain" },
  { id: "level", title: "Your Skill Level" },
  { id: "identity", title: "Set Your Identity" },
  { id: "review", title: "Final Review" },
];

export interface OnboardingDraft {
  stepIndex: number;
  data: ProfileUpdate & {
    domainId: SaveDomain["domainId"] | null;
    skillLevel: SaveSkillLevel["skillLevel"] | null;
    githubUrl: string | null;
  };
}

export const EMPTY_PROFILE_DRAFT: OnboardingDraft["data"] = {
  fullName: "",
  displayName: null,
  handle: null,
  yearOfStudy: null,
  bio: null,
  avatarUrl: null,
  domainId: null,
  skillLevel: null,
  githubUrl: null,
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
