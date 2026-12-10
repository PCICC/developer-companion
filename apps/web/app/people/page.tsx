"use client";

import { useMemo, useState } from "react";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

interface Person {
  id: string;
  name: string;
  role: "Mentor" | "Peer";
  track: "Code Crafters" | "Data Science" | "Cyber Security";
  focus: string;
  availability: string;
  bio: string;
}

const PEOPLE: Person[] = [
  {
    id: "p1",
    name: "Abel Tadesse",
    role: "Mentor",
    track: "Code Crafters",
    focus: "Full-Stack Web & System Design",
    availability: "Thu · 4:00 PM",
    bio: "Helps members structure frontend architecture, debug APIs, and review milestone submissions.",
  },
  {
    id: "p2",
    name: "Sara Mekonnen",
    role: "Mentor",
    track: "Data Science",
    focus: "Applied ML & Data Storytelling",
    availability: "Wed · 5:00 PM",
    bio: "Guides learners on exploratory analysis, feature engineering, and clear visual reporting.",
  },
  {
    id: "p3",
    name: "Robel Gebremedhin",
    role: "Mentor",
    track: "Cyber Security",
    focus: "Network Defense & AppSec",
    availability: "Fri · 3:30 PM",
    bio: "Supports members with threat modeling, Linux security fundamentals, and safe lab setups.",
  },
  {
    id: "p4",
    name: "Hanna Bekele",
    role: "Peer",
    track: "Code Crafters",
    focus: "Responsive UI & TypeScript",
    availability: "Open to pair",
    bio: "Currently building the responsive interface milestone and happy to review layout pull requests.",
  },
  {
    id: "p5",
    name: "Dawit Tadesse",
    role: "Peer",
    track: "Data Science",
    focus: "Python & Statistical Analysis",
    availability: "Study group · Sat",
    bio: "Working through dataset cleaning and visualization exercises with fellow Data Science members.",
  },
  {
    id: "p6",
    name: "Selamawit Girma",
    role: "Peer",
    track: "Cyber Security",
    focus: "Packet Analysis & Firewalls",
    availability: "Open to pair",
    bio: "Exploring network security assessments and sharing lab walkthrough notes with the track.",
  },
];

const SESSIONS = [
  {
    tag: "Live session",
    schedule: "Saturday · 2:00 PM",
    title: "Peer Learning & Code Review",
    description:
      "Bring a task you are currently working through, pair up with peers in your track, and unblock issues together.",
  },
  {
    tag: "Showcase",
    schedule: "Bi-weekly · Friday",
    title: "Member Project Showcase",
    description:
      "Demo completed track builds, explain design decisions, and get practical feedback from mentors.",
  },
];

const TRACK_FILTERS = ["Code Crafters", "Data Science", "Cyber Security"] as const;

export default function PeoplePage() {
  const { name, role, isAuthenticated, signOut } = useAuth();
  const [trackFilter, setTrackFilter] = useState<(typeof TRACK_FILTERS)[number]>("Code Crafters");
  const [roleFilter, setRoleFilter] = useState<"Mentor" | "Peer">("Mentor");
  const [connectedIds, setConnectedIds] = useState<Record<string, boolean>>({});

  const filteredPeople = useMemo(() => {
    return PEOPLE.filter((person) => {
      const matchesTrack = person.track === trackFilter;
      const matchesRole = person.role === roleFilter;
      return matchesTrack && matchesRole;
    });
  }, [trackFilter, roleFilter]);

  function toggleConnect(id: string) {
    setConnectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <AppShell
      name={name}
      role={role}
      pathname="/people"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-7">
        <PageHeader
          eyebrow="Club Network"
          title="Mentors & peers"
          description="Find track mentors for guidance, connect with fellow builders, and join upcoming club sessions."
        />

        <section className="space-y-5">
          <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {TRACK_FILTERS.map((track) => (
                <button
                  key={track}
                  type="button"
                  onClick={() => setTrackFilter(track)}
                  className={`inline-flex h-8 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition ${
                    trackFilter === track
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {track}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(["Mentor", "Peer"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRoleFilter(item)}
                  className={`inline-flex h-8 items-center whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition ${
                    roleFilter === item
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {`${item}s`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredPeople.map((person) => {
              const isConnected = !!connectedIds[person.id];

              return (
                <Card
                  key={person.id}
                  className="flex h-full flex-col border-border/80 hover:border-foreground/25"
                >
                  <CardContent className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={person.role === "Mentor" ? "attn" : "wait"}>
                        {person.role}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {person.track}
                      </span>
                    </div>

                    <h2 className="mt-3 font-heading text-base font-semibold leading-snug">
                      {person.name}
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-primary">{person.focus}</p>

                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {person.bio}
                    </p>

                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                        <div className="min-w-0 flex-1 text-xs">
                          <span className="block text-[11px] text-muted-foreground">
                            {person.role === "Mentor" ? "Office hours" : "Availability"}
                          </span>
                          <span className="whitespace-nowrap font-medium text-foreground">
                            {person.availability}
                          </span>
                        </div>

                        <Button
                          size="sm"
                          variant={isConnected ? "alt" : "default"}
                          className="h-7 shrink-0 whitespace-nowrap px-2.5 text-xs"
                          onClick={() => toggleConnect(person.id)}
                        >
                          {isConnected
                            ? person.role === "Mentor"
                              ? "Requested"
                              : "Connected"
                            : person.role === "Mentor"
                              ? "Request"
                              : "Connect"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredPeople.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <h3 className="font-semibold">No matching members</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Try switching the track or role filter above.
              </p>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="font-heading text-lg font-semibold">Upcoming club sessions</h2>
            <p className="text-sm text-muted-foreground">
              Recurring touchpoints to demo builds and collaborate with peers.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {SESSIONS.map((session) => (
              <Card key={session.title} className="border-border/80">
                <CardContent className="space-y-2.5 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="ok">{session.tag}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {session.schedule}
                    </span>
                  </div>
                  <h3 className="font-heading text-base font-semibold">{session.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {session.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
