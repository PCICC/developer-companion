import { randomUUID } from "node:crypto";
import { Router } from "express";
import {
  CreateMilestoneSchema,
  CreateTrackSchema,
  RenameMilestoneSchema,
  ReorderMilestonesSchema,
} from "@pcic/shared";
import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";

export const tracksRouter: Router = Router();

// ============================================================================
// CREATE TRACK
// ============================================================================

tracksRouter.post("/", requireMember, validateBody(CreateTrackSchema), async (req, res) => {
  const memberId = req.member?.id;
  const { title, domainId, summary, difficulty } = req.body as {
    title: string;
    domainId: string;
    summary: string;
    difficulty: "beginner" | "intermediate" | "advanced";
  };

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to create a track.");
  }

  const isAdmin = req.role === "admin";

  if (!isAdmin) {
    if (req.role !== "mentor") {
      throw new AppError(403, "forbidden", "Only mentors can create tracks.");
    }

    const { data: membership, error: membershipError } = await admin
      .from("member_domains")
      .select("domain_id")
      .eq("member_id", memberId)
      .eq("domain_id", domainId)
      .eq("role", "mentor")
      .maybeSingle();

    if (membershipError) throw membershipError;

    if (!membership) {
      throw new AppError(403, "forbidden", "You cannot create tracks in this domain.");
    }
  }

  const slugBase =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "track";

  const slug = `${slugBase}-${randomUUID()}`;

  const { data: track, error } = await admin
    .from("tracks")
    .insert({
      slug,
      title,
      domain_id: domainId,
      summary,
      difficulty,
      created_by: memberId,
      status: "draft",
    })
    .select("id,created_by,domain_id,slug,title,summary,difficulty,status,created_at,updated_at")
    .single();

  if (error?.code === "23503") {
    throw new AppError(422, "invalid_domain", "The selected domain does not exist.");
  }

  if (error || !track) {
    throw new AppError(500, "track_create_failed", "Could not create the track.");
  }

  res.status(201).json({ track });
});

// ============================================================================
// CREATE MILESTONE
// ============================================================================

tracksRouter.post(
  "/:trackId/milestones",
  requireMember,
  validateBody(CreateMilestoneSchema),
  async (req, res) => {
    const memberId = req.member?.id;
    const trackId = req.params.trackId;

    const { title, objectives, estimatedHours } = req.body as {
      title: string;
      objectives: string[];
      estimatedHours: number;
    };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to add a milestone.");
    }

    const { data: track, error: trackError } = await admin
      .from("tracks")
      .select("id,domain_id")
      .eq("id", trackId)
      .maybeSingle();

    if (trackError) throw trackError;

    if (!track) {
      throw new AppError(404, "track_not_found", "Track not found.");
    }

    if (req.role !== "admin") {
      if (req.role !== "mentor") {
        throw new AppError(403, "forbidden", "Only mentors can add milestones.");
      }

      const { data: membership, error: membershipError } = await admin
        .from("member_domains")
        .select("domain_id")
        .eq("member_id", memberId)
        .eq("domain_id", track.domain_id)
        .eq("role", "mentor")
        .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        throw new AppError(403, "forbidden", "You cannot manage this track.");
      }
    }

    const { data: lastMilestone, error: positionError } = await admin
      .from("milestones")
      .select("position")
      .eq("track_id", trackId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (positionError) throw positionError;

    const nextPosition = Number(lastMilestone?.position ?? 0) + 1;

    const { data: milestone, error: insertError } = await admin
      .from("milestones")
      .insert({
        track_id: trackId,
        position: nextPosition,
        title,
        objectives,
        estimated_hours: estimatedHours,
      })
      .select("id,track_id,position,title,objectives,estimated_hours,created_at,updated_at")
      .single();

    if (insertError || !milestone) {
      throw new AppError(500, "milestone_create_failed", "Could not create the milestone.");
    }

    res.status(201).json({ milestone });
  },
);

// ============================================================================
// REORDER MILESTONES
// IMPORTANT: Keep this route before the rename route.
// ============================================================================

tracksRouter.patch(
  "/:trackId/milestones/reorder",
  requireMember,
  validateBody(ReorderMilestonesSchema),
  async (req, res) => {
    const memberId = req.member?.id;
    const trackId = req.params.trackId;

    const { milestoneIds } = req.body as {
      milestoneIds: string[];
    };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to reorder milestones.");
    }

    const { data: track, error: trackError } = await admin
      .from("tracks")
      .select("id,domain_id")
      .eq("id", trackId)
      .maybeSingle();

    if (trackError) throw trackError;

    if (!track) {
      throw new AppError(404, "track_not_found", "Track not found.");
    }

    if (req.role !== "admin") {
      if (req.role !== "mentor") {
        throw new AppError(403, "forbidden", "Only mentors can reorder milestones.");
      }

      const { data: membership, error: membershipError } = await admin
        .from("member_domains")
        .select("domain_id")
        .eq("member_id", memberId)
        .eq("domain_id", track.domain_id)
        .eq("role", "mentor")
        .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        throw new AppError(403, "forbidden", "You cannot manage this track.");
      }
    }

    const { data: milestones, error: milestonesError } = await admin
      .from("milestones")
      .select("id")
      .eq("track_id", trackId);

    if (milestonesError) throw milestonesError;

    const existingIds = new Set((milestones ?? []).map((item) => item.id));

    if (
      existingIds.size !== milestoneIds.length ||
      milestoneIds.some((id) => !existingIds.has(id))
    ) {
      throw new AppError(
        422,
        "invalid_milestone_order",
        "Provide every milestone in this track exactly once.",
      );
    }

    for (const [index, id] of milestoneIds.entries()) {
      const { error: updateError } = await admin
        .from("milestones")
        .update({ position: index + 1 })
        .eq("id", id)
        .eq("track_id", trackId);

      if (updateError) throw updateError;
    }

    res.status(200).json({
      message: "Milestones reordered successfully.",
      milestoneIds,
    });
  },
);

// ============================================================================
// RENAME MILESTONE
// ============================================================================

tracksRouter.patch(
  "/:trackId/milestones/:milestoneId",
  requireMember,
  validateBody(RenameMilestoneSchema),
  async (req, res) => {
    const memberId = req.member?.id;
    const { trackId, milestoneId } = req.params;
    const { title } = req.body as { title: string };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to rename a milestone.");
    }

    const { data: track, error: trackError } = await admin
      .from("tracks")
      .select("id,domain_id")
      .eq("id", trackId)
      .maybeSingle();

    if (trackError) throw trackError;

    if (!track) {
      throw new AppError(404, "track_not_found", "Track not found.");
    }

    if (req.role !== "admin") {
      if (req.role !== "mentor") {
        throw new AppError(403, "forbidden", "Only mentors can rename milestones.");
      }

      const { data: membership, error: membershipError } = await admin
        .from("member_domains")
        .select("domain_id")
        .eq("member_id", memberId)
        .eq("domain_id", track.domain_id)
        .eq("role", "mentor")
        .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        throw new AppError(403, "forbidden", "You cannot manage this track.");
      }
    }

    const { data: milestone, error: updateError } = await admin
      .from("milestones")
      .update({ title })
      .eq("id", milestoneId)
      .eq("track_id", trackId)
      .select("id,track_id,position,title,objectives,estimated_hours,updated_at")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!milestone) {
      throw new AppError(404, "milestone_not_found", "Milestone not found.");
    }

    res.status(200).json({ milestone });
  },
);

// ============================================================================
// DELETE MILESTONE
// ============================================================================

tracksRouter.delete("/:trackId/milestones/:milestoneId", requireMember, async (req, res) => {
  const memberId = req.member?.id;
  const { trackId, milestoneId } = req.params;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to delete a milestone.");
  }

  // Find the track.
  const { data: track, error: trackError } = await admin
    .from("tracks")
    .select("id,domain_id")
    .eq("id", trackId)
    .maybeSingle();

  if (trackError) throw trackError;

  if (!track) {
    throw new AppError(404, "track_not_found", "Track not found.");
  }

  // Check mentor or admin authorization.
  if (req.role !== "admin") {
    if (req.role !== "mentor") {
      throw new AppError(403, "forbidden", "Only mentors can delete milestones.");
    }

    const { data: membership, error: membershipError } = await admin
      .from("member_domains")
      .select("domain_id")
      .eq("member_id", memberId)
      .eq("domain_id", track.domain_id)
      .eq("role", "mentor")
      .maybeSingle();

    if (membershipError) throw membershipError;

    if (!membership) {
      throw new AppError(403, "forbidden", "You cannot manage this track.");
    }
  }

  // Confirm that this milestone belongs to this track.
  const { data: milestone, error: milestoneError } = await admin
    .from("milestones")
    .select("id")
    .eq("id", milestoneId)
    .eq("track_id", trackId)
    .maybeSingle();

  if (milestoneError) throw milestoneError;

  if (!milestone) {
    throw new AppError(404, "milestone_not_found", "Milestone not found.");
  }

  // Protect member progress from being deleted.
  const { data: progress, error: progressError } = await admin
    .from("milestone_progress")
    .select("milestone_id")
    .eq("milestone_id", milestoneId)
    .limit(1);

  if (progressError) throw progressError;

  if (progress && progress.length > 0) {
    throw new AppError(
      409,
      "milestone_has_progress",
      "Cannot delete a milestone that has member progress.",
    );
  }

  // Protect an existing project brief from being deleted.
  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("milestone_id", milestoneId)
    .maybeSingle();

  if (projectError) throw projectError;

  if (project) {
    throw new AppError(
      409,
      "milestone_has_project",
      "Cannot delete a milestone that has a project brief.",
    );
  }

  // Delete the milestone.
  const { data: deletedMilestone, error: deleteError } = await admin
    .from("milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("track_id", trackId)
    .select("id")
    .maybeSingle();

  if (deleteError) throw deleteError;

  if (!deletedMilestone) {
    throw new AppError(404, "milestone_not_found", "Milestone not found.");
  }

  res.status(200).json({
    message: "Milestone deleted successfully.",
    milestoneId,
  });
});
