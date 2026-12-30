import { Router, type Request } from "express";

import { SaveDomainSchema, SaveSkillLevelSchema, SaveProfileSchema } from "@pcic/shared";

import { admin } from "../../lib/supabase";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../middleware/error";

export const onboardingRouter: Router = Router();

// Safely retrieve the authenticated member's ID.
function getMemberId(req: Request): string {
  const member = req.member;

  if (!member) {
    throw new AppError(401, "unauthorized", "Authentication required.");
  }

  return member.id;
}

// All onboarding endpoints require an authenticated member.
onboardingRouter.use(requireMember);

// GET /api/v1/onboarding
// Retrieve the member's saved onboarding progress.
onboardingRouter.get("/", async (req, res) => {
  const memberId = getMemberId(req);

  const { data: member, error: memberError } = await admin
    .from("members")
    .select("display_name, avatar_url, skill_level, onboarding_step, onboarded_at")
    .eq("id", memberId)
    .single();

  if (memberError || !member) {
    throw new AppError(404, "member_not_found", "Member profile not found.");
  }

  const { data: primaryDomain, error: domainError } = await admin
    .from("member_domains")
    .select("is_primary, domains(slug, name, description)")
    .eq("member_id", memberId)
    .eq("is_primary", true)
    .maybeSingle();

  if (domainError) {
    throw new AppError(500, "onboarding_fetch_failed", "Could not retrieve onboarding progress.");
  }

  res.json({
    ...member,
    primaryDomain: primaryDomain?.domains ?? null,
    completed: Boolean(member.onboarded_at),
  });
});

// PATCH /api/v1/onboarding/domain
// Save the selected primary domain.
onboardingRouter.patch("/domain", validateBody(SaveDomainSchema), async (req, res) => {
  const memberId = getMemberId(req);
  const { domainId } = SaveDomainSchema.parse(req.body);

  const { data: domain, error: domainError } = await admin
    .from("domains")
    .select("id")
    .eq("slug", domainId)
    .single();

  if (domainError || !domain) {
    throw new AppError(404, "domain_not_found", "Selected domain was not found.");
  }

  // Clear the previous primary selection.
  const { error: clearError } = await admin
    .from("member_domains")
    .update({ is_primary: false })
    .eq("member_id", memberId)
    .eq("is_primary", true);

  if (clearError) {
    throw new AppError(500, "domain_save_failed", "Could not update your primary domain.");
  }

  // Preserve an existing membership and its role if one already exists.
  const { data: existing, error: existingError } = await admin
    .from("member_domains")
    .select("id")
    .eq("member_id", memberId)
    .eq("domain_id", domain.id)
    .maybeSingle();

  if (existingError) {
    throw new AppError(500, "domain_save_failed", "Could not save your domain selection.");
  }

  const { error: saveError } = existing
    ? await admin.from("member_domains").update({ is_primary: true }).eq("id", existing.id)
    : await admin.from("member_domains").insert({
        member_id: memberId,
        domain_id: domain.id,
        role: "member",
        is_primary: true,
      });

  if (saveError) {
    throw new AppError(500, "domain_save_failed", "Could not save your domain selection.");
  }

  const { error: progressError } = await admin
    .from("members")
    .update({ onboarding_step: 2 })
    .eq("id", memberId)
    .is("onboarded_at", null);

  if (progressError) {
    throw new AppError(500, "progress_save_failed", "Could not save onboarding progress.");
  }

  res.json({
    message: "Primary domain saved.",
    onboardingStep: 2,
  });
});

// PATCH /api/v1/onboarding/skill-level
// Save the member's selected skill level.
onboardingRouter.patch("/skill-level", validateBody(SaveSkillLevelSchema), async (req, res) => {
  const memberId = getMemberId(req);
  const { skillLevel } = SaveSkillLevelSchema.parse(req.body);

  const { data: primaryDomain, error: domainError } = await admin
    .from("member_domains")
    .select("id")
    .eq("member_id", memberId)
    .eq("is_primary", true)
    .maybeSingle();

  if (domainError || !primaryDomain) {
    throw new AppError(409, "domain_required", "Choose your primary domain first.");
  }

  const { error } = await admin
    .from("members")
    .update({
      skill_level: skillLevel,
      onboarding_step: 3,
    })
    .eq("id", memberId)
    .is("onboarded_at", null);

  if (error) {
    throw new AppError(500, "skill_level_save_failed", "Could not save your skill level.");
  }

  res.json({
    message: "Skill level saved.",
    onboardingStep: 3,
  });
});

// PATCH /api/v1/onboarding/profile
// Save profile information and complete onboarding.
onboardingRouter.patch("/profile", validateBody(SaveProfileSchema), async (req, res) => {
  const memberId = getMemberId(req);
  const { displayName, avatarId, githubUrl } = SaveProfileSchema.parse(req.body);

  const { data: member, error: memberError } = await admin
    .from("members")
    .select("skill_level, onboarded_at")
    .eq("id", memberId)
    .single();

  if (memberError || !member) {
    throw new AppError(404, "member_not_found", "Member profile not found.");
  }

  if (!member.skill_level) {
    throw new AppError(409, "skill_level_required", "Choose your skill level first.");
  }

  const { data: primaryDomain, error: domainError } = await admin
    .from("member_domains")
    .select("id")
    .eq("member_id", memberId)
    .eq("is_primary", true)
    .maybeSingle();

  if (domainError || !primaryDomain) {
    throw new AppError(409, "domain_required", "Choose your primary domain first.");
  }

  const { error } = await admin
    .from("members")
    .update({
      display_name: displayName,
      avatar_url: avatarId,
      github_url: githubUrl,
      onboarding_step: 4,
      onboarded_at: member.onboarded_at ?? new Date().toISOString(),
    })
    .eq("id", memberId);

  if (error) {
    throw new AppError(
      500,
      "profile_save_failed",
      "Could not complete your profile.",
      undefined,
      error.message,
    );
  }

  res.json({
    message: "Onboarding completed successfully.",
    completed: true,
    onboardingStep: 4,
  });
});
