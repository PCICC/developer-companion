import { z } from "zod";

export const MilestoneProgressStatusSchema = z.enum([
  "locked",
  "available",
  "in_progress",
  "submitted",
  "complete",
]);

export const CompleteMilestoneParamsSchema = z.object({
  milestoneId: z.string().uuid("Invalid milestone ID."),
});

export const MilestoneItemSchema = z.object({
  id: z.string().uuid(),
  trackId: z.string().uuid(),
  position: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  objectives: z.array(z.string()),
  estimatedHours: z.number().nullable(),
  xpValue: z.number().int(),
  status: MilestoneProgressStatusSchema,
  completedAt: z.string().nullable(),
});

export const TrackMilestonesSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  domainId: z.string().uuid(),
  domainSlug: z.string(),
  domainName: z.string(),
  isPrimaryDomain: z.boolean(),
  enrollmentStatus: z.enum(["active", "withdrawn", "completed"]).nullable(),
  completedCount: z.number().int(),
  totalCount: z.number().int(),
  milestones: z.array(MilestoneItemSchema),
});

export const MemberMilestonesResponseSchema = z.object({
  tracks: z.array(TrackMilestonesSchema),
  summary: z.object({
    completedCount: z.number().int(),
    totalCount: z.number().int(),
    totalXpEarned: z.number().int(),
  }),
});

export const CompleteMilestoneResponseSchema = z.object({
  alreadyCompleted: z.boolean(),
  xpAwarded: z.number().int(),
  trackCompleted: z.boolean(),
  milestoneProgress: z.object({
    milestoneId: z.string().uuid(),
    status: MilestoneProgressStatusSchema,
    completedAt: z.string().nullable(),
  }),
});

export type MilestoneProgressStatus = z.infer<typeof MilestoneProgressStatusSchema>;
export type MilestoneItem = z.infer<typeof MilestoneItemSchema>;
export type TrackMilestones = z.infer<typeof TrackMilestonesSchema>;
export type MemberMilestonesResponse = z.infer<typeof MemberMilestonesResponseSchema>;
export type CompleteMilestoneResponse = z.infer<typeof CompleteMilestoneResponseSchema>;
