import { z } from "zod";

export const ProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  displayName: z.string().trim().max(60).nullable(),
  handle: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Use letters, numbers, and underscores only.")
    .nullable(),
  yearOfStudy: z.number().int().min(1).max(10).nullable(),
  bio: z.string().trim().max(300).nullable(),
  avatarUrl: z.string().url().max(2048).nullable(),
});

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;
