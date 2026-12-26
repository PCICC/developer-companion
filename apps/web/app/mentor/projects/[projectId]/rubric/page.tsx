"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { SaveRubricSchema, type ProjectRubric } from "@pcic/shared";
import { useAuth } from "@/lib/auth/auth-context";

interface CriterionRow {
  key: string;
  id?: string;
  name: string;
  weight: string;
}

function rowsFrom(rubric: ProjectRubric): CriterionRow[] {
  return rubric.criteria.map((criterion) => ({
    key: criterion.id,
    id: criterion.id,
    name: criterion.name,
    weight: String(criterion.weight),
  }));
}

export default function MentorRubricPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { session, loading, name, isAuthenticated, signOut } = useAuth();
  const token = session?.access_token;
  const [rows, setRows] = useState<CriterionRow[]>([]);
  const [rubric, setRubric] = useState<ProjectRubric | null>(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const endpoint = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/projects/${encodeURIComponent(projectId)}/rubric`;

  useEffect(() => {
    if (loading) return;
    if (!token) {
      router.replace("/login");
      return;
    }
    const controller = new AbortController();
    setBusy(true);
    setRubric(null);
    setError("");
    setNotice("");
    setFieldErrors({});
    async function load() {
      try {
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = (await response.json()) as ProjectRubric & { message?: string };
        if (!response.ok) throw new Error(data.message ?? "Could not load the rubric.");
        setRubric(data);
        setRows(rowsFrom(data));
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Could not load the rubric.");
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [endpoint, loading, router, token]);

  function updateRow(key: string, field: "name" | "weight", value: string) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    setNotice("");
    setFieldErrors({});
  }

  function moveRow(index: number, direction: number) {
    setRows((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const sourceRow = next[index];
      const targetRow = next[target];
      if (!sourceRow || !targetRow) return current;
      next[index] = targetRow;
      next[target] = sourceRow;
      return next;
    });
    setNotice("");
    setFieldErrors({});
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !rubric?.canEdit) return;
    setError("");
    setNotice("");
    setFieldErrors({});
    const parsed = SaveRubricSchema.safeParse({
      criteria: rows.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        name: row.name,
        weight: row.weight.trim() === "" ? NaN : Number(row.weight),
      })),
    });
    if (!parsed.success) {
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
        ),
      );
      setError("Check the criterion fields before saving.");
      return;
    }
    const removed = rubric.criteria.some(
      (criterion) => !rows.some((row) => row.id === criterion.id),
    );
    if (removed && !window.confirm("Save these changes and remove the deleted criteria?")) return;
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json()) as ProjectRubric & {
        message?: string;
        fieldErrors?: Record<string, string[]>;
      };
      if (!response.ok) {
        if (data.fieldErrors) {
          setFieldErrors(
            Object.fromEntries(
              Object.entries(data.fieldErrors).map(([key, messages]) => [key, messages.join(" ")]),
            ),
          );
        }
        throw new Error(data.message ?? "Could not save the rubric.");
      }
      setRubric(data);
      setRows(rowsFrom(data));
      setNotice("Rubric saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the rubric.");
    } finally {
      setSaving(false);
    }
  }

  const total = rows.reduce((sum, row) => {
    const weight = Number(row.weight);
    return sum + (Number.isFinite(weight) ? weight : 0);
  }, 0);
  const roundedTotal = Math.round(total * 100) / 100;
  const disabled = saving || !rubric?.canEdit;

  return (
    <AppShell
      name={name}
      role="mentor"
      pathname="/mentor/tracks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Mentor workspace"
          title="Project rubric"
          description="Define the criteria and percentage weights for this project."
        />
        {busy || loading ? <p role="status">Loading rubric…</p> : null}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm">
            {notice}
          </p>
        )}
        {!busy && rubric && (
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-6">
              {!rubric.canEdit && <p>This track is read-only because it is not a draft.</p>}
              <form onSubmit={save} noValidate className="space-y-4">
                <fieldset disabled={disabled} className="space-y-4">
                  <legend className="font-semibold">Criteria</legend>
                  {rows.length === 0 && (
                    <p className="text-sm text-muted-foreground">No criteria yet.</p>
                  )}
                  {rows.map((row, index) => (
                    <div key={row.key} className="space-y-3 rounded-lg border border-border p-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm">
                          Criterion {index + 1} name
                          <input
                            className="rounded border border-border bg-background p-2"
                            value={row.name}
                            maxLength={120}
                            onChange={(event) => updateRow(row.key, "name", event.target.value)}
                            aria-invalid={!!fieldErrors[`criteria.${index}.name`]}
                          />
                          {fieldErrors[`criteria.${index}.name`] && (
                            <span className="text-destructive">
                              {fieldErrors[`criteria.${index}.name`]}
                            </span>
                          )}
                        </label>
                        <label className="grid gap-1 text-sm">
                          Weight (%)
                          <input
                            className="rounded border border-border bg-background p-2"
                            type="number"
                            min="0.01"
                            max="100"
                            step="0.01"
                            value={row.weight}
                            onChange={(event) => updateRow(row.key, "weight", event.target.value)}
                            aria-invalid={!!fieldErrors[`criteria.${index}.weight`]}
                          />
                          {fieldErrors[`criteria.${index}.weight`] && (
                            <span className="text-destructive">
                              {fieldErrors[`criteria.${index}.weight`]}
                            </span>
                          )}
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveRow(index, -1)}
                        >
                          Move up
                        </Button>
                        <Button
                          type="button"
                          disabled={index === rows.length - 1}
                          onClick={() => moveRow(index, 1)}
                        >
                          Move down
                        </Button>
                        <Button
                          type="button"
                          onClick={() => {
                            setRows((current) => current.filter((item) => item.key !== row.key));
                            setNotice("");
                            setFieldErrors({});
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    onClick={() => {
                      setRows((current) => [
                        ...current,
                        { key: crypto.randomUUID(), name: "", weight: "" },
                      ]);
                      setNotice("");
                    }}
                  >
                    Add criterion
                  </Button>
                </fieldset>
                <p aria-live="polite" className="text-sm">
                  Total weight {roundedTotal}% ·{" "}
                  {roundedTotal === 100
                    ? "Total meets the publishing requirement."
                    : roundedTotal < 100
                      ? `${Math.round((100 - roundedTotal) * 100) / 100}% remaining.`
                      : `${Math.round((roundedTotal - 100) * 100) / 100}% over the limit.`}
                </p>
                {rubric.canEdit && (
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save rubric"}
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
