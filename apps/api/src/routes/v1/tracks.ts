import { randomUUID } from "node:crypto";
import { Router } from "express";

import { CreateTrackSchema } from "@pcic/shared";
import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";
import { validateBody } from "../../middleware/validate";

const TRACK_COLUMNS =
  "id,mentor_id,domain_id,title,summary,difficulty,status,created_at,updated_at";

const requireMentor: import("express").RequestHandler = (req, _res, next) => {
  if (!req.member || !req.domains?.some((domain) => domain.role === "mentor")) {
    next(new AppError(403, "mentor_required", "A mentor account is required."));
    return;
  }
  next();
};

function trackSlug(title: string, id: string): string {
  const slugBase =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "track";
  return `${slugBase}-${id}`;
}

export const tracksRouter: Router = Router();

tracksRouter.post(
  "/",
  requireMember,
  requireMentor,
  validateBody(CreateTrackSchema),
  async (req, res) => {
    const member = req.member;
    if (!member) {
      throw new AppError(401, "unauthenticated", "A valid bearer token is required.");
    }

    const { title, domainId, summary, difficulty } = req.body;
    const mentorsDomain = req.domains?.some(
      (domain) => domain.id === domainId && domain.role === "mentor",
    );
    if (!mentorsDomain) {
      throw new AppError(
        403,
        "domain_forbidden",
        "You can only create tracks in a domain you mentor.",
      );
    }

    const id = randomUUID();
    const { data: track, error } = await admin
      .from("tracks")
      .insert({
        id,
        mentor_id: member.id,
        created_by: member.id,
        domain_id: domainId,
        slug: trackSlug(title, id),
        title,
        summary,
        difficulty,
        status: "draft",
      })
      .select(TRACK_COLUMNS)
      .single();

    if (error) {
      throw new AppError(500, "track_create_failed", "Could not create the track.");
    }
    res.status(201).json({ track });
  },
);

tracksRouter.get("/mine", requireMember, requireMentor, async (req, res) => {
  const member = req.member;
  if (!member) {
    throw new AppError(401, "unauthenticated", "A valid bearer token is required.");
  }

  const { data: tracks, error } = await admin
    .from("tracks")
    .select(TRACK_COLUMNS)
    .eq("mentor_id", member.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError(500, "tracks_load_failed", "Could not load your tracks.");
  }
  res.json({ tracks });
});
