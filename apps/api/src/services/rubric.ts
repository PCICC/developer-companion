import {
  RubricCriterionSchema,
  type ProjectRubric,
  type RubricCriterion,
  type SaveRubricInput,
} from "@pcic/shared";
import { admin } from "../lib/supabase";
import { AppError } from "../middleware/error";

export interface RubricActor {
  id: string;
  role: "member" | "mentor" | "admin";
  domains: { id: string; role: "member" | "mentor" }[];
}

export function calculateRubricReadiness(criteria: RubricCriterion[]) {
  const valid = criteria.every((criterion) => RubricCriterionSchema.safeParse(criterion).success);
  // Sum integer hundredths to avoid floating-point equality errors.
  const cents = criteria.reduce((sum, criterion) => sum + Math.round(criterion.weight * 100), 0);
  return {
    totalWeight: cents / 100,
    isComplete: criteria.length > 0 && valid && cents === 10000,
  };
}

async function assertCanManageProject(projectId: string, actor: RubricActor) {
  if (actor.role !== "mentor" && actor.role !== "admin") {
    throw new AppError(403, "forbidden", "Only mentors can manage rubrics.");
  }
  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id,milestone_id")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError) throw projectError;
  if (!project) throw new AppError(404, "project_not_found", "Project not found.");

  const { data: milestone, error: milestoneError } = await admin
    .from("milestones")
    .select("track_id")
    .eq("id", project.milestone_id)
    .maybeSingle();
  if (milestoneError) throw milestoneError;
  if (!milestone) throw new AppError(404, "project_not_found", "Project not found.");

  const { data: track, error: trackError } = await admin
    .from("tracks")
    .select("created_by,domain_id,status")
    .eq("id", milestone.track_id)
    .maybeSingle();
  if (trackError) throw trackError;
  if (!track) throw new AppError(404, "project_not_found", "Project not found.");

  const inDomain = actor.domains.some(
    (domain) => domain.id === track.domain_id && domain.role === "mentor",
  );
  if (actor.role !== "admin" && (track.created_by !== actor.id || !inDomain)) {
    throw new AppError(403, "forbidden", "You cannot manage this project's rubric.");
  }
  return track.status === "draft";
}

async function loadCriteria(projectId: string): Promise<RubricCriterion[]> {
  const { data, error } = await admin
    .from("rubric_criteria")
    .select("id,name,weight,position")
    .eq("project_id", projectId)
    .order("position");
  if (error) throw error;
  return (data ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    weight: Number(item.weight),
    position: item.position,
  }));
}

// Internal publishing contract. Call after the publisher's own authorization
// and under its publication lock when committing a track.
export async function getProjectRubricReadiness(projectId: string) {
  return calculateRubricReadiness(await loadCriteria(projectId));
}

export async function getProjectRubric(
  projectId: string,
  actor: RubricActor,
): Promise<ProjectRubric> {
  const canEdit = await assertCanManageProject(projectId, actor);
  const criteria = await loadCriteria(projectId);
  return { projectId, canEdit, criteria, ...calculateRubricReadiness(criteria) };
}

export async function saveProjectRubric(
  projectId: string,
  actor: RubricActor,
  input: SaveRubricInput,
): Promise<ProjectRubric> {
  const canEdit = await assertCanManageProject(projectId, actor);
  if (!canEdit)
    throw new AppError(409, "track_not_draft", "Only draft track rubrics can be edited.");
  const { error } = await admin.rpc("save_project_rubric", {
    p_project: projectId,
    p_actor: actor.id,
    p_criteria: input.criteria,
  });
  if (error) {
    if (error.code === "42501")
      throw new AppError(403, "forbidden", "You cannot manage this rubric.");
    if (error.code === "P0002") throw new AppError(404, "project_not_found", "Project not found.");
    if (error.code === "55000")
      throw new AppError(409, "track_not_draft", "Only draft track rubrics can be edited.");
    if (error.code === "23503")
      throw new AppError(
        409,
        "criterion_in_use",
        "A criterion used in a review cannot be removed.",
      );
    if (error.code === "22023" || error.code === "22P02") {
      throw new AppError(
        422,
        "invalid_criterion",
        "A criterion is invalid or no longer belongs to this project.",
      );
    }
    throw new AppError(500, "rubric_save_failed", "Could not save the rubric.");
  }
  return getProjectRubric(projectId, actor);
}
