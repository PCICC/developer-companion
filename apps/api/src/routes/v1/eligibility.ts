import { Router } from "express";

import { admin } from "../../lib/supabase";
import { sendEligibilityEmail } from "../../lib/email";
import { AppError } from "../../middleware/error";
import { requireMember } from "../../middleware/requireMember";

export const eligibilityRouter: Router = Router();

// Process the applicant against the official PCIC roster
// and send an approval or rejection notification.
eligibilityRouter.post("/process", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const { data, error } = await admin.rpc("process_pcic_application", {
    p_member_id: memberId,
  });

  if (error || !data) {
    throw new AppError(
      500,
      "eligibility_processing_failed",
      "Could not process your PCIC application.",
    );
  }

  const decision = data as {
    application_id: string;
    status: "approved" | "rejected" | "pending";
    reason: string;
  };

  if (!decision.application_id || !["approved", "rejected", "pending"].includes(decision.status)) {
    throw new AppError(500, "invalid_eligibility_result", "The eligibility result was invalid.");
  }
  if (decision.status === "pending") {
    return res.status(200).json({
      ...decision,
      emailNotification: "not_required",
    });
  }
  // Retrieve the applicant's email and name.
  const { data: member, error: memberError } = await admin
    .from("members")
    .select("email, full_name")
    .eq("id", memberId)
    .single();

  if (memberError || !member) {
    throw new AppError(500, "member_details_failed", "Could not retrieve applicant details.");
  }

  // Create the notification record if it does not exist.
  const { error: insertError } = await admin.from("application_email_notifications").upsert(
    {
      application_id: decision.application_id,
      status: decision.status,
    },
    {
      onConflict: "application_id,status",
      ignoreDuplicates: true,
    },
  );

  if (insertError) {
    throw new AppError(
      500,
      "notification_tracking_failed",
      "Could not prepare the email notification.",
    );
  }

  // Atomically claim the notification.
  // Only one request can claim an unsent notification.
  const { data: notification, error: claimError } = await admin
    .from("application_email_notifications")
    .update({
      sending_started_at: new Date().toISOString(),
      last_error: null,
    })
    .eq("application_id", decision.application_id)
    .eq("status", decision.status)
    .is("sent_at", null)
    .is("sending_started_at", null)
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new AppError(
      500,
      "notification_claim_failed",
      "Could not prepare the email notification.",
    );
  }

  // An existing request already sent or is sending this notification.
  if (!notification) {
    return res.status(200).json({
      ...decision,
      emailNotification: "already_sent_or_in_progress",
    });
  }

  try {
    await sendEligibilityEmail({
      to: member.email,
      fullName: member.full_name,
      status: decision.status,
      reason: decision.reason,
      applicationId: decision.application_id,
    });

    const { error: sentError } = await admin
      .from("application_email_notifications")
      .update({
        sent_at: new Date().toISOString(),
        sending_started_at: null,
        last_error: null,
      })
      .eq("id", notification.id);

    if (sentError) {
      throw new Error("Email sent, but notification status could not be saved.");
    }

    return res.status(200).json({
      ...decision,
      emailNotification: "sent",
    });
  } catch (emailError) {
    const message =
      emailError instanceof Error ? emailError.message : "Unknown email delivery error.";

    await admin
      .from("application_email_notifications")
      .update({
        sending_started_at: null,
        last_error: message,
      })
      .eq("id", notification.id);

    // Eligibility remains valid even if email delivery fails.
    return res.status(200).json({
      ...decision,
      emailNotification: "failed",
    });
  }
});

// Get the logged-in applicant's application status.
eligibilityRouter.get("/status", requireMember, async (req, res) => {
  const memberId = req.member?.id;

  if (!memberId) {
    throw new AppError(401, "unauthenticated", "Please log in.");
  }

  const { data, error } = await admin
    .from("applications")
    .select("status, decision_reason, created_at, decided_at")
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new AppError(
      500,
      "application_status_failed",
      "Could not retrieve your application status.",
    );
  }

  if (!data) {
    const { data: member, error: memberError } = await admin
      .from("members")
      .select("status")
      .eq("id", memberId)
      .maybeSingle();

    if (memberError) {
      throw new AppError(500, "member_status_failed", "Could not retrieve your membership status.");
    }

    if (member?.status === "active") {
      return res.status(200).json({
        status: "approved",
        reason: "Your PCIC membership is active.",
        createdAt: null,
        decidedAt: null,
      });
    }

    throw new AppError(404, "application_not_found", "No application was found.");
  }

  res.status(200).json({
    status: data.status,
    reason: data.decision_reason,
    createdAt: data.created_at,
    decidedAt: data.decided_at,
  });
});
