import { z } from "zod";

// Validate information when creating a milestone.
export const CreateMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a milestone title.")
    .max(120, "Title must be 120 characters or fewer."),

  objectives: z
    .array(z.string().trim().min(1, "Objectives cannot be empty."))
    .min(1, "Add at least one learning objective."),

  estimatedHours: z.number().int().positive("Estimated hours must be greater than zero."),
});

// Validate information when renaming a milestone.
export const RenameMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a milestone title.")
    .max(120, "Title must be 120 characters or fewer."),
});

// Validate the new order of milestones.
export const ReorderMilestonesSchema = z
  .object({
    milestoneIds: z
      .array(z.string().uuid("Invalid milestone ID."))
      .min(1, "Provide at least one milestone."),
  })
  .refine(
    (data) => new Set(data.milestoneIds).size === data.milestoneIds.length,
    "A milestone cannot appear more than once.",
  );

export type CreateMilestoneInput = z.infer<typeof CreateMilestoneSchema>;
export type RenameMilestoneInput = z.infer<typeof RenameMilestoneSchema>;
export type ReorderMilestonesInput = z.infer<typeof ReorderMilestonesSchema>;
