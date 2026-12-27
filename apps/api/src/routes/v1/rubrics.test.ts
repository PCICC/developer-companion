import { createServer, type Server } from "node:http";
import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock("../../lib/supabase", () => ({
  admin: { auth: { getUser: mocks.getUser }, from: mocks.from, rpc: mocks.rpc },
}));
import { errorHandler } from "../../middleware/error";
import { rubricsRouter } from "./rubrics";

const projectId = "10000000-0000-4000-8000-000000000001";
const ownerId = "20000000-0000-4000-8000-000000000001";
const otherId = "20000000-0000-4000-8000-000000000002";
const memberId = "20000000-0000-4000-8000-000000000003";
const domainId = "30000000-0000-4000-8000-000000000001";
let server: Server;
let base: string;
let status: string;
let criteria: { id: string; name: string; weight: number; position: number }[];

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/v1/projects", rubricsRouter);
  app.use(errorHandler);
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server address.");
  base = `http://127.0.0.1:${address.port}/api/v1/projects`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

beforeEach(() => {
  status = "draft";
  criteria = [];
  mocks.getUser.mockReset().mockImplementation(async (token: string) => {
    const id = ({ owner: ownerId, other: otherId, member: memberId } as Record<string, string>)[
      token
    ];
    return id
      ? { data: { user: { id } }, error: null }
      : { data: { user: null }, error: { status: 401 } };
  });
  mocks.from.mockReset().mockImplementation((table: string) => ({
    select: () => {
      if (table === "member_domains") {
        return {
          eq: async (_column: string, id: string) => ({
            data: [
              {
                domain_id: domainId,
                role: id === memberId ? "member" : "mentor",
                is_primary: true,
              },
            ],
            error: null,
          }),
        };
      }
      return {
        eq: (_column: string, id: string) => ({
          maybeSingle: async () => {
            const data =
              table === "members"
                ? { id, status: "active", is_admin: false }
                : table === "projects"
                  ? id === projectId
                    ? { id, milestone_id: "milestone" }
                    : null
                  : table === "milestones"
                    ? { track_id: "track" }
                    : table === "tracks"
                      ? { created_by: ownerId, domain_id: domainId, status }
                      : null;
            return { data, error: null };
          },
          order: async () => ({ data: criteria, error: null }),
        }),
      };
    },
  }));
  mocks.rpc.mockReset().mockResolvedValue({ error: null });
});

function request(token: string, method = "GET", body?: unknown, id = projectId) {
  return fetch(`${base}/${id}/rubric`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

describe("project rubric API", () => {
  it("returns an empty unready rubric to its owner", async () => {
    const response = await request("owner");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      projectId,
      criteria: [],
      totalWeight: 0,
      isComplete: false,
      canEdit: true,
    });
  });
  it("denies members and same-domain non-owners", async () => {
    expect((await request("member")).status).toBe(403);
    expect((await request("other")).status).toBe(403);
    expect((await request("other", "PUT", { criteria: [] })).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects invalid authentication, IDs and missing projects", async () => {
    expect((await request("invalid")).status).toBe(401);
    expect((await request("owner", "GET", undefined, "bad")).status).toBe(422);
    expect(
      (await request("owner", "GET", undefined, "10000000-0000-4000-8000-000000000099")).status,
    ).toBe(404);
  });
  it("validates input and sends only trusted actor and parsed criteria to the transaction", async () => {
    expect((await request("owner", "PUT", { criteria: [{ name: "", weight: 0 }] })).status).toBe(
      422,
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(
      (
        await request("owner", "PUT", {
          criteria: [{ name: " Design ", weight: 50 }],
          isComplete: true,
          actor: otherId,
        })
      ).status,
    ).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("save_project_rubric", {
      p_project: projectId,
      p_actor: ownerId,
      p_criteria: [{ name: "Design", weight: 50 }],
    });
  });
  it("keeps published tracks read-only and maps referenced deletions to conflict", async () => {
    status = "published";
    expect(await (await request("owner")).json()).toMatchObject({ canEdit: false });
    expect((await request("owner", "PUT", { criteria: [] })).status).toBe(409);
    status = "draft";
    mocks.rpc.mockResolvedValue({ error: { code: "23503" } });
    expect((await request("owner", "PUT", { criteria: [] })).status).toBe(409);
  });
});
