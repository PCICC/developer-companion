interface EligibilityEmail {
  to: string;
  fullName: string;
  status: "approved" | "rejected";
  reason: string;
}

export async function sendEligibilityEmail({
  to,
  fullName,
  status,
  reason,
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
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text: message,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Resend email failed: ${error}`);
  }
}
