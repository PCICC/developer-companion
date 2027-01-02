import { createServer, type Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetUser, mockFrom } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock("../../lib/supabase", () => ({
  admin: {
    auth: { getUser: mockGetUser },
    from: mockFrom,
  },
}));

import { errorHandler } from "../../middleware/error";
import { projectsRouter } from "./projects";

const mentorId = "10000000-0000-4000-8000-000000000001";
const otherMentorId = "10000000-0000-4000-8000-000000000002";
const memberId = "10000000-0000-4000-8000-000000000003";
const adminId = "10000000-0000-4000-8000-000000000004";

const mentorDomain = "20000000-0000-4000-8000-000000000001";
const otherDomain = "20000000-0000-4000-8000-000000000099";

const trackId = "30000000-0000-4000-8000-000000000001";
const milestoneId = "40000000-0000-4000-8000-000000000001";
const missingMilestoneId = "40000000-0000-4000-8000-000000000099";

const projectId = "50000000-0000-4000-8000-000000000001";

const validBody = {
  title: "Build a Student Management System",
  problemStatement: "Create a system to manage student records.",
  deliverables: ["Working application", "Documentation"],
  estimatedHours: 20,
};

let savedProject: Record<string, unknown> | undefined;
let existingProject: Record<string, unknown> | null = null;
let trackStatus = "published";
let server: Server;
let baseUrl: string;

function membershipsFor(id: string) {
  if (id === mentorId) {
    return [{ domain_id: mentorDomain, role: "mentor", is_primary: true }];
  }

  if (id === otherMentorId) {
    return [{ domain_id: otherDomain, role: "mentor", is_primary: true }];
  }

  if (id === memberId) {
    return [{ domain_id: mentorDomain, role: "member", is_primary: true }];
  }

  return [];
}

describe("Project Brief API", () => {
  beforeEach(async () => {
    savedProject = undefined;
    existingProject = null;
    trackStatus = "published";

    mockGetUser.mockImplementation(async (token: string) => {
      const users: Record<string, string> = {
        mentor: mentorId,
        otherMentor: otherMentorId,
        member: memberId,
        admin: adminId,
      };

      const id = users[token];

      return id
        ? { data: { user: { id } }, error: null }
        : { data: { user: null }, error: { status: 401 } };
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === "members") {
        return {
          select: () => ({
            eq: (_column: string, id: string) => ({
              maybeSingle: async () => ({
                data: {
                  id,
                  status: "active",
                  is_admin: id === adminId,
                },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "member_domains") {
        return {
          select: (columns: string) => {
            if (columns === "domain_id,role,is_primary") {
              return {
                eq: async (_column: string, id: string) => ({
                  data: membershipsFor(id),
                  error: null,
                }),
              };
            }

            let selectedMemberId = "";
            let selectedDomainId = "";
            let selectedRole = "";

            const query = {
              eq: (column: string, value: string) => {
                if (column === "member_id") selectedMemberId = value;
                if (column === "domain_id") selectedDomainId = value;
                if (column === "role") selectedRole = value;
                return query;
              },

              maybeSingle: async () => ({
                data:
                  selectedRole === "mentor" &&
                  selectedMemberId === mentorId &&
                  selectedDomainId === mentorDomain
                    ? { domain_id: mentorDomain }
                    : selectedRole === "mentor" &&
                        selectedMemberId === otherMentorId &&
                        selectedDomainId === otherDomain
                      ? { domain_id: otherDomain }
                      : null,
                error: null,
              }),
            };

            return query;
          },
        };
      }

      if (table === "milestones") {
        return {
          select: () => ({
            eq: (_column: string, id: string) => ({
              maybeSingle: async () => ({
                data: id === milestoneId ? { id: milestoneId, track_id: trackId } : null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "tracks") {
        return {
          select: () => ({
            eq: (_column: string, id: string) => ({
              maybeSingle: async () => ({
                data:
                  id === trackId
                    ? {
                        id: trackId,
                        domain_id: mentorDomain,
                        status: trackStatus,
                      }
                    : null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "projects") {
        return {
          select: () => {
            let selectedMilestoneId = "";

            const query = {
              eq: (_column: string, value: string) => {
                selectedMilestoneId = value;
                return query;
              },

              maybeSingle: async () => ({
                data: selectedMilestoneId === milestoneId ? existingProject : null,
                error: null,
              }),
            };

            return query;
          },

          upsert: (values: Record<string, unknown>) => {
            savedProject = values;

            return {
              select: () => ({
                single: async () => {
                  existingProject = {
                    id: projectId,
                    ...values,
                  };

                  return {
                    data: existingProject,
                    error: null,
                  };
                },
              }),
            };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    });

    const app = express();
    app.use(express.json());
    app.use("/api/v1/projects", projectsRouter);
    app.use(errorHandler);

    server = createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Could not start test server.");
    }

    baseUrl = `http://127.0.0.1:${address.port}/api/v1/projects`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    vi.clearAllMocks();
  });

  function projectUrl(targetMilestoneId = milestoneId) {
    return `${baseUrl}/milestones/${targetMilestoneId}/project`;
  }

  async function save(body: Record<string, unknown>, token?: string) {
    return fetch(projectUrl(), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function get(token?: string, targetMilestoneId = milestoneId) {
    return fetch(projectUrl(targetMilestoneId), {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  }

  // SAVE TESTS

  it("returns 401 without authentication", async () => {
    const response = await save(validBody);
    expect(response.status).toBe(401);
  });

  it("rejects a regular member from saving a project brief", async () => {
    const response = await save(validBody, "member");
    expect(response.status).toBe(403);
  });

  it("rejects a mentor from another domain", async () => {
    const response = await save(validBody, "otherMentor");
    expect(response.status).toBe(403);
  });

  it("allows a mentor to save a project brief", async () => {
    const response = await save(validBody, "mentor");

    expect(response.status).toBe(200);
    expect(savedProject).toMatchObject({
      milestone_id: milestoneId,
      title: validBody.title,
      problem_statement: validBody.problemStatement,
      deliverables: validBody.deliverables,
      estimated_hours: validBody.estimatedHours,
    });
  });

  it("allows an admin to save a project brief", async () => {
    const response = await save(validBody, "admin");
    expect(response.status).toBe(200);
  });

  it("allows saving an incomplete draft", async () => {
    const response = await save(
      {
        title: "",
        problemStatement: "",
        deliverables: [],
        estimatedHours: null,
      },
      "mentor",
    );

    expect(response.status).toBe(200);
  });

  it("rejects invalid project brief information", async () => {
    const response = await save({ ...validBody, estimatedHours: -5 }, "mentor");

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "validation_error",
    });
  });

  it("returns 404 when the milestone does not exist", async () => {
    const response = await fetch(projectUrl(missingMilestoneId), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer mentor",
      },
      body: JSON.stringify(validBody),
    });

    expect(response.status).toBe(404);
  });

  // GET TESTS

  it("returns 401 when retrieving without authentication", async () => {
    const response = await get();
    expect(response.status).toBe(401);
  });

  it("allows a mentor to retrieve a project brief", async () => {
    existingProject = {
      id: projectId,
      milestone_id: milestoneId,
      ...validBody,
    };

    const response = await get("mentor");

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      project: { id: projectId },
    });
  });

  it("allows an admin to retrieve a project brief", async () => {
    const response = await get("admin");
    expect(response.status).toBe(200);
  });

  it("allows a regular member to retrieve a published project brief", async () => {
    existingProject = {
      id: projectId,
      milestone_id: milestoneId,
      ...validBody,
    };

    const response = await get("member");

    expect(response.status).toBe(200);
  });

  it("hides a project brief from members when the track is not published", async () => {
    trackStatus = "draft";

    const response = await get("member");

    expect(response.status).toBe(404);
  });

  it("rejects a mentor from another domain when retrieving", async () => {
    const response = await get("otherMentor");
    expect(response.status).toBe(403);
  });

  it("returns null when no project brief exists", async () => {
    const response = await get("mentor");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ project: null });
  });
});
