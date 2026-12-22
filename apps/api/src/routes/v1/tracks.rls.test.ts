import { createClient } from "@supabase/supabase-js";
import { CreateTrackSchema } from "@pcic/shared";
import { describe, expect, it } from "vitest";

describe("track creation input", () => {
  it("strips a client-supplied status so the API can force drafts", () => {
    const parsed = CreateTrackSchema.parse({
      title: "Foundations",
      domainId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      summary: "A learning path.",
      difficulty: "beginner",
      status: "published",
    });

    expect(parsed).toEqual({
      title: "Foundations",
      domainId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      summary: "A learning path.",
      difficulty: "beginner",
    });
  });

  it("rejects invalid difficulty and overlong fields", () => {
    expect(
      CreateTrackSchema.safeParse({
        title: "x".repeat(121),
        domainId: "10000000-0000-0000-0000-000000000001",
        summary: "A learning path.",
        difficulty: "expert",
      }).success,
    ).toBe(false);
  });
});

const supabaseUrl = process.env.SUPABASE_TEST_URL;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;
const memberToken = process.env.SUPABASE_TEST_MEMBER_ACCESS_TOKEN;
const draftTrackId = process.env.SUPABASE_TEST_DRAFT_TRACK_ID;
const rlsFixture =
  supabaseUrl && anonKey && memberToken && draftTrackId
    ? { supabaseUrl, anonKey, memberToken, draftTrackId }
    : null;

describe.skipIf(!rlsFixture)("track RLS with a real Supabase user token", () => {
  it("does not return a draft to a member", async () => {
    if (!rlsFixture) throw new Error("RLS integration test configuration is missing.");

    const supabase = createClient(rlsFixture.supabaseUrl, rlsFixture.anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${rlsFixture.memberToken}` } },
    });

    const { data, error } = await supabase
      .from("tracks")
      .select("id")
      .eq("id", rlsFixture.draftTrackId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});
