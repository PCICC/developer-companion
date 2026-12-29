import { describe, expect, it } from "vitest";
import { createDemoState, DEFAULT_CRITERIA } from "./fixtures";
import {
  canClaim,
  CLAIM_HOURS,
  emptyDraft,
  MENTOR_ID,
  queueFor,
  reduceDemo,
  reviewIssues,
  trackIssues,
  weightedScore,
} from "./model";

const now = Date.UTC(2026, 11, 28, 12);
function fixture() {
  return createDemoState(now);
}
function firstSubmission() {
  const submission = fixture().submissions.find((s) => s.id === "s1");
  if (!submission) throw new Error("Missing fixture");
  return submission;
}

describe("mentor preview queue", () => {
  it("scopes and orders waiting submissions, excluding active claims and completed reviews", () => {
    expect(queueFor(fixture(), "code", now).map((s) => s.id)).toEqual(["s1", "s2", "s3"]);
    expect(queueFor(fixture(), "data", now).map((s) => s.id)).toEqual(["s4"]);
  });
  it("blocks self-claims, conflicts and other domains", () => {
    const s = firstSubmission();
    expect(canClaim(s, "data", now)).toBe(false);
    expect(canClaim({ ...s, memberId: MENTOR_ID }, "code", now)).toBe(false);
    expect(canClaim({ ...s, conflict: true }, "code", now)).toBe(false);
  });
  it("claims once and returns expired claims to the queue", () => {
    const action = { type: "claim", id: "s1", domainId: "code", now } as const;
    const claimed = reduceDemo(fixture(), action);
    expect(claimed.submissions.find((s) => s.id === "s1")?.claim?.expiresAt).toBe(
      now + CLAIM_HOURS * 3600000,
    );
    expect(queueFor(claimed, "code", now).some((s) => s.id === "s1")).toBe(false);
    const again = reduceDemo(claimed, { ...action, now: now + 1 });
    expect(again.submissions.find((s) => s.id === "s1")?.claim).toEqual(
      claimed.submissions.find((s) => s.id === "s1")?.claim,
    );
    expect(queueFor(claimed, "code", now + CLAIM_HOURS * 3600000).some((s) => s.id === "s1")).toBe(
      true,
    );
  });
});

describe("mentor preview reviews", () => {
  it("calculates weighted scores and rejects incomplete or invalid scores", () => {
    expect(weightedScore(DEFAULT_CRITERIA, { correctness: 4, quality: 2 })).toBe(80);
    expect(weightedScore(DEFAULT_CRITERIA, { correctness: 4 })).toBeNull();
    expect(weightedScore(DEFAULT_CRITERIA, { correctness: 5, quality: 2 })).toBeNull();
    expect(weightedScore([], {})).toBeNull();
  });
  it("requires feedback, rejection reason and low-score confirmation", () => {
    const s = firstSubmission();
    expect(reviewIssues(s, "approved", false)).toContain("Score every criterion.");
    const low = {
      ...s,
      draft: {
        ...emptyDraft(),
        scores: { correctness: 1, quality: 1 },
        strength: "Clear",
        improvement: "Test more",
      },
    };
    expect(reviewIssues(low, "approved", true)).toContain(
      "Confirm the low-score approval with a note.",
    );
    expect(
      reviewIssues(
        { ...low, draft: { ...low.draft, confirmationNote: "Reviewed carefully" } },
        "approved",
        true,
      ),
    ).toEqual([]);
    expect(reviewIssues(low, "rejected", false)).toContain("Add a rejection reason.");
  });
  it("only saves and finalizes for an active owned claim", () => {
    const draft = {
      ...emptyDraft(),
      scores: { correctness: 4, quality: 3 },
      strength: "Clear",
      improvement: "Test more",
    };
    const initial = fixture();
    expect(reduceDemo(initial, { type: "draft", id: "s1", draft, now })).toEqual(initial);
    const claimed = reduceDemo(initial, { type: "claim", id: "s1", domainId: "code", now });
    const saved = reduceDemo(claimed, { type: "draft", id: "s1", draft, now });
    const finished = reduceDemo(saved, {
      type: "finish",
      id: "s1",
      outcome: "approved",
      confirmed: false,
      now,
    });
    expect(finished.submissions.find((s) => s.id === "s1")?.outcome).toBe("approved");
    expect(
      reduceDemo(finished, {
        type: "finish",
        id: "s1",
        outcome: "rejected",
        confirmed: false,
        now,
      }),
    ).toEqual(finished);
    expect(
      reduceDemo(saved, {
        type: "finish",
        id: "s1",
        outcome: "approved",
        confirmed: false,
        now: now + CLAIM_HOURS * 3600000,
      }),
    ).toEqual(saved);
  });
});

describe("mentor preview tracks", () => {
  it("blocks incomplete publication and allows a complete draft", () => {
    const state = fixture();
    const draft = state.tracks.find((t) => t.id === "web");
    const incomplete = state.tracks.find((t) => t.id === "data-track");
    if (!draft || !incomplete) throw new Error("Missing track fixture");
    expect(trackIssues(draft)).toEqual([]);
    expect(trackIssues(incomplete).length).toBeGreaterThan(0);
    expect(reduceDemo(state, { type: "publish", id: "data-track" })).toEqual(state);
    const published = reduceDemo(state, { type: "publish", id: "web" });
    expect(published.tracks.find((t) => t.id === "web")?.status).toBe("published");
    expect(
      reduceDemo(published, { type: "saveTrack", track: { ...draft, title: "Changed" } }),
    ).toEqual(published);
  });
});
