import { describe, expect, it, vi } from "vitest";
import { SaveRubricSchema } from "@pcic/shared";

vi.mock("../lib/supabase", () => ({ admin: {} }));
import { calculateRubricReadiness } from "./rubric";

const criterion = (weight: number, position = 1) => ({
  id: `10000000-0000-4000-8000-${String(position).padStart(12, "0")}`,
  name: "Quality",
  weight,
  position,
});

describe("rubric readiness", () => {
  it("uses exact hundredths for valid percentages", () => {
    expect(
      calculateRubricReadiness([criterion(33.33), criterion(33.33, 2), criterion(33.34, 3)]),
    ).toEqual({ totalWeight: 100, isComplete: true });
  });

  it.each([99, 101])("rejects a total of %s", (total) => {
    expect(calculateRubricReadiness([criterion(50), criterion(total - 50, 2)]).isComplete).toBe(
      false,
    );
  });

  it("rejects empty and invalid saved criteria", () => {
    expect(calculateRubricReadiness([]).isComplete).toBe(false);
    expect(calculateRubricReadiness([{ ...criterion(100), name: " " }]).isComplete).toBe(false);
    expect(calculateRubricReadiness([criterion(100.001)]).isComplete).toBe(false);
  });
});

describe("rubric input", () => {
  it("accepts incomplete drafts and discards client readiness flags", () => {
    expect(
      SaveRubricSchema.parse({ criteria: [{ name: " Design ", weight: 25 }], isComplete: true }),
    ).toEqual({ criteria: [{ name: "Design", weight: 25 }] });
  });

  it.each([0, -1, 101, 1.001, NaN])("rejects invalid weight %s", (weight) => {
    expect(SaveRubricSchema.safeParse({ criteria: [{ name: "Design", weight }] }).success).toBe(
      false,
    );
  });

  it("rejects duplicate IDs and missing names", () => {
    expect(SaveRubricSchema.safeParse({ criteria: [criterion(50), criterion(50)] }).success).toBe(
      false,
    );
    expect(SaveRubricSchema.safeParse({ criteria: [{ name: "", weight: 100 }] }).success).toBe(
      false,
    );
  });
});
