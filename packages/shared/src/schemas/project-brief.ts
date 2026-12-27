import { z } from "zod";

// Validate project brief data while allowing incomplete drafts.
export const SaveProjectBriefSchema = z.object({
  title: z.string().trim().max(120, "Title must be 120 characters or fewer."),

  problemStatement: z.string().max(5000, "Problem statement must be 5,000 characters or fewer."),

  deliverables: z
    .array(z.string().trim().max(500, "Each deliverable must be 500 characters or fewer."))
    .max(20, "You can add up to 20 deliverables."),

  estimatedHours: z
    .number()
    .int()
    .positive()
    .max(1000, "Estimated hours must be 1,000 or fewer.")
    .nullable(),
});

export type SaveProjectBriefInput = z.infer<typeof SaveProjectBriefSchema>;
