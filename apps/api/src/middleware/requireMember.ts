import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

/**
 * Verifies the Supabase Bearer JWT, rejects deactivated accounts, and attaches
 * `req.member` and `req.role` for downstream handlers.
 */
export const requireMember: RequestHandler = async (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    next(new AppError(401, "unauthenticated", "Sign in to continue."));
    return;
  }

  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) {
      next(new AppError(401, "unauthenticated", "Your session has expired. Sign in again."));
      return;
    }

    const { data: member, error: memberError } = await admin
      .from("members")
      .select("id, status, is_admin")
      .eq("id", data.user.id)
      .maybeSingle();

    if (memberError) throw memberError;
    if (member?.status === "deactivated") {
      next(new AppError(403, "account_deactivated", "Your account has been deactivated."));
      return;
    }

    req.member = { id: data.user.id };
    req.role = member?.is_admin ? "admin" : "member";
    next();
  } catch (error) {
    next(error);
  }
};
