import type { CompleteMilestoneResponse, MemberMilestonesResponse } from "@pcic/shared";
import { createClient } from "../supabase/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    return null;
  }
  return data.session.access_token;
}

export async function fetchMemberMilestones(
  accessToken: string,
): Promise<MemberMilestonesResponse> {
  const response = await fetch(`${API_URL}/api/v1/milestones`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? "Could not load milestones.");
  }

  return (await response.json()) as MemberMilestonesResponse;
}

export async function completeMilestone(
  accessToken: string,
  milestoneId: string,
): Promise<CompleteMilestoneResponse> {
  const response = await fetch(
    `${API_URL}/api/v1/milestones/${encodeURIComponent(milestoneId)}/complete`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? "Could not mark milestone complete.");
  }

  return (await response.json()) as CompleteMilestoneResponse;
}
