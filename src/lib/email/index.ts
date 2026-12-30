/**
 * Outbound email hook.
 *
 * No provider is configured yet, so verification and password-reset mail are
 * not sent. When Resend is added, implement `sendEmail` with the Resend API
 * and pass it to Better Auth as `emailVerification.sendVerificationEmail`
 * and `emailAndPassword.sendResetPassword`. Keep the API key server-only.
 */

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(message: OutboundEmail): Promise<void> {
  if (!isEmailConfigured()) {
    throw new Error("Email is not configured");
  }
  // Resend lands here. Do not log the message body or the API key.
  void message;
  throw new Error("Resend is not wired yet");
}
