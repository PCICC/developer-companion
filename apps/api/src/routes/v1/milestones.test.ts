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

const mentorId = "10000000-0000-4000-8000-000000000001";
const otherMentorId = "10000000-0000-4000-8000-000000000002";
const memberId = "10000000-0000-4000-8000-000000000003";
const adminId = "10000000-0000-4000-8000-000000000004";

const mentorDomain = "20000000-0000-4000-8000-000000000001";
const otherDomain = "20000000-0000-4000-8000-000000000099";
const trackId = "30000000-0000-4000-8000-000000000001";
const missingTrackId = "30000000-0000-4000-8000-000000000999";

const milestoneId = "40000000-0000-4000-8000-000000000001";
const secondMilestoneId = "40000000-0000-4000-8000-000000000002";
const thirdMilestoneId = "40000000-0000-4000-8000-000000000003";

const validBody = {
  title: "Python Basics",
  objectives: ["Understand Python variables", "Write basic Python programs"],
  estimatedHours: 5,
};

let updatedMilestone: Record<string, unknown> | undefined;
let insertedMilestone: Record<string, unknown> | undefined;
let deletedMilestone: Record<string, unknown> | undefined;
let reorderPositions: Array<{ id: string; position: number }> = [];
let hasProgress = false;
let hasProject = false;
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

describe("Milestone API", () => {
  beforeEach(async () => {
    insertedMilestone = undefined;
    updatedMilestone = undefined;
    deletedMilestone = undefined;
    reorderPositions = [];
    hasProgress = false;
    hasProject = false;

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
        : {
            data: { user: null },
            error: { status: 401 },
          };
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

            let selectedMemberId: string | undefined;
            let selectedDomainId: string | undefined;
            let selectedRole: string | undefined;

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
                  ((selectedMemberId === mentorId && selectedDomainId === mentorDomain) ||
                    (selectedMemberId === otherMentorId && selectedDomainId === otherDomain))
                    ? { domain_id: selectedDomainId }
                    : null,
                error: null,
              }),
            };

            return query;
          },
        };
      }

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

      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              limit: async () => ({
                data: hasProject
                  ? [{ id: "50000000-0000-4000-8000-000000000001" }]
                  : [],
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
                      }
                    : null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "milestones") {
        return {
          select: (columns: string) => {
            if (columns === "id") {
              return {
                eq: (column: string, value: string) => {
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

                  let selectedMilestoneId = value;
                  let selectedTrackId: string | undefined;

                  const query = {
                    eq: (nextColumn: string, nextValue: string) => {
                      if (nextColumn === "id") selectedMilestoneId = nextValue;
                      if (nextColumn === "track_id") selectedTrackId = nextValue;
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

          delete: () => {
            let selectedMilestoneId: string | undefined;
            let selectedTrackId: string | undefined;

            const query = {
              eq: (column: string, value: string) => {
                if (column === "id") selectedMilestoneId = value;
                if (column === "track_id") selectedTrackId = value;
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

          update: (values: Record<string, unknown>) => {
            updatedMilestone = values;

            if ("position" in values) {
              let targetId: string | undefined;

              const query = {
                eq: (column: string, value: string) => {
                  if (column === "id") targetId = value;
                  if (column === "track_id" && targetId) {
                    reorderPositions.push({
                      id: targetId,
                      position: Number(values.position),
                    });
                    return Promise.resolve({ error: null });
                  }
                  return query;
                },
              };

              return query;
            }

            let selectedMilestoneId: string | undefined;
            let selectedTrackId: string | undefined;

            const query = {
              eq: (column: string, value: string) => {
                if (column === "id") selectedMilestoneId = value;
                if (column === "track_id") selectedTrackId = value;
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

    baseUrl = `http://127.0.0.1:${address.port}/api/v1/tracks`;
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

  function milestonesUrl(targetTrackId = trackId) {
    return `${baseUrl}/${targetTrackId}/milestones`;
  }

  async function post(body: Record<string, unknown>, token?: string, targetTrackId = trackId) {
    return fetch(milestonesUrl(targetTrackId), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function patch(body: Record<string, unknown>, token?: string, targetTrackId = trackId) {
    return fetch(`${milestonesUrl(targetTrackId)}/${milestoneId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function reorder(body: Record<string, unknown>, token?: string, targetTrackId = trackId) {
    return fetch(`${milestonesUrl(targetTrackId)}/reorder`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function remove(token?: string, targetTrackId = trackId) {
    return fetch(`${milestonesUrl(targetTrackId)}/${milestoneId}`, {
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
    expect(await response.json()).toMatchObject({ code: "unauthenticated" });
  });

  it("rejects a regular member", async () => {
    const response = await post(validBody, "member");
    expect(response.status).toBe(403);
  });

  it("rejects a mentor from another domain", async () => {
    const response = await post(validBody, "otherMentor");
    expect(response.status).toBe(403);
  });

  it("returns 404 when the track does not exist", async () => {
    const response = await post(validBody, "mentor", missingTrackId);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "track_not_found" });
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
  });

  it("allows an admin to add a milestone", async () => {
    const response = await post(validBody, "admin");
    expect(response.status).toBe(201);
  });

  it("rejects invalid milestone information", async () => {
    const response = await post({ ...validBody, title: "" }, "mentor");
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "validation_error",
      fieldErrors: { title: expect.any(Array) },
    });
  });

  // RENAME TESTS
  it("returns 401 when renaming without authentication", async () => {
    const response = await patch({ title: "Advanced Python" });
    expect(response.status).toBe(401);
  });

  it("rejects a regular member from renaming a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "member");
    expect(response.status).toBe(403);
  });

  it("rejects a mentor from another domain when renaming", async () => {
    const response = await patch({ title: "Advanced Python" }, "otherMentor");
    expect(response.status).toBe(403);
  });

  it("allows a mentor to rename a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "mentor");
    expect(response.status).toBe(200);
    expect(updatedMilestone).toMatchObject({ title: "Advanced Python" });
  });

  it("allows an admin to rename a milestone", async () => {
    const response = await patch({ title: "Advanced Python" }, "admin");
    expect(response.status).toBe(200);
  });

  it("rejects an empty milestone title", async () => {
    const response = await patch({ title: "" }, "mentor");
    expect(response.status).toBe(422);
  });

  // REORDER TESTS
  it("returns 401 when reordering without authentication", async () => {
    const response = await reorder({
      milestoneIds: [thirdMilestoneId, milestoneId, secondMilestoneId],
    });
    expect(response.status).toBe(401);
  });

  it("rejects a regular member from reordering milestones", async () => {
    const response = await reorder(
      { milestoneIds: [thirdMilestoneId, milestoneId, secondMilestoneId] },
      "member",
    );
    expect(response.status).toBe(403);
  });

  it("rejects a mentor from another domain when reordering", async () => {
    const response = await reorder(
      { milestoneIds: [thirdMilestoneId, milestoneId, secondMilestoneId] },
      "otherMentor",
    );
    expect(response.status).toBe(403);
  });

  it("rejects an incomplete milestone order", async () => {
    const response = await reorder(
      { milestoneIds: [thirdMilestoneId, milestoneId] },
      "mentor",
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "invalid_milestone_order" });
  });

  it("rejects duplicate milestone IDs during validation", async () => {
    const response = await reorder(
      { milestoneIds: [thirdMilestoneId, thirdMilestoneId, milestoneId] },
      "mentor",
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "validation_error" });
  });

  it("allows a mentor to reorder milestones using two-phase positions", async () => {
    const order = [thirdMilestoneId, milestoneId, secondMilestoneId];
    const response = await reorder({ milestoneIds: order }, "mentor");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      message: "Milestones reordered successfully.",
      milestoneIds: order,
    });
    expect(reorderPositions).toEqual([
      { id: thirdMilestoneId, position: -1 },
      { id: milestoneId, position: -2 },
      { id: secondMilestoneId, position: -3 },
      { id: thirdMilestoneId, position: 1 },
      { id: milestoneId, position: 2 },
      { id: secondMilestoneId, position: 3 },
    ]);
  });

  it("allows an admin to reorder milestones", async () => {
    const order = [thirdMilestoneId, milestoneId, secondMilestoneId];
    const response = await reorder({ milestoneIds: order }, "admin");
    expect(response.status).toBe(200);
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

  it("rejects a mentor from another domain when deleting", async () => {
    const response = await remove("otherMentor");
    expect(response.status).toBe(403);
  });

  it("allows a mentor to delete a milestone", async () => {
    const response = await remove("mentor");
    expect(response.status).toBe(200);
    expect(deletedMilestone).toMatchObject({ id: milestoneId });
  });

  it("allows an admin to delete a milestone", async () => {
    const response = await remove("admin");
    expect(response.status).toBe(200);
  });

  it("rejects deleting a milestone with member progress", async () => {
    hasProgress = true;
    const response = await remove("mentor");
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "milestone_has_progress" });
  });

  it("rejects deleting a milestone with a project brief", async () => {
    hasProject = true;
    const response = await remove("mentor");
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "milestone_has_project" });
  });
});
