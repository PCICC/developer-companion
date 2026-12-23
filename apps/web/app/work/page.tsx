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

interface Announcement {
  title: string;
  category: string;
  date: string;
  description: string;
}

interface Activity {
  title: string;
  type: string;
  date: string;
  description: string;
}

interface Discussion {
  title: string;
  category: "Learning" | "Projects" | "Resources";
  description: string;
}

const PEOPLE: Person[] = [
  {
    id: "p1",
    name: "Abel Tadesse",
    role: "Mentor",
    track: "Code Crafters",
    focus: "Full-Stack Web & System Design",
    availability: "Thu - 4:00 PM",
    bio: "Helps members structure frontend architecture, debug APIs, and review milestone submissions.",
  },
  {
    id: "p2",
    name: "Sara Mekonnen",
    role: "Mentor",
    track: "Data Science",
    focus: "Applied ML & Data Storytelling",
    availability: "Wed - 5:00 PM",
    bio: "Guides learners on exploratory analysis, feature engineering, and clear visual reporting.",
  },
  {
    id: "p3",
    name: "Robel Gebremedhin",
    role: "Mentor",
    track: "Cyber Security",
    focus: "Network Defense & AppSec",
    availability: "Fri - 3:30 PM",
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
    availability: "Study group - Sat",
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

const ANNOUNCEMENTS: Announcement[] = [
  {
    title: "Welcome to the PCIC Community",
    category: "Community",
    date: "December 2026",
    description:
      "Connect with fellow developers, exchange ideas, and support each other throughout your learning journey.",
  },
  {
    title: "Share Your Learning Progress",
    category: "Announcement",
    date: "December 2026",
    description:
      "Share your achievements, discuss challenges, and inspire other members of the community.",
  },
];

const ACTIVITIES: Activity[] = [
  {
    title: "Peer Learning",
    type: "Learning",
    date: "Weekly",
    description:
      "Work together with other members, discuss technical concepts, and learn from each other's experiences.",
  },
  {
    title: "Project Collaboration",
    type: "Projects",
    date: "Ongoing",
    description: "Collaborate on practical projects and develop solutions to real-world problems.",
  },
  {
    title: "Knowledge Sharing",
    type: "Resources",
    date: "Ongoing",
    description:
      "Share useful tutorials, learning materials, development tools, and technical resources.",
  },
];

const DISCUSSIONS: Discussion[] = [
  {
    title: "How do you stay consistent while learning programming?",
    category: "Learning",
    description:
      "Share your learning routines, experiences, and strategies for maintaining consistency.",
  },
  {
    title: "Let's collaborate on a new project",
    category: "Projects",
    description:
      "Find teammates, exchange project ideas, and work together to build something useful.",
  },
  {
    title: "Useful resources for beginners",
    category: "Resources",
    description:
      "Discover and share helpful websites, documentation, tutorials, and learning materials.",
  },
];

const TRACK_FILTERS = ["Code Crafters", "Data Science", "Cyber Security"] as const;

const DISCUSSION_FILTERS = ["All", "Learning", "Projects", "Resources"] as const;

type DiscussionFilter = (typeof DISCUSSION_FILTERS)[number];

export default function PeoplePage() {
  const { name, role, isAuthenticated, signOut } = useAuth();

  const [trackFilter, setTrackFilter] = useState<(typeof TRACK_FILTERS)[number]>("Code Crafters");

  const [roleFilter, setRoleFilter] = useState<"Mentor" | "Peer">("Mentor");

  const [connectedIds, setConnectedIds] = useState<Record<string, boolean>>({});

  const [activeTab, setActiveTab] = useState<DiscussionFilter>("All");

  const filteredPeople = useMemo(() => {
    return PEOPLE.filter((person) => person.track === trackFilter && person.role === roleFilter);
  }, [trackFilter, roleFilter]);

  const filteredDiscussions = useMemo(() => {
    if (activeTab === "All") {
      return DISCUSSIONS;
    }

    return DISCUSSIONS.filter((discussion) => discussion.category === activeTab);
  }, [activeTab]);

  function toggleConnect(id: string) {
    setConnectedIds((previous) => ({
      ...previous,
      [id]: !previous[id],
    }));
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
          title="Community"
          description="Connect, collaborate, share knowledge, and grow together with the PCIC learning community."
        />

        {/* Mentors and Peers */}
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
                  {item}s
                </button>
              ))}
            </div>

            <Badge variant="info">Demo rankings</Badge>
          </div>

          {filteredPeople.length > 0 ? (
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
          ) : (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <h3 className="font-semibold">No matching members</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Try selecting another track or role.
              </p>
            </div>
          )}
        </section>

        {/* Announcements */}
        <section className="space-y-4">
          <div>
            <h2 className="font-heading text-lg font-semibold">Community announcements</h2>
            <p className="text-sm text-muted-foreground">
              Stay updated with the latest community news.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {ANNOUNCEMENTS.map((item) => (
              <Card key={item.title}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="info">{item.category}</Badge>
                    <span className="text-xs text-muted-foreground">{item.date}</span>
                  </div>

                  <h3 className="font-semibold">{item.title}</h3>

                  <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Community Activities */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Community activities</h2>
            <p className="text-sm text-muted-foreground">
              Opportunities to participate and learn with others.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ACTIVITIES.map((activity) => (
              <Card key={activity.title}>
                <CardContent className="flex h-full flex-col gap-3 p-5">
                  <Badge variant="secondary">{activity.type}</Badge>
                  <h3 className="font-semibold">{activity.title}</h3>

                  <p className="flex-1 text-sm leading-6 text-muted-foreground">
                    {activity.description}
                  </p>

                  <div className="border-t pt-3 text-xs text-muted-foreground">{activity.date}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Community Discussions */}
        <section className="space-y-4">
          <div>
            <h2 className="font-heading text-lg font-semibold">Community discussions</h2>
            <p className="text-sm text-muted-foreground">
              Exchange ideas, ask questions, and learn together.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {DISCUSSION_FILTERS.map((tab) => (
              <Button
                key={tab}
                size="sm"
                variant={activeTab === tab ? "default" : "outline"}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </Button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredDiscussions.map((discussion) => (
              <Card key={discussion.title}>
                <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
                  <div className="max-w-2xl space-y-2">
                    <h3 className="font-semibold">{discussion.title}</h3>

                    <p className="text-sm leading-6 text-muted-foreground">
                      {discussion.description}
                    </p>
                  </div>

                  <Badge variant="secondary">{discussion.category}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
