import { createServer, type Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetUser, mockFrom, mockRpc } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
}));

vi.mock("../../lib/supabase", () => ({
  admin: {
    auth: { getUser: mockGetUser },
    from: mockFrom,
    rpc: mockRpc,
  },
}));

import { errorHandler } from "../../middleware/error";
import { tracksRouter } from "./tracks";

// Test user IDs
const mentorId = "10000000-0000-0000-0000-000000000001";
const secondMentorId = "10000000-0000-0000-0000-000000000002";
const memberId = "10000000-0000-0000-0000-000000000003";
const adminId = "10000000-0000-0000-0000-000000000004";

// Test domain IDs
const mentorDomain = "20000000-0000-4000-8000-000000000001";
const otherDomain = "20000000-0000-4000-8000-000000000002";

// Test server variables
let server: Server;
let endpoint: string;
let insertedTrack: Record<string, unknown> | undefined;

function membershipsFor(id: string) {
  if (id === mentorId) {
    return [{ domain_id: mentorDomain, role: "mentor", is_primary: true }];
  }

  if (id === secondMentorId) {
    return [{ domain_id: otherDomain, role: "mentor", is_primary: true }];
  }

  if (id === memberId) {
    return [{ domain_id: mentorDomain, role: "member", is_primary: true }];
  }

  return [];
}

describe("Track API", () => {
  beforeEach(async () => {
    insertedTrack = undefined;
    mockRpc.mockReset();

    // Mock authentication
    mockGetUser.mockImplementation(async (token: string) => {
      const users: Record<string, string> = {
        mentor: mentorId,
        secondMentor: secondMentorId,
        member: memberId,
        admin: adminId,
      };

      const id = users[token];

      return id
        ? { data: { user: { id } }, error: null }
        : { data: { user: null }, error: { status: 401 } };
    });

    // Mock Supabase database queries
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
            if (columns === "domain_id") {
              let selectedMemberId: string | undefined;
              let selectedDomainId: string | undefined;

              const query = {
                eq: (column: string, value: string) => {
                  if (column === "member_id") {
                    selectedMemberId = value;
                  }

                  if (column === "domain_id") {
                    selectedDomainId = value;
                  }

                  return query;
                },

                maybeSingle: async () => ({
                  data:
                    selectedMemberId === mentorId && selectedDomainId === mentorDomain
                      ? { domain_id: mentorDomain }
                      : null,
                  error: null,
                }),
              };

              return query;
            }

            return {
              eq: async (_column: string, id: string) => ({
                data: membershipsFor(id),
                error: null,
              }),
            };
          },
        };
      }

      if (table === "tracks") {
        return {
          insert: (row: Record<string, unknown>) => {
            insertedTrack = row;

            return {
              select: () => ({
                single: async () => ({
                  data: {
                    id: "30000000-0000-0000-0000-000000000001",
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

    // Start Express test server
    const app = express();

    app.use(express.json());
    app.use("/api/v1/tracks", tracksRouter);
    app.use(errorHandler);

    server = createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Could not start test server.");
    }

    endpoint = `http://127.0.0.1:${address.port}/api/v1/tracks`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );

    vi.clearAllMocks();
  });

  // Helper for creating tracks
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

  // Helper for publishing tracks
  async function publish(token?: string, trackId = "30000000-0000-0000-0000-000000000001") {
    return fetch(`${endpoint}/${trackId}/publish`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  }

  const validBody = {
    title: "Web foundations",
    domainId: mentorDomain,
    summary: "Build a foundation in web development.",
    difficulty: "beginner",
  };

  // ============================================================
  // CREATE TRACK TESTS
  // ============================================================

  describe("POST /api/v1/tracks", () => {
    it("returns 401 without a token", async () => {
      const response = await post(validBody);

      expect(response.status).toBe(401);

      expect(await response.json()).toMatchObject({
        code: "unauthenticated",
      });
    });

    it("rejects a member", async () => {
      const response = await post(validBody, "member");

      expect(response.status).toBe(403);
    });

    it("rejects a mentor outside the requested domain", async () => {
      const response = await post({ ...validBody, domainId: otherDomain }, "mentor");

      expect(response.status).toBe(403);
    });

    it("creates an own-domain track as draft, ignoring client status", async () => {
      const response = await post({ ...validBody, status: "published" }, "mentor");

      expect(response.status).toBe(201);

      expect(insertedTrack).toMatchObject({
        created_by: mentorId,
        domain_id: mentorDomain,
        status: "draft",
      });

      expect(typeof insertedTrack?.slug).toBe("string");

      expect(await response.json()).toMatchObject({
        track: { status: "draft" },
      });
    });

    it("allows an admin to create across domains", async () => {
      const response = await post({ ...validBody, domainId: otherDomain }, "admin");

      expect(response.status).toBe(201);

      expect(insertedTrack).toMatchObject({
        created_by: adminId,
        domain_id: otherDomain,
      });
    });

    it("returns field errors for invalid input", async () => {
      const response = await post({ ...validBody, title: "" }, "mentor");

      expect(response.status).toBe(422);

      expect(await response.json()).toMatchObject({
        code: "validation_error",
        fieldErrors: {
          title: expect.any(Array),
        },
      });
    });
  });

  // ============================================================
  // PUBLISH TRACK TESTS
  // ============================================================

  describe("POST /api/v1/tracks/:trackId/publish", () => {
    it("returns 401 without a token", async () => {
      const response = await publish();

      expect(response.status).toBe(401);

      expect(await response.json()).toMatchObject({
        code: "unauthenticated",
      });

      expect(mockRpc).not.toHaveBeenCalled();
    });

    it("rejects a regular member", async () => {
      const response = await publish("member");

      expect(response.status).toBe(403);

      expect(mockRpc).not.toHaveBeenCalled();
    });

    it("publishes a track successfully", async () => {
      const publishedTrack = {
        id: "30000000-0000-0000-0000-000000000001",
        title: "Web foundations",
        status: "published",
      };

      mockRpc.mockResolvedValue({
        data: publishedTrack,
        error: null,
      });

      const response = await publish("mentor");

      expect(response.status).toBe(200);

      expect(mockRpc).toHaveBeenCalledWith("publish_track", {
        p_track: "30000000-0000-0000-0000-000000000001",
        p_actor: mentorId,
      });

      expect(await response.json()).toMatchObject({
        message: "Track published successfully.",
        track: publishedTrack,
      });
    });

    it("returns 404 when the track does not exist", async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: {
          code: "P0002",
          message: "Track not found",
        },
      });

      const response = await publish("mentor");

      expect(response.status).toBe(404);

      expect(await response.json()).toMatchObject({
        code: "track_not_found",
      });
    });

    it("rejects a mentor who is not authorized to publish the track", async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: {
          code: "42501",
          message: "Forbidden",
        },
      });

      const response = await publish("mentor");

      expect(response.status).toBe(403);

      expect(await response.json()).toMatchObject({
        code: "forbidden",
      });
    });

    it("returns 422 when the track is not ready", async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: {
          code: "22023",
          message: "Track must have at least one milestone",
        },
      });

      const response = await publish("mentor");

      expect(response.status).toBe(422);

      expect(await response.json()).toMatchObject({
        code: "track_not_ready",
      });
    });

    it("returns 409 when the track is already published", async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: {
          code: "55000",
          message: "Only draft tracks can be published",
        },
      });

      const response = await publish("mentor");

      expect(response.status).toBe(409);

      expect(await response.json()).toMatchObject({
        code: "track_not_draft",
      });
    });
  });
});
