export const MENTOR_ID = "demo-mentor";
export const SLA_DAYS = 5;
export const CLAIM_HOURS = 72;

export interface Criterion {
  id: string;
  name: string;
  weight: number;
  descriptors: string[];
}
export interface Milestone {
  id: string;
  title: string;
  objectives: string;
  hours: number;
  brief: string;
  deliverables: string;
  criteria: Criterion[];
}
export interface Track {
  id: string;
  domainId: string;
  title: string;
  summary: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  status: "draft" | "published";
  milestones: Milestone[];
}
export interface ReviewDraft {
  scores: Record<string, number>;
  comments: Record<string, string>;
  strength: string;
  improvement: string;
  requiredChanges: string;
  reason: string;
  confirmationNote: string;
}
export type Outcome = "approved" | "changes_requested" | "rejected";
export interface Submission {
  id: string;
  domainId: string;
  memberId: string;
  member: string;
  trackId: string;
  project: string;
  attempt: number;
  submittedAt: number;
  repo: string;
  summary: string;
  brief: string;
  deliverables: string[];
  criteria: Criterion[];
  conflict: boolean;
  claim?: { reviewerId: string; expiresAt: number };
  outcome?: Outcome;
  reviewedAt?: number;
  draft: ReviewDraft;
}
export interface DemoState {
  tracks: Track[];
  submissions: Submission[];
}
export type Action =
  | { type: "claim"; id: string; domainId: string; now: number }
  | { type: "draft"; id: string; draft: ReviewDraft; now: number }
  | { type: "finish"; id: string; outcome: Outcome; now: number; confirmed: boolean }
  | { type: "saveTrack"; track: Track }
  | { type: "publish"; id: string };

export function emptyDraft(): ReviewDraft {
  return {
    scores: {},
    comments: {},
    strength: "",
    improvement: "",
    requiredChanges: "",
    reason: "",
    confirmationNote: "",
  };
}
export function isActiveClaim(s: Submission, now: number): boolean {
  return !s.outcome && !!s.claim && s.claim.expiresAt > now;
}
export function canClaim(s: Submission, domainId: string, now: number): boolean {
  return (
    s.domainId === domainId &&
    s.memberId !== MENTOR_ID &&
    !s.conflict &&
    !s.outcome &&
    !isActiveClaim(s, now)
  );
}
export function queueFor(state: DemoState, domainId: string, now: number): Submission[] {
  return state.submissions
    .filter((s) => s.domainId === domainId && !s.outcome && !isActiveClaim(s, now))
    .sort((a, b) => a.submittedAt - b.submittedAt || a.id.localeCompare(b.id));
}
export function weightedScore(
  criteria: Criterion[],
  scores: Record<string, number>,
): number | null {
  if (!criteria.length || criteria.reduce((sum, c) => sum + c.weight, 0) !== 100) return null;
  let total = 0;
  for (const c of criteria) {
    const score = scores[c.id];
    if (score === undefined || !Number.isInteger(score) || score < 0 || score > 4) return null;
    total += (score / 4) * c.weight;
  }
  return Math.round(total * 100) / 100;
}
export function trackIssues(track: Track): string[] {
  const issues: string[] = [];
  if (!track.title.trim() || !track.summary.trim()) issues.push("Add a title and summary.");
  if (!track.milestones.length) issues.push("Add a milestone.");
  if (track.milestones.some((m) => !m.title.trim() || !m.objectives.trim() || m.hours < 1))
    issues.push("Complete milestone titles, objectives and estimated hours.");
  if (
    !track.milestones.some(
      (m) =>
        m.brief.trim() &&
        m.deliverables.trim() &&
        m.criteria.length > 0 &&
        m.criteria.every(
          (c) =>
            c.name.trim() &&
            c.weight > 0 &&
            c.descriptors.length === 5 &&
            c.descriptors.every((d) => d.trim()),
        ) &&
        m.criteria.reduce((sum, c) => sum + c.weight, 0) === 100,
    )
  ) {
    issues.push("Add a project brief and complete rubric totaling 100%.");
  }
  return issues;
}
export function reviewIssues(s: Submission, outcome: Outcome, confirmed: boolean): string[] {
  const score = weightedScore(s.criteria, s.draft.scores);
  const issues: string[] = [];
  if (score === null) issues.push("Score every criterion.");
  if (!s.draft.strength.trim() || !s.draft.improvement.trim())
    issues.push("Add a strength and an improvement.");
  if (outcome === "rejected" && !s.draft.reason.trim()) issues.push("Add a rejection reason.");
  if (
    outcome === "approved" &&
    score !== null &&
    score < 50 &&
    (!confirmed || !s.draft.confirmationNote.trim())
  )
    issues.push("Confirm the low-score approval with a note.");
  return issues;
}
// Pure, in-memory preview transitions. These functions confer no real permissions.
export function reduceDemo(state: DemoState, action: Action): DemoState {
  if (action.type === "saveTrack") {
    const old = state.tracks.find((t) => t.id === action.track.id);
    if (old?.status === "published" || action.track.status !== "draft") return state;
    return {
      ...state,
      tracks: old
        ? state.tracks.map((t) => (t.id === old.id ? action.track : t))
        : [...state.tracks, action.track],
    };
  }
  if (action.type === "publish") {
    const t = state.tracks.find((item) => item.id === action.id);
    if (!t || t.status !== "draft" || trackIssues(t).length) return state;
    return {
      ...state,
      tracks: state.tracks.map((item) =>
        item.id === t.id ? { ...item, status: "published" } : item,
      ),
    };
  }
  return {
    ...state,
    submissions: state.submissions.map((s) => {
      if (s.id !== action.id) return s;
      if (action.type === "claim") {
        return canClaim(s, action.domainId, action.now)
          ? {
              ...s,
              claim: { reviewerId: MENTOR_ID, expiresAt: action.now + CLAIM_HOURS * 3600000 },
            }
          : s;
      }
      if (!isActiveClaim(s, action.now) || s.claim?.reviewerId !== MENTOR_ID) return s;
      if (action.type === "draft") return { ...s, draft: action.draft };
      if (reviewIssues(s, action.outcome, action.confirmed).length) return s;
      return { ...s, outcome: action.outcome, reviewedAt: action.now, claim: undefined };
    }),
  };
}
