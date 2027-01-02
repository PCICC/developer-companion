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

// A published learning track shown to members.
export const TrackSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  estimatedWeeks: z.number().int().nullable(),
  projectCount: z.number().int().nonnegative(),
  totalXp: z.number().int().nonnegative(),
  domain: z.object({
    slug: z.string(),
    name: z.string(),
  }),
});

export type Track = z.infer<typeof TrackSchema>;

// A member's enrolment in a learning track.
export const EnrollmentSchema = z.object({
  id: z.string().uuid(),
  trackId: z.string().uuid(),
  status: z.enum(["active", "withdrawn", "completed"]),
  enrolledAt: z.string(),
  completedAt: z.string().nullable(),
});

export type Enrollment = z.infer<typeof EnrollmentSchema>;
