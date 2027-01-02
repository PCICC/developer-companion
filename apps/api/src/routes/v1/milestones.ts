import { Router, type Request } from "express";

import {
  CompleteMilestoneParamsSchema,
  type MilestoneItem,
  type MilestoneProgressStatus,
  type TrackMilestones,
} from "@pcic/shared";

import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireActiveMember } from "../../middleware/requireActiveMember";
import { requireMember } from "../../middleware/requireMember";

export const milestonesRouter: Router = Router();

// All milestone endpoints require an authenticated, active member.
milestonesRouter.use(requireMember, requireActiveMember);

interface DomainRow {
  id: string;
  slug: string;
  name: string;
}

interface TrackRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  domain_id: string;
  domains: DomainRow | DomainRow[] | null;
}

interface MilestoneRow {
  id: string;
  track_id: string;
  position: number;
  title: string;
  description: string | null;
  objectives: string[] | null;
  estimated_hours: number | null;
  xp_value: number;
}

interface ProgressRow {
  milestone_id: string;
  status: MilestoneProgressStatus;
  completed_at: string | null;
}

interface EnrollmentRow {
  track_id: string;
  status: "active" | "withdrawn" | "completed";
}

function getMemberId(req: Request): string {
  const memberId = req.member?.id;
  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }
  return memberId;
}

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * GET /api/v1/milestones
 * Lists published tracks, their ordered milestones, and the caller's progress.
 */
milestonesRouter.get("/", async (req, res) => {
  const memberId = getMemberId(req);

  const [tracksRes, milestonesRes, progressRes, enrollmentsRes, primaryDomainRes, xpRes] =
    await Promise.all([
      admin
        .from("tracks")
        .select("id, slug, title, summary, difficulty, domain_id, domains(id, slug, name)")
        .eq("status", "published")
        .order("title", { ascending: true }),
      admin
        .from("milestones")
        .select("id, track_id, position, title, description, objectives, estimated_hours, xp_value")
        .order("position", { ascending: true }),
      admin
        .from("milestone_progress")
        .select("milestone_id, status, completed_at")
        .eq("member_id", memberId),
      admin.from("enrollments").select("track_id, status").eq("member_id", memberId),
      admin
        .from("member_domains")
        .select("domain_id")
        .eq("member_id", memberId)
        .eq("is_primary", true)
        .maybeSingle(),
      admin.from("member_xp").select("total_xp").eq("member_id", memberId),
    ]);

  if (tracksRes.error) {
    throw new AppError(500, "milestones_load_failed", "Could not load learning tracks.");
  }
  if (milestonesRes.error) {
    throw new AppError(500, "milestones_load_failed", "Could not load milestones.");
  }
  if (progressRes.error || enrollmentsRes.error || primaryDomainRes.error || xpRes.error) {
    throw new AppError(500, "milestones_load_failed", "Could not load your milestone progress.");
  }

  const progressMap = new Map<string, ProgressRow>();
  for (const row of (progressRes.data ?? []) as ProgressRow[]) {
    progressMap.set(row.milestone_id, row);
  }

  const enrollmentMap = new Map<string, EnrollmentRow["status"]>();
  for (const row of (enrollmentsRes.data ?? []) as EnrollmentRow[]) {
    enrollmentMap.set(row.track_id, row.status);
  }

  const milestonesByTrack = new Map<string, MilestoneItem[]>();
  for (const m of (milestonesRes.data ?? []) as MilestoneRow[]) {
    const progress = progressMap.get(m.id);
    const item: MilestoneItem = {
      id: m.id,
      trackId: m.track_id,
      position: Number(m.position),
      title: m.title,
      description: m.description,
      objectives: m.objectives ?? [],
      estimatedHours: m.estimated_hours,
      xpValue: m.xp_value,
      status: progress?.status ?? "available",
      completedAt: progress?.completed_at ?? null,
    };
    const list = milestonesByTrack.get(m.track_id) ?? [];
    list.push(item);
    milestonesByTrack.set(m.track_id, list);
  }

  const primaryDomainId = primaryDomainRes.data?.domain_id ?? null;

  const formattedTracks: TrackMilestones[] = ((tracksRes.data ?? []) as TrackRow[])
    .map((track) => {
      const domain = unwrapRelation(track.domains);
      const trackMilestones = milestonesByTrack.get(track.id) ?? [];
      const completedCount = trackMilestones.filter((m) => m.status === "complete").length;
      return {
        id: track.id,
        slug: track.slug,
        title: track.title,
        summary: track.summary,
        difficulty: track.difficulty,
        domainId: track.domain_id,
        domainSlug: domain?.slug ?? "",
        domainName: domain?.name ?? "Track",
        isPrimaryDomain: primaryDomainId === track.domain_id,
        enrollmentStatus: enrollmentMap.get(track.id) ?? null,
        completedCount,
        totalCount: trackMilestones.length,
        milestones: trackMilestones,
      };
    })
    .sort((a, b) => Number(b.isPrimaryDomain) - Number(a.isPrimaryDomain));

  const completedCount = formattedTracks.reduce((sum, t) => sum + t.completedCount, 0);
  const totalCount = formattedTracks.reduce((sum, t) => sum + t.totalCount, 0);
  const totalXpEarned = ((xpRes.data ?? []) as { total_xp: number }[]).reduce(
    (sum, row) => sum + (row.total_xp ?? 0),
    0,
  );

  res.status(200).json({
    tracks: formattedTracks,
    summary: {
      completedCount,
      totalCount,
      totalXpEarned,
    },
  });
});

/**
 * POST /api/v1/milestones/:milestoneId/complete
 * Marks a published milestone complete for the signed-in active member,
 * updates track enrollment completion, and awards milestone XP once.
 */
milestonesRouter.post("/:milestoneId/complete", async (req, res) => {
  const memberId = getMemberId(req);

  const parsedParams = CompleteMilestoneParamsSchema.safeParse(req.params);
  if (!parsedParams.success) {
    throw new AppError(422, "validation_error", "Invalid milestone ID.");
  }
  const { milestoneId } = parsedParams.data;

  // Verify the milestone exists and belongs to a published track.
  const { data: milestone, error: milestoneError } = await admin
    .from("milestones")
    .select("id, track_id, title, xp_value, tracks!inner(id, domain_id, status)")
    .eq("id", milestoneId)
    .eq("tracks.status", "published")
    .maybeSingle();

  if (milestoneError) {
    throw new AppError(500, "milestone_lookup_failed", "Could not verify milestone.");
  }
  if (!milestone) {
    throw new AppError(404, "milestone_not_found", "Milestone not found.");
  }

  const track = unwrapRelation(
    milestone.tracks as
      | { id: string; domain_id: string; status: string }
      | { id: string; domain_id: string; status: string }[]
      | null,
  );

  if (!track) {
    throw new AppError(404, "milestone_not_found", "Milestone track not found.");
  }

  // Check existing progress for idempotency or locked guard.
  const { data: existingProgress, error: existingError } = await admin
    .from("milestone_progress")
    .select("milestone_id, status, completed_at")
    .eq("member_id", memberId)
    .eq("milestone_id", milestoneId)
    .maybeSingle();

  if (existingError) {
    throw new AppError(500, "progress_lookup_failed", "Could not check milestone progress.");
  }

  if (existingProgress?.status === "locked") {
    throw new AppError(
      409,
      "milestone_locked",
      "This milestone is locked. Complete earlier milestones first.",
    );
  }

  if (existingProgress?.status === "complete") {
    const { data: enrollment } = await admin
      .from("enrollments")
      .select("status")
      .eq("member_id", memberId)
      .eq("track_id", track.id)
      .maybeSingle();

    res.status(200).json({
      alreadyCompleted: true,
      xpAwarded: 0,
      trackCompleted: enrollment?.status === "completed",
      milestoneProgress: {
        milestoneId,
        status: "complete",
        completedAt: existingProgress.completed_at,
      },
    });
    return;
  }

  const now = new Date().toISOString();

  // Record milestone completion.
  const { data: savedProgress, error: progressError } = await admin
    .from("milestone_progress")
    .upsert(
      {
        member_id: memberId,
        milestone_id: milestoneId,
        status: "complete",
        completed_at: now,
      },
      { onConflict: "member_id,milestone_id" },
    )
    .select("milestone_id, status, completed_at")
    .single();

  if (progressError || !savedProgress) {
    throw new AppError(500, "milestone_complete_failed", "Could not mark milestone complete.");
  }

  // Ensure the member has an enrollment row for this track and check track completion.
  const { error: enrollError } = await admin.from("enrollments").upsert(
    {
      member_id: memberId,
      track_id: track.id,
      status: "active",
    },
    { onConflict: "member_id,track_id", ignoreDuplicates: true },
  );

  if (enrollError) {
    throw new AppError(500, "enrollment_update_failed", "Could not update track enrollment.");
  }

  const [trackMilestonesRes, trackProgressRes] = await Promise.all([
    admin.from("milestones").select("id").eq("track_id", track.id),
    admin
      .from("milestone_progress")
      .select("milestone_id, status")
      .eq("member_id", memberId)
      .eq("status", "complete"),
  ]);

  let trackCompleted = false;
  if (!trackMilestonesRes.error && !trackProgressRes.error) {
    const completedIds = new Set(
      (trackProgressRes.data ?? []).map((row) => row.milestone_id as string),
    );
    const trackMilestoneIds = (trackMilestonesRes.data ?? []).map((row) => row.id as string);
    trackCompleted =
      trackMilestoneIds.length > 0 && trackMilestoneIds.every((id) => completedIds.has(id));

    if (trackCompleted) {
      await admin
        .from("enrollments")
        .update({ status: "completed", completed_at: now })
        .eq("member_id", memberId)
        .eq("track_id", track.id)
        .neq("status", "completed");
    }
  }

  // Award milestone XP at most once (unique constraint on member_id, source_type, source_id).
  let xpAwarded = 0;
  if (milestone.xp_value > 0) {
    const { data: xpRows, error: xpError } = await admin
      .from("xp_ledger")
      .upsert(
        {
          member_id: memberId,
          domain_id: track.domain_id,
          source_type: "milestone",
          source_id: milestoneId,
          amount: milestone.xp_value,
          reason: `Completed milestone: ${milestone.title}`,
        },
        { onConflict: "member_id,source_type,source_id", ignoreDuplicates: true },
      )
      .select("id");

    if (xpError) {
      throw new AppError(500, "xp_award_failed", "Milestone saved, but XP could not be awarded.");
    }
    if (xpRows && xpRows.length > 0) {
      xpAwarded = milestone.xp_value;
    }
  }

  // Create an in-app notification (best-effort, deduped).
  await admin.from("notifications").upsert(
    {
      member_id: memberId,
      event_type: "milestone.completed",
      title: `Completed ${milestone.title}`,
      body:
        xpAwarded > 0
          ? `You marked "${milestone.title}" complete and earned ${String(xpAwarded)} XP.`
          : `You marked "${milestone.title}" complete.`,
      link: "/milestones",
      dedupe_key: `milestone.completed:${milestoneId}`,
    },
    { onConflict: "member_id,dedupe_key", ignoreDuplicates: true },
  );

  res.status(200).json({
    alreadyCompleted: false,
    xpAwarded,
    trackCompleted,
    milestoneProgress: {
      milestoneId: savedProgress.milestone_id,
      status: savedProgress.status,
      completedAt: savedProgress.completed_at,
    },
  });
});
