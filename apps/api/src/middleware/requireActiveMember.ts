import type { RequestHandler } from "express";

import { admin } from "../lib/supabase";
import { AppError } from "./error";

export const requireActiveMember: RequestHandler = async (req, _res, next) => {
  try {
    const memberId = req.member?.id;

    if (!memberId) {
      throw new AppError(401, "unauthenticated", "Please log in.");
    }

    const { data, error } = await admin
      .from("members")
      .select("status")
      .eq("id", memberId)
      .single();

    if (error || !data) {
      throw new AppError(403, "member_not_found", "Membership record not found.");
    }

    if (data.status !== "active") {
      throw new AppError(
        403,
        "membership_not_active",
        "Your membership is not active. You cannot access this feature.",
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};
