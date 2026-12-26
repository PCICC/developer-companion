import { z } from "zod";

// Step 1: Primary domain
export const SaveDomainSchema = z.object({
  domainId: z.enum(["code_crafters", "cyber_security", "data_science"]),
});

// Step 2: Skill level
export const SaveSkillLevelSchema = z.object({
  skillLevel: z.enum(["beginner", "intermediate", "advanced"]),
});

// Step 3: Profile
export const SaveProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
  avatarId: z.enum(["user", "code", "rocket", "target", "graduate"]),
  githubUrl: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .refine((val) => val === null || /^https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9_-]+/.test(val), {
      message: "Must be a valid GitHub profile URL (e.g., https://github.com/username)",
    }),
});

export type SaveDomain = z.infer<typeof SaveDomainSchema>;
export type SaveSkillLevel = z.infer<typeof SaveSkillLevelSchema>;
export type SaveProfile = z.infer<typeof SaveProfileSchema>;
