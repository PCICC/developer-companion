import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Opt in explicitly. Never fall back to the application's shared credentials.
const enabled = process.env.PCIC_RUN_RUBRIC_DB_TESTS === "1";
const url = process.env.SUPABASE_TEST_URL;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;
const serviceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
if (
  enabled &&
  (!url ||
    !anonKey ||
    !serviceKey ||
    !["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    new URL(url).protocol !== "http:")
) {
  throw new Error("Rubric database tests require explicit local HTTP test credentials.");
}

function client(key: string) {
  return createClient(url ?? "http://127.0.0.1:54321", key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const dbDescribe = enabled ? describe : describe.skip;
dbDescribe("rubric persistence and RLS on local Supabase", () => {
  const admin = client(serviceKey ?? "unused");
  const ownerClient = client(anonKey ?? "unused");
  const otherClient = client(anonKey ?? "unused");
  const userIds: string[] = [];
  let ownerId = "";
  let otherId = "";
  let trackId = "";
  let projectId = "";
  let reviewId = "";

  async function createMentor(target: ReturnType<typeof client>, domainId: string) {
    const email = `rubric-${randomUUID()}@example.test`;
    const password = `Test-${randomUUID()}a1`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error("Could not create test user.");
    userIds.push(data.user.id);
    const id = data.user.id;
    const member = await admin.from("members").insert({
      id,
      email,
      full_name: "Rubric test mentor",
      student_id: `RUB-${randomUUID()}`,
      status: "active",
    });
    if (member.error) throw member.error;
    const membership = await admin.from("member_domains").insert({
      member_id: id,
      domain_id: domainId,
      role: "mentor",
      is_primary: true,
    });
    if (membership.error) throw membership.error;
    const login = await target.auth.signInWithPassword({ email, password });
    if (login.error) throw login.error;
    return id;
  }

  beforeAll(async () => {
    const domain = await admin.from("domains").select("id").order("position").limit(1).single();
    if (domain.error || !domain.data) throw new Error("A local test domain is required.");
    ownerId = await createMentor(ownerClient, domain.data.id);
    otherId = await createMentor(otherClient, domain.data.id);
    const track = await admin
      .from("tracks")
      .insert({
        created_by: ownerId,
        domain_id: domain.data.id,
        slug: `rubric-test-${randomUUID()}`,
        title: "Rubric test",
        status: "draft",
        difficulty: "beginner",
      })
      .select("id")
      .single();
    if (track.error || !track.data) throw new Error("Could not create test track.");
    trackId = track.data.id;
    const milestone = await admin
      .from("milestones")
      .insert({
        track_id: trackId,
        position: 1,
        title: "Rubric test",
      })
      .select("id")
      .single();
    if (milestone.error || !milestone.data) throw new Error("Could not create test milestone.");
    const project = await admin
      .from("projects")
      .insert({
        milestone_id: milestone.data.id,
        title: "Rubric test",
        problem_statement: "Temporary test project.",
      })
      .select("id")
      .single();
    if (project.error || !project.data) throw new Error("Could not create test project.");
    projectId = project.data.id;
  }, 60_000);

  afterAll(async () => {
    if (reviewId) {
      const result = await admin.from("reviews").delete().eq("id", reviewId);
      if (result.error) throw result.error;
    }
    if (trackId) {
      const result = await admin.from("tracks").delete().eq("id", trackId);
      if (result.error) throw result.error;
    }
    for (const id of userIds) {
      await admin.from("members").delete().eq("id", id);
      const result = await admin.auth.admin.deleteUser(id);
      if (result.error) throw result.error;
    }
  }, 60_000);

  it("saves, reorders, preserves IDs and rolls back invalid saves", async () => {
    const save = (criteria: unknown) =>
      admin.rpc("save_project_rubric", {
        p_project: projectId,
        p_actor: ownerId,
        p_criteria: criteria,
      });
    expect(
      (
        await save([
          { name: "Design", weight: 40 },
          { name: "Quality", weight: 60 },
        ])
      ).error,
    ).toBeNull();
    const read = () =>
      admin
        .from("rubric_criteria")
        .select("id,name,weight,position")
        .eq("project_id", projectId)
        .order("position");
    const initial = await read();
    if (initial.error || !initial.data || initial.data.length !== 2)
      throw new Error("Missing saved criteria.");
    const [first, second] = initial.data;
    if (!first || !second) throw new Error("Missing saved criteria.");
    expect(
      (
        await save([
          { id: second.id, name: "Quality", weight: 60 },
          { id: first.id, name: "Design", weight: 40 },
        ])
      ).error,
    ).toBeNull();
    const reordered = await read();
    expect(reordered.data?.map((row) => row.id)).toEqual([second.id, first.id]);
    expect(
      (
        await save([
          { id: second.id, name: "Changed", weight: 60 },
          {
            id: "10000000-0000-4000-8000-000000000099",
            name: "Invalid",
            weight: 40,
          },
        ])
      ).error,
    ).not.toBeNull();
    expect((await read()).data).toEqual(reordered.data);
  });

  it("limits draft reads and prevents direct client writes or RPC calls", async () => {
    const ownerRead = await ownerClient
      .from("rubric_criteria")
      .select("id")
      .eq("project_id", projectId);
    const otherRead = await otherClient
      .from("rubric_criteria")
      .select("id")
      .eq("project_id", projectId);
    expect(ownerRead.error).toBeNull();
    expect(ownerRead.data?.length).toBe(2);
    expect(otherRead.data).toEqual([]);
    const write = await ownerClient.from("rubric_criteria").insert({
      project_id: projectId,
      position: 99,
      name: "Unauthorized",
      weight: 1,
    });
    expect(write.error).not.toBeNull();
    const rpc = await ownerClient.rpc("save_project_rubric", {
      p_project: projectId,
      p_actor: ownerId,
      p_criteria: [],
    });
    expect(rpc.error).not.toBeNull();
  });

  it("rolls back a save that removes a referenced criterion", async () => {
    const criteria = await admin
      .from("rubric_criteria")
      .select("id")
      .eq("project_id", projectId)
      .order("position");
    const criterion = criteria.data?.[0];
    if (criteria.error || !criterion) throw new Error("A saved criterion is required.");
    const attempt = await admin
      .from("project_attempts")
      .insert({
        project_id: projectId,
        member_id: otherId,
      })
      .select("id")
      .single();
    if (attempt.error || !attempt.data) throw new Error("Could not create test attempt.");
    const submission = await admin
      .from("submissions")
      .insert({
        attempt_id: attempt.data.id,
        member_id: otherId,
        repo_url: "https://example.test/repo",
      })
      .select("id")
      .single();
    if (submission.error || !submission.data) throw new Error("Could not create test submission.");
    const review = await admin
      .from("reviews")
      .insert({
        submission_id: submission.data.id,
        reviewer_id: ownerId,
      })
      .select("id")
      .single();
    if (review.error || !review.data) throw new Error("Could not create test review.");
    reviewId = review.data.id;
    const score = await admin
      .from("review_scores")
      .insert({ review_id: reviewId, criterion_id: criterion.id, score: 3 });
    if (score.error) throw score.error;
    const before = await admin
      .from("rubric_criteria")
      .select("*")
      .eq("project_id", projectId)
      .order("position");
    const result = await admin.rpc("save_project_rubric", {
      p_project: projectId,
      p_actor: ownerId,
      p_criteria: [],
    });
    expect(result.error?.code).toBe("23503");
    const after = await admin
      .from("rubric_criteria")
      .select("*")
      .eq("project_id", projectId)
      .order("position");
    expect(after.data).toEqual(before.data);
  });
});
