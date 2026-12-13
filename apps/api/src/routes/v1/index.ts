import { Router } from "express";

import { authRouter } from "./auth";
import { healthRouter } from "./health";
import { onboardingRouter } from "./onboarding";

export const v1Router: Router = Router();

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/onboarding", onboardingRouter);
