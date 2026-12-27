import { Router } from "express";
import { RubricCriterionSchema, SaveRubricSchema } from "@pcic/shared";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";
import { getProjectRubric, saveProjectRubric, type RubricActor } from "../../services/rubric";

export const rubricsRouter: Router = Router();

function projectIdFrom(value: string | string[] | undefined): string {
  const id = Array.isArray(value) ? value[0] : value;
  if (!RubricCriterionSchema.shape.id.unwrap().safeParse(id).success) {
    throw new AppError(422, "validation_error", "Provide a valid project ID.");
  }
  return id as string;
}

function actorFrom(req: import("express").Request): RubricActor {
  if (!req.member || !req.role || !req.domains) {
    throw new AppError(401, "unauthenticated", "Sign in to manage rubrics.");
  }
  return { id: req.member.id, role: req.role, domains: req.domains };
}

rubricsRouter.get("/:projectId/rubric", requireMember, async (req, res) => {
  const rubric = await getProjectRubric(projectIdFrom(req.params.projectId), actorFrom(req));
  res.json(rubric);
});

rubricsRouter.put(
  "/:projectId/rubric",
  requireMember,
  validateBody(SaveRubricSchema),
  async (req, res) => {
    const rubric = await saveProjectRubric(
      projectIdFrom(req.params.projectId),
      actorFrom(req),
      SaveRubricSchema.parse(req.body),
    );
    res.json(rubric);
  },
);
