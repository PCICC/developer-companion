import { Router } from "express";

import { authRouter } from "./auth";
import { eligibilityRouter } from "./eligibility";
import { healthRouter } from "./health";
import { milestonesRouter } from "./milestones";
import { onboardingRouter } from "./onboarding";
import { profileRouter } from "./profile";
import { rubricsRouter } from "./rubrics";
import { tracksRouter } from "./tracks";
import { projectsRouter } from "./projects";
/**
 * API v1 router, mounted at /api/v1 by src/index.ts.
 *
 * Convention for adding a route:
 *   1. Create src/routes/v1/<feature>.ts exporting a Router.
 *   2. Validate input with shared schemas.
 *   3. Protect private/mutating routes with requireMember.
 *   4. Mount the router here.
 */
export const v1Router: Router = Router();

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/eligibility", eligibilityRouter);
v1Router.use("/milestones", milestonesRouter);
v1Router.use("/profile", profileRouter);
v1Router.use("/onboarding", onboardingRouter);
v1Router.use("/tracks", tracksRouter);
v1Router.use("/projects", projectsRouter);
v1Router.use("/projects", rubricsRouter);
