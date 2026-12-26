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
import { tracksRouter } from "./tracks";

// Test user IDs
const mentorId = "10000000-0000-4000-8000-000000000001";
const memberId = "10000000-0000-4000-8000-000000000003";
const adminId = "10000000-0000-4000-8000-000000000004";

// Domain and track IDs
const mentorDomain = "20000000-0000-4000-8000-000000000001";
const trackId = "30000000-0000-4000-8000-000000000001";

// Valid version-4 milestone UUIDs
const milestoneId = "40000000-0000-4000-8000-000000000001";
const secondMilestoneId = "40000000-0000-4000-8000-000000000002";
const thirdMilestoneId = "40000000-0000-4000-8000-000000000003";

// Valid milestone creation request
const validBody = {
  title: "Python Basics",
  objectives: ["Understand Python variables", "Write basic Python programs"],
  estimatedHours: 5,
};

let updatedMilestone: Record<string, unknown> | undefined;
let insertedMilestone: Record<string, unknown> | undefined;
let deletedMilestone: Record<string, unknown> | undefined;
let hasProgress = false;
let hasProject = false;
let server: Server;
let endpoint: string;

function membershipsFor(id: string) {
  if (id === mentorId) {
    return [
      {
        domain_id: mentorDomain,
        role: "mentor",
        is_primary: true,
      },
    ];
  }

  if (id === memberId) {
    return [
      {
        domain_id: mentorDomain,
        role: "member",
        is_primary: true,
      },
    ];
  }

  return [];
}

describe("Milestone API", () => {
  beforeEach(async () => {
    insertedMilestone = undefined;
    updatedMilestone = undefined;
    deletedMilestone = undefined;
    hasProgress = false;
    hasProject = false;

    mockGetUser.mockImplementation(async (token: string) => {
      const users: Record<string, string> = {
        mentor: mentorId,
        member: memberId,
        admin: adminId,
      };

      const id = users[token];

      return id
        ? { data: { user: { id } }, error: null }
        : {
            data: { user: null },
            error: { status: 401 },
          };
    });

    mockFrom.mockImplementation((table: string) => {
      // Members table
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

      // Domain memberships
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

            let selectedMemberId: string | undefined;
            let selectedDomainId: string | undefined;
            let selectedRole: string | undefined;

            const query = {
              eq: (column: string, value: string) => {
                if (column === "member_id") {
                  selectedMemberId = value;
                }

                if (column === "domain_id") {
                  selectedDomainId = value;
                }

                if (column === "role") {
                  selectedRole = value;
                }

                return query;
              },

              maybeSingle: async () => ({
                data:
                  selectedMemberId === mentorId &&
                  selectedDomainId === mentorDomain &&
                  selectedRole === "mentor"
                    ? { domain_id: mentorDomain }
                    : null,
                error: null,
              }),
            };

            return query;
          },
        };
      }

      // Member progress table
      if (table === "milestone_progress") {
        return {
          select: () => ({
            eq: () => ({
              limit: async () => ({
                data: hasProgress ? [{ milestone_id: milestoneId }] : [],
                error: null,
              }),
            }),
          }),
        };
      }

      // Projects table
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: hasProject
                  ? {
                      id: "50000000-0000-4000-8000-000000000001",
                    }
                  : null,
                error: null,
              }),
            }),
          }),
        };
      }

      // Tracks table
      if (table === "tracks") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: trackId,
                  domain_id: mentorDomain,
                },
                error: null,
              }),
            }),
          }),
        };
      }

      // Milestones table
      if (table === "milestones") {
        return {
          // SELECT
          select: (columns: string) => {
            if (columns === "id") {
              return {
                eq: (column: string, value: string) => {
                  // Reorder endpoint
                  if (column === "track_id") {
                    return Promise.resolve({
                      data:
                        value === trackId
                          ? [
                              { id: milestoneId },
                              { id: secondMilestoneId },
                              { id: thirdMilestoneId },
                            ]
                          : [],
                      error: null,
                    });
                  }

                  // Find one milestone for deletion
                  let selectedMilestoneId = value;
                  let selectedTrackId: string | undefined;

                  const query = {
                    eq: (nextColumn: string, nextValue: string) => {
                      if (nextColumn === "id") {
                        selectedMilestoneId = nextValue;
                      }

                      if (nextColumn === "track_id") {
                        selectedTrackId = nextValue;
                      }

                      return query;
                    },

                    maybeSingle: async () => ({
                      data:
                        selectedMilestoneId === milestoneId && selectedTrackId === trackId
                          ? { id: milestoneId }
                          : null,
                      error: null,
                    }),
                  };

                  return query;
                },
              };
            }

            // Used by the create endpoint
            return {
              eq: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({
                      data: null,
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          },

          // DELETE
          delete: () => {
            let selectedMilestoneId: string | undefined;
            let selectedTrackId: string | undefined;

            const query = {
              eq: (column: string, value: string) => {
                if (column === "id") {
                  selectedMilestoneId = value;
                }

                if (column === "track_id") {
                  selectedTrackId = value;
                }

                return query;
              },

              select: (_columns: string) => ({
                maybeSingle: async () => {
                  deletedMilestone =
                    selectedMilestoneId === milestoneId && selectedTrackId === trackId
                      ? { id: milestoneId }
                      : undefined;

                  return {
                    data: deletedMilestone ?? null,
                    error: null,
                  };
                },
              }),
            };

            return query;
          },

          // UPDATE
          update: (values: Record<string, unknown>) => {
            updatedMilestone = values;

            // Reorder milestone positions
            if ("position" in values) {
              return {
                eq: () => ({
                  eq: async () => ({
                    error: null,
                  }),
                }),
              };
            }

            // Rename milestone
            let selectedMilestoneId: string | undefined;
            let selectedTrackId: string | undefined;

            const query = {
              eq: (column: string, value: string) => {
                if (column === "id") {
                  selectedMilestoneId = value;
                }

                if (column === "track_id") {
                  selectedTrackId = value;
                }

                return query;
              },

              select: () => ({
                maybeSingle: async () => ({
                  data:
                    selectedMilestoneId === milestoneId && selectedTrackId === trackId
                      ? {
                          id: milestoneId,
                          track_id: trackId,
                          position: 1,
                          title: values.title,
                          objectives: ["Learn Python"],
                          estimated_hours: 5,
                        }
                      : null,
                  error: null,
                }),
              }),
            };

            return query;
          },

          // INSERT
          insert: (row: Record<string, unknown>) => {
            insertedMilestone = row;

            return {
              select: () => ({
                single: async () => ({
                  data: {
                    id: milestoneId,
                    ...row,
                    created_at: "2026-01-01T00:00:00Z",
                    updated_at: "2026-01-01T00:00:00Z",
                  },
                  error: null,
                }),
              }),
            };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    });

    const app = express();
    app.use(express.json());
    app.use("/api/v1/tracks", tracksRouter);
    app.use(errorHandler);

    server = createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Could not start test server.");
    }

    endpoint = `http://127.0.0.1:${address.port}/api/v1/tracks/${trackId}/milestones`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    vi.clearAllMocks();
  });

  // HTTP helper: create milestone
  async function post(body: Record<string, unknown>, token?: string) {
    return fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  // HTTP helper: rename milestone
  async function patch(body: Record<string, unknown>, token?: string) {
    return fetch(`${endpoint}/${milestoneId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  // HTTP helper: reorder milestones
  async function reorder(body: Record<string, unknown>, token?: string) {
    return fetch(`${endpoint}/reorder`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  // HTTP helper: delete milestone
  async function remove(token?: string) {
    return fetch(`${endpoint}/${milestoneId}`, {
      method: "DELETE",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  }

  // CREATE TESTS

  it("returns 401 without an authentication token", async () => {
    const response = await post(validBody);

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "unauthenticated",
    });
  });

  it("rejects a regular member", async () => {
    const response = await post(validBody, "member");

    expect(response.status).toBe(403);
  });

  it("allows a mentor to add a milestone", async () => {
    const response = await post(validBody, "mentor");

    expect(response.status).toBe(201);

    expect(insertedMilestone).toMatchObject({
      track_id: trackId,
      position: 1,
      title: "Python Basics",
      objectives: ["Understand Python variables", "Write basic Python programs"],
      estimated_hours: 5,
    });

    expect(await response.json()).toMatchObject({
      milestone: {
        title: "Python Basics",
        position: 1,
      },
    });
  });

  it("allows an admin to add a milestone", async () => {
    const response = await post(validBody, "admin");

    expect(response.status).toBe(201);

    expect(insertedMilestone).toMatchObject({
      track_id: trackId,
      title: "Python Basics",
    });
  });

  it("rejects invalid milestone information", async () => {
    const response = await post({ ...validBody, title: "" }, "mentor");

    expect(response.status).toBe(422);

    expect(await response.json()).toMatchObject({
      code: "validation_error",
      fieldErrors: {
        title: expect.any(Array),
      },
    });
  });

  // RENAME TESTS

  it("returns 401 when renaming without authentication", async () => {
    const response = await patch({
      title: "Advanced Python",
    });

    expect(response.status).toBe(401);
  });

  it("rejects a regular member from renaming a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "member");

    expect(response.status).toBe(403);
  });

  it("allows a mentor to rename a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "mentor");

    expect(response.status).toBe(200);

    expect(updatedMilestone).toMatchObject({
      title: "Advanced Python",
    });

    expect(await response.json()).toMatchObject({
      milestone: {
        id: milestoneId,
        title: "Advanced Python",
      },
    });
  });

  it("allows an admin to rename a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "admin");

    expect(response.status).toBe(200);
  });

  it("rejects an empty milestone title", async () => {
    const response = await patch({ title: "" }, "mentor");

    expect(response.status).toBe(422);
  });

  // REORDER TEST

  it("allows a mentor to reorder milestones", async () => {
    const response = await reorder(
      {
        milestoneIds: [thirdMilestoneId, milestoneId, secondMilestoneId],
      },
      "mentor",
    );

    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      message: string;
      milestoneIds: string[];
    };

    expect(body.message).toBe("Milestones reordered successfully.");

    expect(body.milestoneIds).toEqual([thirdMilestoneId, milestoneId, secondMilestoneId]);
  });

  // DELETE TESTS

  it("returns 401 when deleting without authentication", async () => {
    const response = await remove();

    expect(response.status).toBe(401);
  });

  it("rejects a regular member from deleting a milestone", async () => {
    const response = await remove("member");

    expect(response.status).toBe(403);
  });

  it("allows a mentor to delete a milestone", async () => {
    const response = await remove("mentor");

    expect(response.status).toBe(200);
    expect(deletedMilestone).toMatchObject({
      id: milestoneId,
    });
  });

  it("rejects deleting a milestone with member progress", async () => {
    hasProgress = true;

    const response = await remove("mentor");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "milestone_has_progress",
    });
  });

  it("rejects deleting a milestone with a project brief", async () => {
    hasProject = true;

    const response = await remove("mentor");

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "milestone_has_project",
    });
  });
});
