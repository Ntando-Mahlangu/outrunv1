import { withRetry, HttpError } from "@/lib/resilience/retry";

const FROM = process.env.EMAIL_FROM ?? "Outrun <noreply@outrunv1.online>";
const RESEND_API_KEY = process.env.RESEND_API_KEY;

type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
};

/**
 * Single outbound-email seam so the provider can be swapped without
 * touching call sites (Article X). Falls back to logging in development
 * so auth flows are fully exercisable before a Resend key exists.
 */
export async function sendEmail({ to, subject, text }: SendEmailInput) {
  if (!RESEND_API_KEY) {
    console.log(
      `[dev email] to=${to} subject="${subject}"\n${text}\n`,
    );
    return;
  }

  await withRetry(async () => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM, to, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new HttpError(`Failed to send email: ${response.status} ${body}`, response.status);
    }
  });
}
