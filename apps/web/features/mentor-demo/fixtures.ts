import { emptyDraft, type Criterion, type DemoState } from "./model";

export const DEMO_DOMAINS = [
  { id: "code", name: "Code Crafters" },
  { id: "data", name: "Data Science" },
] as const;

export const DEFAULT_CRITERIA: Criterion[] = [
  {
    id: "correctness",
    name: "Correctness",
    weight: 60,
    descriptors: [
      "Missing",
      "Major gaps",
      "Partly works",
      "Works as required",
      "Complete and robust",
    ],
  },
  {
    id: "quality",
    name: "Code quality",
    weight: 40,
    descriptors: [
      "Missing",
      "Hard to maintain",
      "Some structure",
      "Clear structure",
      "Excellent structure and tests",
    ],
  },
];

export function createDemoState(now: number): DemoState {
  const day = 86400000;
  return {
    tracks: [
      {
        id: "web",
        domainId: "code",
        title: "Web foundations",
        summary: "Build practical web applications.",
        difficulty: "beginner",
        status: "draft",
        milestones: [
          {
            id: "web-1",
            title: "REST APIs",
            objectives: "Design a REST API",
            hours: 8,
            brief: "Build a task management API.",
            deliverables: "Repository and API documentation",
            criteria: DEFAULT_CRITERIA,
          },
        ],
      },
      {
        id: "mobile",
        domainId: "code",
        title: "Mobile basics",
        summary: "Build a mobile interface.",
        difficulty: "intermediate",
        status: "published",
        milestones: [
          {
            id: "mobile-1",
            title: "Navigation",
            objectives: "Build navigation flows",
            hours: 10,
            brief: "Build a mobile navigation flow.",
            deliverables: "Repository",
            criteria: DEFAULT_CRITERIA,
          },
        ],
      },
      {
        id: "data-track",
        domainId: "data",
        title: "Data analysis",
        summary: "Explore a dataset.",
        difficulty: "beginner",
        status: "draft",
        milestones: [],
      },
    ],
    submissions: [
      ["s1", "code", "Mimi A.", "web", "REST API basics", 6],
      ["s2", "code", "Samson T.", "mobile", "Responsive portfolio", 3],
      ["s3", "code", "Hana B.", "web", "Database design", 1],
      ["s4", "data", "Liya K.", "data-track", "Data exploration", 2],
      ["s5", "code", "Nati B.", "mobile", "Mobile navigation", 2],
      ["s6", "code", "Sara T.", "web", "API testing", 8],
    ].map(([id, domainId, member, trackId, project, days]) => ({
      id: String(id),
      domainId: String(domainId),
      memberId: "member-" + id,
      member: String(member),
      trackId: String(trackId),
      project: String(project),
      attempt: 1,
      submittedAt: now - Number(days) * day,
      repo: "https://github.com/example/" + id,
      summary: "The project includes the requested features and documentation.",
      brief: "Build a small application that meets the project requirements.",
      deliverables: ["A working repository", "A README explaining setup and usage"],
      criteria: DEFAULT_CRITERIA,
      conflict: false,
      draft: emptyDraft(),
      ...(id === "s5"
        ? { claim: { reviewerId: "demo-mentor", expiresAt: now + 48 * 3600000 } }
        : {}),
      ...(id === "s6" ? { outcome: "approved" as const, reviewedAt: now - 86400000 } : {}),
    })),
  };
}
