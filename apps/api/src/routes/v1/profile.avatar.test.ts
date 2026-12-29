import { createServer, type Server } from "node:http";
import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  upload: vi.fn(),
  memberUpdates: [] as Record<string, unknown>[],
}));

vi.mock("../../lib/supabase", () => ({
  admin: { auth: { getUser: mocks.getUser }, from: mocks.from },
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: { upload: mocks.upload },
  },
}));

import { errorHandler } from "../../middleware/error";
import { profileRouter } from "./profile";

const memberId = "10000000-0000-4000-8000-000000000001";
let server: Server;
let endpoint: string;
let memberUpdateError: { message: string } | null;

beforeAll(async () => {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/api/v1/profile", profileRouter);
  app.use(errorHandler);
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server address.");
  endpoint = `http://127.0.0.1:${address.port}/api/v1/profile/avatar`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

beforeEach(() => {
  mocks.memberUpdates.length = 0;
  memberUpdateError = null;
  mocks.getUser.mockReset().mockResolvedValue({
    data: { user: { id: memberId } },
    error: null,
  });
  mocks.upload.mockReset().mockResolvedValue({
    secure_url: "https://res.cloudinary.com/example/image/upload/avatar.png",
  });
  mocks.from.mockReset().mockImplementation((table: string) => {
    if (table === "members") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: memberId, status: "active", is_admin: false },
              error: null,
            }),
          }),
        }),
        update: (values: Record<string, unknown>) => {
          mocks.memberUpdates.push(values);
          return { eq: async () => ({ error: memberUpdateError }) };
        },
      };
    }

    if (table === "member_domains") {
      return {
        select: () => ({ eq: async () => ({ data: [], error: null }) }),
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });
});

async function postAvatar(image: unknown) {
  return fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer test-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ image }),
  });
}

describe("POST /api/v1/profile/avatar", () => {
  it("uploads a PNG and persists its Cloudinary URL", async () => {
    const image = `data:image/png;base64,${Buffer.from("png image bytes").toString("base64")}`;

    const response = await postAvatar(image);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      avatarUrl: "https://res.cloudinary.com/example/image/upload/avatar.png",
    });
    expect(mocks.upload).toHaveBeenCalledWith(
      image,
      expect.objectContaining({ folder: "pcic/avatars", public_id: memberId }),
    );
    expect(mocks.memberUpdates).toEqual([
      { avatar_url: "https://res.cloudinary.com/example/image/upload/avatar.png" },
    ]);
  });

  it("uploads a JPEG with MIME casing normalized and persists its URL", async () => {
    const image = `data:IMAGE/JPEG;base64,${Buffer.from("jpeg image bytes").toString("base64")}`;

    const response = await postAvatar(image);

    expect(response.status).toBe(200);
    expect(mocks.upload).toHaveBeenCalledWith(
      `data:image/jpeg;base64,${Buffer.from("jpeg image bytes").toString("base64")}`,
      expect.objectContaining({ folder: "pcic/avatars", public_id: memberId }),
    );
    expect(mocks.memberUpdates).toHaveLength(1);
  });

  it("rejects SVG without calling Cloudinary", async () => {
    const response = await postAvatar("data:image/svg+xml;base64,PHN2Zy8+");

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "validation_error" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("rejects payloads over 1 MB after base64 decoding", async () => {
    const payload = Buffer.alloc(1_100_000, 0x61).toString("base64");
    const response = await postAvatar(`data:image/png;base64,${payload}`);

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "validation_error" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("returns a sanitized error when Cloudinary upload fails", async () => {
    mocks.upload.mockRejectedValueOnce(new Error("raw Cloudinary details"));
    const image = `data:image/png;base64,${Buffer.from("png image bytes").toString("base64")}`;

    const response = await postAvatar(image);

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      code: "avatar_upload_failed",
      message: "Could not upload your profile photo.",
    });
    expect(mocks.memberUpdates).toHaveLength(0);
  });

  it("preserves avatar_save_failed when the member update fails", async () => {
    memberUpdateError = { message: "database unavailable" };
    const image = `data:image/png;base64,${Buffer.from("png image bytes").toString("base64")}`;

    const response = await postAvatar(image);

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ code: "avatar_save_failed" });
    expect(mocks.upload).toHaveBeenCalledOnce();
  });

  it.each([
    ["empty image", ""],
    ["missing image", undefined],
    ["non-string image", 42],
    ["malformed data URL", "image/png;base64,YQ=="],
    ["missing base64 marker", "data:image/png,YQ=="],
    ["non-base64 payload", "data:image/png;base64,YQ**"],
    ["unsupported MIME", "data:image/gif;base64,YQ=="],
  ])("rejects %s without calling Cloudinary", async (_label, image) => {
    const response = await postAvatar(image);

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "validation_error" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
