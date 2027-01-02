import { describe, expect, it } from "vitest";
import { calculateTrackProgress } from "./track-progress";

describe("server track progress calculation", () => {
  it("orders milestones, applies persisted statuses, and names the blocking milestone", () => {
    const result = calculateTrackProgress([
      { id: "m3", title: "Launch", position: 3 },
      { id: "m2", title: "Build", position: 2, progressStatus: "in_progress" },
      { id: "m1", title: "Plan", position: 1, progressStatus: "complete" },
    ]);

    expect(result.milestones).toEqual([
      { id: "m1", title: "Plan", position: 1, status: "complete", blockers: [] },
      { id: "m2", title: "Build", position: 2, status: "in_progress", blockers: [] },
      {
        id: "m3",
        title: "Launch",
        position: 3,
        status: "locked",
        blockers: ["Complete “Build” before starting this milestone."],
      },
    ]);
    expect(result).toMatchObject({ completedCount: 1, totalCount: 3, progressPercent: 33 });
  });

  it("maps approvals to complete and submitted work to submitted", () => {
    const result = calculateTrackProgress([
      { id: "m1", title: "Plan", position: 1, submissionStatus: "approved" },
      { id: "m2", title: "Build", position: 2, submissionStatus: "in_review" },
    ]);
    expect(result.milestones.map(({ status }) => status)).toEqual(["complete", "submitted"]);
    expect(result.progressPercent).toBe(50);
  });

  it("returns zero progress for an empty track", () => {
    expect(calculateTrackProgress([])).toMatchObject({
      completedCount: 0,
      totalCount: 0,
      progressPercent: 0,
    });
  });
});
