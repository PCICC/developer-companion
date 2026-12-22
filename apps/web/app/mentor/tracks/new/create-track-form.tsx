"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppShell,
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@pcic/ui";
import { TrackDifficultySchema, type TrackDifficulty } from "@pcic/shared";

import { apiRequest } from "@/lib/api";

export function CreateTrackForm({
  domainId,
  domainName,
}: {
  domainId: string;
  domainName: string;
}) {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<TrackDifficulty>("beginner");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    try {
      await apiRequest("/tracks", {
        method: "POST",
        body: JSON.stringify({
          title: formData.get("title"),
          domainId,
          summary: formData.get("summary"),
          difficulty,
        }),
      });
      router.push("/mentor/tracks");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not create the track.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell role="mentor" pathname="/mentor/tracks/new" domain={domainName}>
      <div className="mx-auto max-w-3xl space-y-7">
        <PageHeader
          eyebrow="MENTOR STUDIO"
          title="Create track"
          description="Start with the learning goal and difficulty. New tracks are saved as drafts."
        />
        <Card>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-5">
              <label className="block text-sm font-semibold" htmlFor="track-title">
                Title
                <Input
                  id="track-title"
                  name="title"
                  required
                  minLength={1}
                  maxLength={120}
                  autoComplete="off"
                  placeholder="e.g. Foundations of web development"
                />
              </label>

              <label className="block text-sm font-semibold" htmlFor="track-domain">
                Domain
                <Input id="track-domain" value={domainName} readOnly aria-readonly="true" />
                <input type="hidden" name="domainId" value={domainId} />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Your tracks can only be created in your mentor domain.
                </span>
              </label>

              <label className="block text-sm font-semibold" htmlFor="track-summary">
                Summary
                <Textarea
                  id="track-summary"
                  name="summary"
                  required
                  minLength={1}
                  maxLength={2000}
                  placeholder="Describe what learners will be able to do."
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Up to 2,000 characters.
                </span>
              </label>

              <div>
                <label className="block text-sm font-semibold" htmlFor="track-difficulty">
                  Difficulty
                </label>
                <Select
                  value={difficulty}
                  onValueChange={(value) => {
                    const parsed = TrackDifficultySchema.safeParse(value);
                    if (parsed.success) setDifficulty(parsed.data);
                  }}
                >
                  <SelectTrigger id="track-difficulty" aria-label="Difficulty">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Link
                  href="/mentor/tracks"
                  className="inline-flex min-h-11 items-center justify-center rounded-[12px] border border-border px-5 py-2 text-sm font-semibold transition-colors hover:bg-secondary"
                >
                  Cancel
                </Link>
                <Button type="submit" disabled={loading}>
                  {loading ? "Creating..." : "Create draft"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
