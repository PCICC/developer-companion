import { createServer, type Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetUser, mockFrom } = vi.hoisted(() => ({ mockGetUser: vi.fn(), mockFrom: vi.fn() }));
vi.mock("../../lib/supabase", () => ({
  admin: { auth: { getUser: mockGetUser }, from: mockFrom },
}));

import { errorHandler } from "../../middleware/error";
import { tracksRouter } from "./tracks";

const memberId = "2dd28051-adc3-4417-84cd-3f4c9d54fe56";
const trackId = "caac58d4-1149-4147-b930-ca2995dcd125";
const milestoneId = "30000000-0000-4000-8000-000000000001";
let server: Server;
let endpoint: string;
let enrolled = true;

describe("track progress route authorization", () => {
  beforeEach(async () => {
    enrolled = true;
    mockGetUser.mockResolvedValue({ data: { user: { id: memberId } }, error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === "members")
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: memberId, status: "active", is_admin: false },
                error: null,
              }),
            }),
          }),
        };
      if (table === "member_domains")
        return {
          select: () => ({
            eq: async () => ({
              data: [
                {
                  domain_id: "353ff334-dc46-453f-940b-43349099454a",
                  role: "member",
                  is_primary: true,
                },
              ],
              error: null,
            }),
          }),
        };
      if (table === "tracks")
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: trackId,
                    title: "Track",
                    summary: null,
                    domain_id: "e442c3c6-cbc6-4e9d-b3dc-9e622cafdb19",
                    domains: { name: "Domain" },
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      if (table === "enrollments")
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: enrolled
                    ? { id: "enrollment", status: "active", enrolled_at: "now", completed_at: null }
                    : null,
                  error: null,
                }),
              }),
            }),
          }),
        };
      if (table === "milestones")
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [{ id: milestoneId, title: "First milestone", position: 1 }],
                error: null,
              }),
            }),
          }),
        };
      if (table === "milestone_progress")
        return {
          select: () => ({
            eq: () => ({
              in: async () => ({
                data: [{ milestone_id: milestoneId, status: "complete" }],
                error: null,
              }),
            }),
          }),
        };
      if (table === "projects")
        return { select: () => ({ in: async () => ({ data: [], error: null }) }) };
      throw new Error(`Unexpected table ${table}`);
    });
    const app = express();
    app.use("/api/v1/tracks", tracksRouter);
    app.use(errorHandler);
    server = createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Could not start test server.");
    endpoint = `http://127.0.0.1:${address.port}/api/v1/tracks/${trackId}/progress`;
  });

  afterEach(
    async () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  );

  it("returns progress for the enrolled M2-6 track when its domain differs from the member's domain", async () => {
    const response = await fetch(endpoint, { headers: { Authorization: "Bearer member" } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      completedCount: 1,
      totalCount: 1,
      progressPercent: 100,
      milestones: [{ id: milestoneId, status: "complete" }],
    });
  });

  it("does not reveal progress for a track the member is not enrolled in", async () => {
    enrolled = false;
    const response = await fetch(endpoint, { headers: { Authorization: "Bearer member" } });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "track_enrollment_required" });
  });
});
