import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

export const requireMember: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      throw new AppError(401, "unauthenticated", "Please log in to continue.");
    }

    const token = authorization.slice("Bearer ".length).trim();

    if (!token) {
      throw new AppError(401, "unauthenticated", "Authentication token is missing.");
    }

    // Verify the access token with Supabase.
    const { data, error } = await admin.auth.getUser(token);

    if (error || !data.user) {
      throw new AppError(
        401,
        "unauthenticated",
        "Your session is invalid or expired. Please log in again.",
      );
    }

    // Attach the authenticated user's ID to the Express request.
    req.member = { id: data.user.id };
    req.role = "member";

    next();
  } catch (error) {
    next(error);
  }
};
