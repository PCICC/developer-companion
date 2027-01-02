import { describe, expect, it } from "vitest";
import {
  CompleteMilestoneParamsSchema,
  CompleteMilestoneResponseSchema,
  MemberMilestonesResponseSchema,
} from "./milestones";

describe("milestone schemas", () => {
  it("validates UUID milestoneId params", () => {
    const valid = CompleteMilestoneParamsSchema.safeParse({
      milestoneId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(valid.success).toBe(true);

    const invalid = CompleteMilestoneParamsSchema.safeParse({
      milestoneId: "not-a-uuid",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates complete milestone responses", () => {
    const parsed = CompleteMilestoneResponseSchema.safeParse({
      alreadyCompleted: false,
      xpAwarded: 75,
      trackCompleted: false,
      milestoneProgress: {
        milestoneId: "550e8400-e29b-41d4-a716-446655440000",
        status: "complete",
        completedAt: "2027-01-02T09:00:00.000Z",
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("validates member milestones response payload", () => {
    const parsed = MemberMilestonesResponseSchema.safeParse({
      tracks: [
        {
          id: "550e8400-e29b-41d4-a716-446655440001",
          slug: "code-crafters-foundations",
          title: "Web & Software Foundations",
          summary: "Build a project",
          difficulty: "beginner",
          domainId: "550e8400-e29b-41d4-a716-446655440002",
          domainSlug: "code_crafters",
          domainName: "Code Crafters",
          isPrimaryDomain: true,
          enrollmentStatus: "active",
          completedCount: 1,
          totalCount: 1,
          milestones: [
            {
              id: "550e8400-e29b-41d4-a716-446655440000",
              trackId: "550e8400-e29b-41d4-a716-446655440001",
              position: 1,
              title: "Research",
              description: "Explore requirements",
              objectives: ["Set up Git"],
              estimatedHours: 3,
              xpValue: 50,
              status: "complete",
              completedAt: "2027-01-02T09:00:00.000Z",
            },
          ],
        },
      ],
      summary: {
        completedCount: 1,
        totalCount: 1,
        totalXpEarned: 50,
      },
    });
    expect(parsed.success).toBe(true);
  });
});
