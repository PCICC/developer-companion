import { randomUUID } from "node:crypto";
import { Router } from "express";
import { CreateTrackSchema } from "@pcic/shared";

import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";

export const tracksRouter: Router = Router();

tracksRouter.post("/", requireMember, validateBody(CreateTrackSchema), async (req, res) => {
  const memberId = req.member?.id;
  const { title, domainId, summary, difficulty } = req.body as {
    title: string;
    domainId: string;
    summary: string;
    difficulty: "beginner" | "intermediate" | "advanced";
  };

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Sign in to create a track.");
  }

  // US-301 allows admins to create tracks in any domain.
  const isAdmin = req.role === "admin";

  if (!isAdmin) {
    // Only mentors may continue, and only in a domain they belong to.
    if (req.role !== "mentor") {
      throw new AppError(403, "forbidden", "Only mentors can create tracks.");
    }

   const { data: membership, error: membershipError } = await admin
     .from("member_domains")
     .select("domain_id")
     .eq("member_id", memberId)
     .eq("domain_id", domainId)
     .eq("role", "mentor")
     .maybeSingle();

    if (membershipError) {
      throw membershipError;
    }
    if (!membership) {
      throw new AppError(403, "forbidden", "You cannot create tracks in this domain.");
    }
  }

  const slugBase =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "track";
  const slug = `${slugBase}-${randomUUID()}`;

  const { data: track, error } = await admin
    .from("tracks")
    .insert({
      slug,
      title,
      domain_id: domainId,
      summary,
      difficulty,
      created_by: memberId,
      status: "draft",
    })
    .select("id,created_by,domain_id,slug,title,summary,difficulty,status,created_at,updated_at")
    .single();

  if (error?.code === "23503") {
    throw new AppError(422, "invalid_domain", "The selected domain does not exist.");
  }
  if (error || !track) {
    throw new AppError(500, "track_create_failed", "Could not create the track.");
  }

  res.status(201).json({ track });
});
