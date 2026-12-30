import { z } from "zod";

// A published learning track shown to members.
export const TrackSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  estimatedWeeks: z.number().int().nullable(),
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
