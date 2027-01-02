import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { admin } from "../../lib/supabase";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  studentId: z.string().trim().min(3, "Enter your student ID."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Za-z]/, "Password must contain a letter.")
    .regex(/\d/, "Password must contain a number."),
});

export const authRouter: Router = Router();

const signupRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 });
const meRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 600 });

authRouter.get("/me", meRateLimit, requireMember, (req, res) => {
  if (!req.member || !req.role) {
    throw new AppError(401, "unauthenticated", "Please sign in again.");
  }

  res.status(200).json({ role: req.role });
});

authRouter.post("/signup", signupRateLimit, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new AppError(
      422,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid input.",
    );
  }

  const { fullName, email, studentId, password } = parsed.data;

  // Accept university emails or emails found in the official PCIC roster.

  // Use the public anon key for Supabase Auth signup.
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!anonKey) {
    throw new AppError(500, "signup_failed", "SUPABASE_ANON_KEY is required for sign-up.");
  }

  const supabase = createClient(process.env.SUPABASE_URL ?? "http://127.0.0.1:54321", anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        student_id: studentId,
      },
    },
  });

  if (error) {
    if (error.code === "weak_password") {
      throw new AppError(
        422,
        "weak_password",
        "Password is too weak. Use at least 8 characters with letters and numbers.",
      );
    }

    if (error.code === "user_already_exists" || error.code === "email_exists") {
      throw new AppError(409, "email_taken", "An account with this email already exists.");
    }

    if (error.code === "over_email_send_rate_limit") {
      throw new AppError(
        429,
        "too_many_emails",
        "Too many verification emails. Please try again later.",
      );
    }

    throw new AppError(502, "signup_failed", "Could not create the account. Please try again.");
  }

  const user = data.user;

  if (!user) {
    throw new AppError(502, "signup_failed", "Could not create the account.");
  }

  if (user.identities?.length === 0) {
    throw new AppError(409, "email_taken", "An account with this email already exists.");
  }

  // New accounts remain pending until the eligibility process approves them.
  const { error: memberErr } = await admin.from("members").insert({
    id: user.id,
    email,
    full_name: fullName,
    student_id: studentId,
    status: "pending",
  });

  if (memberErr) {
    if (memberErr.code === "23505") {
      throw new AppError(
        409,
        "already_registered",
        "This student ID or email is already registered.",
      );
    }

    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);

    if (deleteErr) {
      throw new AppError(
        500,
        "signup_cleanup_failed",
        "Could not complete account creation. Please contact support.",
      );
    }

    throw new AppError(500, "signup_failed", "Could not save your details. Please try again.");
  }

  res.status(201).json({
    status: "verification_required",
    message: "We sent a 6-digit code to your email.",
  });
});
