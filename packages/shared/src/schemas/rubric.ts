import { z } from "zod";

// Percentages are stored as PostgreSQL numeric. Limit input to hundredths.
export const RubricWeightSchema = z
  .number()
  .positive("Weight must be greater than zero.")
  .max(100, "Weight cannot exceed 100.")
  .refine((weight) => Math.abs(weight * 100 - Math.round(weight * 100)) < 1e-8, {
    message: "Use at most two decimal places.",
  })
  .transform((weight) => Math.round(weight * 100) / 100)
  .refine((weight) => weight > 0, "Weight must be at least 0.01.");

export const RubricCriterionSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Enter a criterion name.").max(120),
  weight: RubricWeightSchema,
});

export const SaveRubricSchema = z.object({ criteria: z.array(RubricCriterionSchema) }).refine(
  ({ criteria }) => {
    const ids = criteria.flatMap((criterion) => (criterion.id ? [criterion.id] : []));
    return new Set(ids).size === ids.length;
  },
  { message: "A criterion cannot appear more than once.", path: ["criteria"] },
);

export type SaveRubricInput = z.infer<typeof SaveRubricSchema>;
export interface RubricCriterion {
  id: string;
  name: string;
  weight: number;
  position: number;
}

export interface ProjectRubric {
  projectId: string;
  totalWeight: number;
  isComplete: boolean;
  canEdit: boolean;
  criteria: RubricCriterion[];
}
