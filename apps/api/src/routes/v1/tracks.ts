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

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

async function assertCanManageTrack(
  trackId: string,
  memberId: string,
  role: string | undefined,
  actionLabel: string,
): Promise<{ id: string; domain_id: string }> {
  const { data: track, error: trackError } = await admin
    .from("tracks")
    .select("id,domain_id")
    .eq("id", trackId)
    .maybeSingle();

  if (trackError) throw trackError;

  if (!track) {
    throw new AppError(404, "track_not_found", "Track not found.");
  }

  if (role === "admin") {
    return track;
  }

  if (role !== "mentor") {
    throw new AppError(403, "forbidden", `Only mentors can ${actionLabel}.`);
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

  return track;
}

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
    const trackId = getParam(req.params.trackId);

    const { title, objectives, estimatedHours } = req.body as {
      title: string;
      objectives: string[];
      estimatedHours: number;
    };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to add a milestone.");
    }

    await assertCanManageTrack(trackId, memberId, req.role, "add milestones");

    let milestone = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: lastMilestone, error: positionError } = await admin
        .from("milestones")
        .select("position")
        .eq("track_id", trackId)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (positionError) throw positionError;

      const nextPosition = Number(lastMilestone?.position ?? 0) + 1;

      const { data, error: insertError } = await admin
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

      if (!insertError && data) {
        milestone = data;
        break;
      }

      if (insertError?.code === "23505" && attempt < 2) {
        continue;
      }

      throw new AppError(500, "milestone_create_failed", "Could not create the milestone.");
    }

    if (!milestone) {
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
    const trackId = getParam(req.params.trackId);

    const { milestoneIds } = req.body as {
      milestoneIds: string[];
    };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to reorder milestones.");
    }

    await assertCanManageTrack(trackId, memberId, req.role, "reorder milestones");

    const { data: milestones, error: milestonesError } = await admin
      .from("milestones")
      .select("id")
      .eq("track_id", trackId);

    if (milestonesError) throw milestonesError;

    const existingIds = new Set((milestones ?? []).map((item) => item.id));

    if (
      existingIds.size !== milestoneIds.length ||
      new Set(milestoneIds).size !== milestoneIds.length ||
      milestoneIds.some((id) => !existingIds.has(id))
    ) {
      throw new AppError(
        422,
        "invalid_milestone_order",
        "Provide every milestone in this track exactly once.",
      );
    }

    for (const [index, id] of milestoneIds.entries()) {
      const { error: tempError } = await admin
        .from("milestones")
        .update({ position: -(index + 1) })
        .eq("id", id)
        .eq("track_id", trackId);

      if (tempError) {
        throw new AppError(500, "milestone_reorder_failed", "Could not reorder milestones.");
      }
    }

    for (const [index, id] of milestoneIds.entries()) {
      const { error: updateError } = await admin
        .from("milestones")
        .update({ position: index + 1 })
        .eq("id", id)
        .eq("track_id", trackId);

      if (updateError) {
        throw new AppError(500, "milestone_reorder_failed", "Could not reorder milestones.");
      }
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
    const trackId = getParam(req.params.trackId);
    const milestoneId = getParam(req.params.milestoneId);
    const { title } = req.body as { title: string };

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to rename a milestone.");
    }

    await assertCanManageTrack(trackId, memberId, req.role, "rename milestones");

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
  const trackId = getParam(req.params.trackId);
  const milestoneId = getParam(req.params.milestoneId);

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to delete a milestone.");
  }

  await assertCanManageTrack(trackId, memberId, req.role, "delete milestones");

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

  const { data: projects, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("milestone_id", milestoneId)
    .limit(1);

  if (projectError) throw projectError;

  if (projects && projects.length > 0) {
    throw new AppError(
      409,
      "milestone_has_project",
      "Cannot delete a milestone that has a project brief.",
    );
  }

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

// ============================================================================
// PUBLISH TRACK
// ============================================================================

tracksRouter.post("/:trackId/publish", requireMember, async (req, res) => {
  const memberId = req.member?.id;
  const trackId = getParam(req.params.trackId);

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to publish a track.");
  }

  if (req.role !== "mentor" && req.role !== "admin") {
    throw new AppError(403, "forbidden", "Only mentors can publish tracks.");
  }

  const { data: track, error } = await admin.rpc("publish_track", {
    p_track: trackId,
    p_actor: memberId,
  });

  if (error) {
    if (error.code === "P0002") {
      throw new AppError(404, "track_not_found", "Track not found.");
    }

    if (error.code === "42501") {
      throw new AppError(403, "forbidden", "You cannot publish this track.");
    }

    if (error.code === "55000") {
      throw new AppError(409, "track_not_draft", "Only draft tracks can be published.");
    }

    if (error.code === "22023") {
      throw new AppError(422, "track_not_ready", error.message);
    }

    if (error.code === "22P02") {
      throw new AppError(422, "invalid_track_id", "Provide a valid track ID.");
    }

    throw new AppError(500, "track_publish_failed", "Could not publish the track.");
  }

  if (!track) {
    throw new AppError(500, "track_publish_failed", "The track was not returned.");
  }

  res.status(200).json({
    message: "Track published successfully.",
    track,
  });
});
