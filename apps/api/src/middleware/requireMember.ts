import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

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

    const { data, error } = await admin.auth.getUser(token);

    if (error || !data.user) {
      next(new AppError(401, "unauthenticated", "Invalid or expired token."));
      return;
    }

    req.member = { id: data.user.id };
    req.role = "member";

    next();
  } catch {
    next(new AppError(500, "authentication_error", "Authentication failed."));
  }
};
