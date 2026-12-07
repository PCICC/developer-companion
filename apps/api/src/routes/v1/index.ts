import { Router } from "express";

import { authRouter } from "./auth";
import { eligibilityRouter } from "./eligibility";
import { healthRouter } from "./health";

export const v1Router: Router = Router();

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/eligibility", eligibilityRouter);
