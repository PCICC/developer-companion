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

  const filteredPeople = useMemo(
    () => PEOPLE.filter((person) => person.track === trackFilter && person.role === roleFilter),
    [trackFilter, roleFilter],
  );

  const filteredDiscussions = useMemo(
    () =>
      activeTab === "All"
        ? DISCUSSIONS
        : DISCUSSIONS.filter((discussion) => discussion.category === activeTab),
    [activeTab],
  );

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
      <div className="space-y-8">
        <PageHeader
          title="People & Community"
          description="Connect with mentors, meet fellow learners, and grow together as a developer."
        />
        {/* Announcements */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Community announcements</h2>
            <p className="text-sm text-muted-foreground">
              Stay updated with important community news.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {ANNOUNCEMENTS.map((item) => (
              <Card key={item.title}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <Badge>{item.category}</Badge>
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
              Discover ways to participate and collaborate.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {ACTIVITIES.map((activity) => (
              <Card key={activity.title}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge>{activity.type}</Badge>
                    <span className="text-xs text-muted-foreground">{activity.date}</span>
                  </div>

                  <h3 className="font-semibold">{activity.title}</h3>

                  <p className="text-sm leading-6 text-muted-foreground">{activity.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Upcoming Sessions */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Upcoming club sessions</h2>
            <p className="text-sm text-muted-foreground">
              Connect with people working in your learning track.
            </p>
          </div>

          <Card>
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold">Weekly community meetup</h3>
                <p className="text-sm text-muted-foreground">
                  Share progress, discuss challenges, and learn together.
                </p>
              </div>
              <Badge variant="secondary">Weekly</Badge>
            </CardContent>
          </Card>
        </section>

        {/* People Directory */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Find your people</h2>
            <p className="text-sm text-muted-foreground">
              Discover mentors and peers from different learning tracks.
            </p>
          </div>

          {/* Track filters */}
          <div className="flex flex-wrap gap-2">
            {TRACK_FILTERS.map((track) => (
              <Button
                key={track}
                variant={trackFilter === track ? "default" : "outline"}
                size="sm"
                onClick={() => setTrackFilter(track)}
              >
                {track}
              </Button>
            ))}
          </div>

          {/* Role filters */}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={roleFilter === "Mentor" ? "default" : "outline"}
              onClick={() => setRoleFilter("Mentor")}
            >
              Mentors
            </Button>

            <Button
              size="sm"
              variant={roleFilter === "Peer" ? "default" : "outline"}
              onClick={() => setRoleFilter("Peer")}
            >
              Peers
            </Button>
          </div>

          {/* People cards */}
          {filteredPeople.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="font-medium">No members found</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try selecting another track or member type.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPeople.map((person) => (
                <Card key={person.id}>
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{person.name}</h3>
                        <p className="text-sm text-muted-foreground">{person.focus}</p>
                      </div>

                      <Badge variant={person.role === "Mentor" ? "default" : "secondary"}>
                        {person.role}
                      </Badge>
                    </div>

                    <p className="text-sm leading-6 text-muted-foreground">{person.bio}</p>

                    <div className="space-y-1 text-sm">
                      <p>
                        <span className="font-medium">Track:</span> {person.track}
                      </p>
                      <p>
                        <span className="font-medium">Availability:</span> {person.availability}
                      </p>
                    </div>

                    <Button
                      className="w-full"
                      size="sm"
                      variant={connectedIds[person.id] ? "outline" : "default"}
                      onClick={() => toggleConnect(person.id)}
                    >
                      {connectedIds[person.id] ? "Connected" : "Connect"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Discussions */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Community discussions</h2>
            <p className="text-sm text-muted-foreground">
              Exchange ideas, ask questions, and learn from the community.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {DISCUSSION_FILTERS.map((filter) => (
              <Button
                key={filter}
                size="sm"
                variant={activeTab === filter ? "default" : "outline"}
                onClick={() => setActiveTab(filter)}
              >
                {filter}
              </Button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredDiscussions.map((discussion) => (
              <Card key={discussion.title}>
                <CardContent className="space-y-2 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">{discussion.title}</h3>
                    <Badge variant="secondary">{discussion.category}</Badge>
                  </div>

                  <p className="text-sm leading-6 text-muted-foreground">
                    {discussion.description}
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
