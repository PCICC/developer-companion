import { Router } from "express";
import { z } from "zod";
import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";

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
