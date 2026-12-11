interface EligibilityEmail {
  to: string;
  fullName: string;
  status: "approved" | "rejected";
  reason: string;
  applicationId: string;
}

export async function sendEligibilityEmail({
  to,
  fullName,
  status,
  reason,
  applicationId,
}: EligibilityEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("Resend email configuration is missing.");
  }

  const approved = status === "approved";

  const subject = approved
    ? "Your PCIC membership has been approved!"
    : "PCIC membership application update";

  const message = approved
    ? `Hello ${fullName},

Congratulations! Your PCIC membership application has been approved.

${reason}

You can now log in to the PCIC Developer Companion.

Welcome to PCIC!`
    : `Hello ${fullName},

Thank you for applying to join PCIC.

Unfortunately, your application was not approved.

Reason: ${reason}

Thank you for your interest in PCIC.`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `pcic-eligibility-${status}-${applicationId}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text: message,
    }),
  });
  const result = await response.json();

  console.log("Resend response:", result);

  if (!response.ok) {
    throw new Error(`Resend email failed: ${JSON.stringify(result)}`);
  }
}
