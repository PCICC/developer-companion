"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import type { Track } from "@pcic/shared";

import { apiRequest } from "@/lib/api";

export function MyTracks({ domainName }: { domainName: string }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTracks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiRequest<{ tracks: Track[] }>("/tracks/mine");
      setTracks(response.tracks);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your tracks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTracks();
  }, [loadTracks]);

  return (
    <AppShell role="mentor" pathname="/mentor/tracks" domain={domainName}>
      <div className="space-y-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <PageHeader
            eyebrow="MENTOR STUDIO"
            title="My tracks"
            description={`Learning tracks in ${domainName}.`}
          />
          <Link
            href="/mentor/tracks/new"
            className="inline-flex min-h-11 items-center justify-center rounded-[12px] bg-solid px-5 py-2 text-sm font-semibold text-solid-foreground transition-opacity hover:opacity-90"
          >
            Create track
          </Link>
        </div>

        {loading && (
          <p role="status" className="text-sm text-muted-foreground">
            Loading your tracks...
          </p>
        )}

        {!loading && error && (
          <Card>
            <CardContent className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <Button variant="alt" onClick={() => void loadTracks()}>
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {!loading && !error && tracks.length === 0 && (
          <Card className="border-dashed text-center">
            <CardContent className="space-y-2 py-6">
              <h2 className="font-heading text-lg font-semibold">
                You haven&apos;t created a track yet
              </h2>
              <p className="text-sm text-muted-foreground">
                Create a draft to start shaping your curriculum.
              </p>
            </CardContent>
          </Card>
        )}

        {!loading && !error && tracks.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2">
            {tracks.map((track) => (
              <li key={track.id}>
                <Card className="h-full">
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h2 className="min-w-0 flex-1 font-heading text-lg font-semibold">
                        {track.title}
                      </h2>
                      <Badge variant={track.status === "published" ? "ok" : "wait"}>
                        {track.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {track.summary || "No summary provided."}
                    </p>
                    <p className="text-xs font-medium capitalize text-muted-foreground">
                      {track.difficulty}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
