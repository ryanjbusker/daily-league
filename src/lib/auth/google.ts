/**
 * Google OAuth is optional. When either credential is missing the provider is
 * omitted from Better Auth and the UI hides "Continue with Google".
 *
 * Credentials stay server-only — never expose them as NEXT_PUBLIC_ vars.
 */
export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

/** Path Better Auth registers for the Google OAuth redirect. */
export const GOOGLE_OAUTH_CALLBACK_PATH = "/api/auth/callback/google";

export function googleOAuthCallbackUrl(baseUrl: string): string {
  const origin = baseUrl.replace(/\/$/, "");
  return `${origin}${GOOGLE_OAUTH_CALLBACK_PATH}`;
}
