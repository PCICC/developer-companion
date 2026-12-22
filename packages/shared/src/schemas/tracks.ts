import { z } from "zod";

export const TrackDifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);
export type TrackDifficulty = z.infer<typeof TrackDifficultySchema>;

export const CreateTrackSchema = z.object({
  title: z.string().trim().min(1).max(120),
  domainId: z.string().uuid(),
  summary: z.string().trim().min(1).max(2000),
  difficulty: TrackDifficultySchema,
});

export const TrackSchema = z.object({
  id: z.string().uuid(),
  mentor_id: z.string().uuid().nullable(),
  domain_id: z.string().uuid(),
  title: z.string(),
  summary: z.string().nullable(),
  difficulty: TrackDifficultySchema,
  status: z.enum(["draft", "published", "archived"]),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CreateTrackInput = z.infer<typeof CreateTrackSchema>;
export type Track = z.infer<typeof TrackSchema>;
