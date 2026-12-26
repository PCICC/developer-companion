import { z } from "zod";

export const CreateTrackSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a track title.")
    .max(120, "Title must be 120 characters or fewer."),
  domainId: z.string().uuid("Choose a valid domain."),
  summary: z
    .string()
    .trim()
    .min(1, "Enter a summary.")
    .max(2000, "Summary must be 2,000 characters or fewer."),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
});

export type CreateTrackInput = z.infer<typeof CreateTrackSchema>;
