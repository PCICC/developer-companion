import { Router } from "express";
import { z } from "zod";
import { ProfileUpdateSchema } from "@pcic/shared";

import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";

export const profileRouter: Router = Router();

const profileSchema = z.object({
  department: z.string().trim().max(120, "Department is too long."),
  academicYear: z.enum([
    "",
    "1st year",
    "2nd year",
    "3rd year",
    "4th year",
    "5th year",
    "Graduate",
  ]),
});

// Get the logged-in member's department and academic year.
profileRouter.get("/", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const { data, error } = await admin
    .from("members")
    .select("department, academic_year")
    .eq("id", memberId)
    .maybeSingle();

  if (error || !data) {
    throw new AppError(500, "profile_load_failed", "Could not load your profile.");
  }

  res.status(200).json({
    department: data.department ?? "",
    academicYear: data.academic_year ?? "",
  });
});

// Update only the logged-in member's department and academic year.
profileRouter.patch("/", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const parsed = profileSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new AppError(
      422,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid profile information.",
    );
  }

  const { department, academicYear } = parsed.data;

  const { error } = await admin
    .from("members")
    .update({
      department: department || null,
      academic_year: academicYear || null,
    })
    .eq("id", memberId);

  if (error) {
    throw new AppError(500, "profile_save_failed", "Could not save your profile.");
  }

  res.status(200).json({
    message: "Profile information saved successfully.",
    department,
    academicYear,
  });
});

// Update the logged-in member's M1-7 profile fields.
profileRouter.put("/me", requireMember, validateBody(ProfileUpdateSchema), async (req, res) => {
  const memberId = req.member?.id;
  if (!memberId) throw new AppError(401, "unauthenticated", "Sign in to continue.");

  const { fullName, displayName, handle, yearOfStudy, bio, avatarUrl } = req.body as {
    fullName: string;
    displayName: string | null;
    handle: string | null;
    yearOfStudy: number | null;
    bio: string | null;
    avatarUrl: string | null;
  };

  const { data, error } = await admin
    .from("members")
    .update({
      full_name: fullName,
      display_name: displayName || null,
      handle: handle || null,
      year_of_study: yearOfStudy,
      bio: bio || null,
      avatar_url: avatarUrl,
    })
    .eq("id", memberId)
    .select("id, full_name, display_name, handle, year_of_study, bio, avatar_url")
    .single();

  if (error?.code === "23505") {
    throw new AppError(409, "handle_taken", "That username is already in use.");
  }
  if (error || !data) {
    throw new AppError(
      500,
      "profile_update_failed",
      "Could not save your profile. Please try again.",
      undefined,
      error?.message ?? "The profile update returned no member row.",
    );
  }

  res.status(200).json({ profile: data });
});
