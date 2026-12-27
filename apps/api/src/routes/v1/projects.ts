import { Router } from "express";
import { SaveProjectBriefSchema } from "@pcic/shared";
import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";

export const projectsRouter: Router = Router();

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

async function getMilestoneTrack(milestoneId: string) {
  const { data: milestone, error } = await admin
    .from("milestones")
    .select("id,track_id")
    .eq("id", milestoneId)
    .maybeSingle();

  if (error) throw error;

  if (!milestone) {
    throw new AppError(404, "milestone_not_found", "Milestone not found.");
  }

  const { data: track, error: trackError } = await admin
    .from("tracks")
    .select("id,domain_id,status")
    .eq("id", milestone.track_id)
    .maybeSingle();

  if (trackError) throw trackError;

  if (!track) {
    throw new AppError(404, "track_not_found", "Track not found.");
  }

  return { milestone, track };
}

async function assertCanManageProject(
  milestoneId: string,
  memberId: string,
  role: string | undefined,
) {
  const { milestone, track } = await getMilestoneTrack(milestoneId);

  if (role === "admin") return { milestone, track };

  if (role !== "mentor") {
    throw new AppError(403, "forbidden", "Only mentors can edit project briefs.");
  }

  const { data: membership, error } = await admin
    .from("member_domains")
    .select("domain_id")
    .eq("member_id", memberId)
    .eq("domain_id", track.domain_id)
    .eq("role", "mentor")
    .maybeSingle();

  if (error) throw error;

  if (!membership) {
    throw new AppError(403, "forbidden", "You cannot manage this project's milestone.");
  }

  return { milestone, track };
}

// GET PROJECT BRIEF
projectsRouter.get("/milestones/:milestoneId/project", requireMember, async (req, res) => {
  const milestoneId = getParam(req.params.milestoneId);
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to view this project.");
  }

  const { track } = await getMilestoneTrack(milestoneId);

  if (req.role === "admin") {
    // Administrators can preview any project.
  } else if (req.role === "mentor") {
    await assertCanManageProject(milestoneId, memberId, req.role);
  } else if (track.status !== "published") {
    throw new AppError(404, "project_not_found", "Project not found.");
  }

  const { data: project, error } = await admin
    .from("projects")
    .select("id,milestone_id,title,problem_statement,deliverables,estimated_hours")
    .eq("milestone_id", milestoneId)
    .maybeSingle();

  if (error) throw error;

  res.json({ project: project ?? null });
});

// SAVE PROJECT BRIEF
projectsRouter.put(
  "/milestones/:milestoneId/project",
  requireMember,
  validateBody(SaveProjectBriefSchema),
  async (req, res) => {
    const milestoneId = getParam(req.params.milestoneId);
    const memberId = req.member?.id;

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Sign in to save this project.");
    }

    await assertCanManageProject(milestoneId, memberId, req.role);

    const { title, problemStatement, deliverables, estimatedHours } = req.body as {
      title: string;
      problemStatement: string;
      deliverables: string[];
      estimatedHours: number | null;
    };

    const { data: project, error } = await admin
      .from("projects")
      .upsert(
        {
          milestone_id: milestoneId,
          title,
          problem_statement: problemStatement,
          deliverables,
          estimated_hours: estimatedHours,
        },
        { onConflict: "milestone_id" },
      )
      .select("id,milestone_id,title,problem_statement,deliverables,estimated_hours")
      .single();

    if (error) throw error;

    res.json({ project });
  },
);
