import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

/**
 * Verifies the Supabase Bearer JWT, rejects deactivated accounts,
 * and attaches req.member and req.role for downstream handlers.
 */
export const requireMember: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      next(new AppError(401, "unauthenticated", "Authentication token is required."));
      return;
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      next(new AppError(401, "unauthenticated", "Authentication token is required."));
      return;
    }

    // Verify the Supabase authentication token.
    const { data, error } = await admin.auth.getUser(token);

    if (error || !data.user) {
      next(new AppError(401, "unauthenticated", "Invalid or expired token."));
      return;
    }

    // Retrieve member status and administrator privileges.
    const { data: member, error: memberError } = await admin
      .from("members")
      .select("id, status, is_admin")
      .eq("id", data.user.id)
      .maybeSingle();

    if (memberError) {
      throw memberError;
    }

    // Prevent deactivated accounts from accessing protected routes.
    if (member?.status === "deactivated") {
      next(new AppError(403, "account_deactivated", "Your account has been deactivated."));
      return;
    }

    // Attach authenticated member information to the request.
    req.member = { id: data.user.id };
    req.role = member?.is_admin ? "admin" : "member";

    next();
  } catch (error) {
    next(error);
  }
};
