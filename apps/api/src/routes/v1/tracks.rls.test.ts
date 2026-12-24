import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const supabaseUrl = process.env.SUPABASE_TEST_URL ?? process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
const serviceRoleKey =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const isLocalSupabase =
  !!supabaseUrl && ["127.0.0.1", "localhost"].includes(new URL(supabaseUrl).hostname);
const rlsEnabled = !!(isLocalSupabase && anonKey && serviceRoleKey);

interface TestUser {
  id: string;
  client: ReturnType<typeof makeClient>;
}

const rlsDescribe = rlsEnabled ? describe : describe.skip;

function makeClient(url: string, key: string) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

rlsDescribe("track row-level security with real user tokens", () => {
  let admin: ReturnType<typeof makeClient>;
  let mentor: TestUser;
  let secondMentor: TestUser;
  let member: TestUser;
  let draftTrackId: string;
  const testUserIds: string[] = [];

  beforeAll(async () => {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      throw new Error("Local Supabase RLS test configuration is incomplete.");
    }
    const url = supabaseUrl;
    const publicKey = anonKey;
    const serviceKey = serviceRoleKey;

    admin = makeClient(url, serviceKey);
    const { data: domain, error: domainError } = await admin
      .from("domains")
      .select("id")
      .order("position")
      .limit(1)
      .single();
    if (domainError || !domain) {
      throw new Error(
        `Could not load a domain for the RLS test: ${domainError?.message ?? "No domain found."}`,
      );
    }
    const domainId = domain.id;

    async function createTestUser(role: "mentor" | "member"): Promise<TestUser> {
      const email = `m21-${role}-${randomUUID()}@example.test`;
      const password = `Test-${randomUUID()}a1`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user) throw new Error("Could not create an RLS test user.");
      testUserIds.push(data.user.id);

      const { error: memberError } = await admin.from("members").insert({
        id: data.user.id,
        email,
        full_name: `M2-1 ${role}`,
        student_id: `M21-${randomUUID()}`,
        status: "active",
      });
      if (memberError) throw new Error("Could not create an RLS test member.");

      const { error: domainMembershipError } = await admin.from("member_domains").insert({
        member_id: data.user.id,
        domain_id: domainId,
        role,
        is_primary: true,
      });
      if (domainMembershipError) throw new Error("Could not create an RLS test domain membership.");

      const client = makeClient(url, publicKey);
      const { error: signInError } = await client.auth.signInWithPassword({ email, password });
      if (signInError) throw new Error("Could not sign in an RLS test user.");

      return { id: data.user.id, client };
    }

    mentor = await createTestUser("mentor");
    secondMentor = await createTestUser("mentor");
    member = await createTestUser("member");

    const { data: track, error: trackError } = await admin
      .from("tracks")
      .insert({
        domain_id: domainId,
        slug: `m21-rls-${randomUUID()}`,
        title: "M2-1 RLS test draft",
        summary: "Temporary draft for row-level security tests.",
        difficulty: "beginner",
        status: "draft",
        created_by: mentor.id,
      })
      .select("id")
      .single();
    if (trackError || !track) throw new Error("Could not create an RLS test draft.");
    draftTrackId = track.id;
  }, 30_000);

  afterAll(async () => {
    if (!admin) return;
    if (draftTrackId) {
      const { error } = await admin.from("tracks").delete().eq("id", draftTrackId);
      if (error) throw new Error("Could not clean up the RLS test track.");
    }
    for (const userId of testUserIds) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw new Error("Could not clean up an RLS test user.");
    }
  });

  it("allows a mentor to read their own draft using their access token", async () => {
    const { data, error } = await mentor.client
      .from("tracks")
      .select("id")
      .eq("id", draftTrackId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data?.id).toBe(draftTrackId);
  });

  it("hides another mentor's draft using a second mentor's access token", async () => {
    const { data, error } = await secondMentor.client
      .from("tracks")
      .select("id")
      .eq("id", draftTrackId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("hides a draft from a member using the member's access token", async () => {
    const { data, error } = await member.client
      .from("tracks")
      .select("id")
      .eq("id", draftTrackId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});
