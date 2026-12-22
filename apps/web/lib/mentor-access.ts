import { redirect } from "next/navigation";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function requireMentorDomain() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/login");

  const { data: memberships, error: membershipsError } = await supabase
    .from("member_domains")
    .select("domain_id,is_primary")
    .eq("member_id", user.id)
    .eq("role", "mentor")
    .order("is_primary", { ascending: false });
  if (membershipsError) throw membershipsError;

  const membership = memberships[0];
  if (!membership) notFound();

  const { data: domain, error: domainError } = await supabase
    .from("domains")
    .select("id,name")
    .eq("id", membership.domain_id)
    .single();
  if (domainError) throw domainError;

  return { domainId: domain.id, domainName: domain.name };
}
