import { Router } from "express";

import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";

export const tracksRouter: Router = Router();

// Get published learning tracks for the logged-in member.
tracksRouter.get("/", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  // Confirm that the member's account is active.
  const { data: member, error: memberError } = await admin
    .from("members")
    .select("status")
    .eq("id", memberId)
    .maybeSingle();

  if (memberError) {
    throw new AppError(500, "member_check_failed", "Could not verify your account.");
  }

  if (!member || member.status !== "active") {
    throw new AppError(403, "inactive_member", "Only active members can browse tracks.");
  }

  // Retrieve published tracks and their associated domains.
  const { data, error } = await admin
    .from("tracks")
    .select(
      `
      id,
      slug,
      title,
      summary,
      difficulty,
      estimated_weeks,
      domains (
        slug,
        name
      )
    `,
    )
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError(500, "tracks_load_failed", "Could not load learning tracks.");
  }

  const tracks = data.map((track) => ({
    id: track.id,
    slug: track.slug,
    title: track.title,
    summary: track.summary,
    difficulty: track.difficulty,
    estimatedWeeks: track.estimated_weeks,
    domain: track.domains,
  }));

  res.status(200).json({ tracks });
});

// Get the logged-in member's track enrollments.
tracksRouter.get("/enrollments", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const { data, error } = await admin
    .from("enrollments")
    .select("id, track_id, status, enrolled_at, completed_at")
    .eq("member_id", memberId)
    .order("enrolled_at", { ascending: false });

  if (error) {
    throw new AppError(500, "enrollments_load_failed", "Could not load your enrollments.");
  }

  const enrollments = data.map((row) => ({
    id: row.id,
    trackId: row.track_id,
    status: row.status,
    enrolledAt: row.enrolled_at,
    completedAt: row.completed_at,
  }));

  res.status(200).json({ enrollments });
});

// Enrol the logged-in active member in a published track (max 2 active tracks).
tracksRouter.post("/:trackId/enrol", requireMember, async (req, res) => {
  const memberId = req.member?.id;
  const { trackId } = req.params;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const { data: member, error: memberError } = await admin
    .from("members")
    .select("status")
    .eq("id", memberId)
    .maybeSingle();

  if (memberError) {
    throw new AppError(500, "member_check_failed", "Could not verify your account.");
  }

  if (!member || member.status !== "active") {
    throw new AppError(403, "inactive_member", "Only active members can enrol in tracks.");
  }

  const { data: track, error: trackError } = await admin
    .from("tracks")
    .select("id, status")
    .eq("id", trackId)
    .maybeSingle();

  if (trackError) {
    throw new AppError(500, "track_lookup_failed", "Could not look up the track.");
  }

  if (!track || track.status !== "published") {
    throw new AppError(404, "track_not_found", "Published track not found.");
  }

  const { data: existing, error: existingError } = await admin
    .from("enrollments")
    .select("id, status")
    .eq("member_id", memberId)
    .eq("track_id", trackId)
    .maybeSingle();

  if (existingError) {
    throw new AppError(500, "enrollment_check_failed", "Could not check existing enrollment.");
  }

  if (existing?.status === "active") {
    throw new AppError(409, "already_enrolled", "You are already enrolled in this track.");
  }

  if (existing?.status === "completed") {
    throw new AppError(409, "already_completed", "You have already completed this track.");
  }

  const { count, error: countError } = await admin
    .from("enrollments")
    .select("id", { count: "exact", head: true })
    .eq("member_id", memberId)
    .eq("status", "active");

  if (countError) {
    throw new AppError(500, "enrollment_count_failed", "Could not check active track limit.");
  }

  if ((count ?? 0) >= 2) {
    throw new AppError(
      409,
      "max_active_tracks_reached",
      "You can only be enrolled in up to 2 active tracks at a time.",
    );
  }

  const { data: saved, error: saveError } = existing
    ? await admin
        .from("enrollments")
        .update({ status: "active", enrolled_at: new Date().toISOString() })
        .eq("id", existing.id)
        .select("id, track_id, status, enrolled_at, completed_at")
        .single()
    : await admin
        .from("enrollments")
        .insert({ member_id: memberId, track_id: trackId, status: "active" })
        .select("id, track_id, status, enrolled_at, completed_at")
        .single();

  if (saveError || !saved) {
    throw new AppError(500, "enrol_failed", "Could not enrol in track.");
  }

  res.status(201).json({
    enrollment: {
      id: saved.id,
      trackId: saved.track_id,
      status: saved.status,
      enrolledAt: saved.enrolled_at,
      completedAt: saved.completed_at,
    },
  });
});
