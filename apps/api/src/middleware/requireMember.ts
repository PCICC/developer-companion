import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

export const requireMember: RequestHandler = async (req, _res, next) => {
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      throw new AppError(401, "unauthenticated", "A valid bearer token is required.");
    }

    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError) {
      if (authError.status === 401 || authError.status === 403) {
        throw new AppError(401, "unauthenticated", "The access token is invalid or expired.");
      }
      throw new AppError(503, "authentication_unavailable", "Could not verify the access token.");
    }
    if (!authData.user) {
      throw new AppError(401, "unauthenticated", "The access token is invalid or expired.");
    }

    const { data: member, error: memberError } = await admin
      .from("members")
      .select("id,status,is_admin")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (memberError) {
      throw new AppError(500, "member_lookup_failed", "Could not load the member account.");
    }
    if (!member || member.status !== "active") {
      throw new AppError(403, "inactive_member", "An active member account is required.");
    }

    const { data: memberships, error: membershipsError } = await admin
      .from("member_domains")
      .select("domain_id,role,is_primary")
      .eq("member_id", authData.user.id);
    if (membershipsError) {
      throw new AppError(500, "domain_lookup_failed", "Could not load domain memberships.");
    }

    const domains = memberships.map((membership) => ({
      id: membership.domain_id,
      role: membership.role,
      isPrimary: membership.is_primary,
    }));
    req.member = { id: member.id };
    req.domains = domains;
    req.role = member.is_admin
      ? "admin"
      : domains.some((domain) => domain.role === "mentor")
        ? "mentor"
        : "member";
    next();
  } catch (error) {
    next(error);
  }
};
