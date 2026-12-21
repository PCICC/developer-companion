"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

const tracks = [
  {
    id: 1,
    code: "01",
    title: "Code Crafters",
    focus: "Software & Systems",
    description:
      "Build core programming fluency, algorithmic problem-solving, and practical software applications.",
    skills: ["Programming", "Problem Solving", "Software Dev"],
  },
  {
    id: 2,
    code: "02",
    title: "Data Science",
    focus: "Analytics & Modeling",
    description:
      "Work with structured datasets, uncover patterns with statistics, and build clear analytical workflows.",
    skills: ["Data Analysis", "Statistics", "Visualization"],
  },
  {
    id: 3,
    code: "03",
    title: "Cyber Security",
    focus: "Defense & Networks",
    description:
      "Understand system vulnerabilities, network fundamentals, and practical security defenses.",
    skills: ["Security Basics", "Networking", "Threat Defense"],
  },
];

const STORAGE_KEY = "pcic-selected-domain";

export default function TracksPage() {
  const { name, role, isAuthenticated, signOut } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string>("Code Crafters");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedDomain = window.localStorage.getItem(STORAGE_KEY);
      if (savedDomain && tracks.some((track) => track.title === savedDomain)) {
        setSelectedDomain(savedDomain);
      }
    } catch {
      // Storage unavailable
    }
    setLoaded(true);
  }, []);

  const filteredTracks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tracks;

    return tracks.filter(
      (track) =>
        track.title.toLowerCase().includes(query) ||
        track.focus.toLowerCase().includes(query) ||
        track.description.toLowerCase().includes(query) ||
        track.skills.some((skill) => skill.toLowerCase().includes(query)),
    );
  }, [search]);

  function chooseDomain(domain: string) {
    if (domain === selectedDomain) return;

    try {
      window.localStorage.setItem(STORAGE_KEY, domain);
    } catch {
      // Storage unavailable
    }
    setSelectedDomain(domain);
  }

  return (
    <AppShell
      name={name}
      role={role}
      domain={selectedDomain}
      pathname="/tracks"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Learning Tracks"
          title="Choose your domain"
          description="Your active domain shapes your tasks, milestones, and progress across the workspace."
        />

        <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
            <span>
              {filteredTracks.length} of {tracks.length} tracks
            </span>
            {loaded && (
              <>
                <span>·</span>
                <span>
                  Active:{" "}
                  <strong className="font-semibold text-foreground">{selectedDomain}</strong>
                </span>
              </>
            )}
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter tracks..."
            aria-label="Filter learning tracks"
            className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-56"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredTracks.map((track) => {
            const isSelected = loaded && selectedDomain === track.title;

            return (
              <Card
                key={track.id}
                className={`flex h-full flex-col transition-colors ${
                  isSelected
                    ? "border-primary bg-card shadow-xs"
                    : "bg-card/80 hover:border-foreground/25"
                }`}
              >
                <CardContent className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium tracking-wider text-muted-foreground">
                      {track.code} · {track.focus.toUpperCase()}
                    </span>
                    {isSelected && <Badge variant="attn">Active</Badge>}
                  </div>

                  <h2 className="mt-3 font-heading text-xl font-semibold tracking-tight">
                    {track.title}
                  </h2>

                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {track.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {track.skills.map((skill) => (
                      <span
                        key={skill}
                        className="whitespace-nowrap rounded-md bg-secondary/70 px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-4 mt-auto">
                    {isSelected ? (
                      <>
                        <span className="text-xs font-semibold text-primary">Selected domain</span>
                        <a
                          href="/work"
                          className="text-xs font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                        >
                          Go to tasks →
                        </a>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full"
                        variant={isSelected ? "outline" : "default"}
                        disabled={!loaded}
                        onClick={() => chooseDomain(track.title)}
                      >
                        Select {track.title}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {filteredTracks.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <h3 className="font-semibold">No matching tracks</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              No learning domain matched &ldquo;{search}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setSearch("")}
              className="mt-3 text-sm font-semibold text-primary hover:underline"
            >
              Clear filter
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
