import { assertSignupAllowed, SignupError } from "@/lib/auth/invite";
import { getPool } from "@/lib/db/client";

/**
 * Read the invite code stashed in Better Auth OAuth serverContext.
 * Client-supplied additionalData is never trusted here — only serverContext.
 */
export function readOAuthInviteCode(
  serverContext: Record<string, unknown> | null | undefined,
): string | null {
  const value = serverContext?.inviteCode;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Early check before redirecting to Google when the client requested sign-up.
 * Validates that an invite exists when leagues already exist. Does not write
 * signup_invites — that happens later once Google returns a verified email.
 */
export async function assertInviteReadyForOAuthSignUp(
  inviteCode: string | null,
): Promise<void> {
  const pool = getPool();
  const leagues = await pool.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM leagues",
  );
  const leagueCount = Number(leagues.rows[0]?.count ?? "0");

  if (leagueCount === 0) {
    return;
  }

  const code = inviteCode?.trim();
  if (!code) {
    throw new SignupError("An invite code is required to create an account");
  }

  const league = await pool.query<{ id: string }>(
    "SELECT id FROM leagues WHERE invite_code = $1",
    [code],
  );
  if (!league.rows[0]?.id) {
    throw new SignupError("That invite code is not valid");
  }
}

/**
 * Gate for brand-new Google users (user.create.before during OAuth callback).
 * Existing users never hit this — they sign in or link by verified email.
 */
export async function assertOAuthNewUserAllowed(
  email: string,
  emailVerified: boolean,
  inviteCode: string | null,
): Promise<void> {
  if (!emailVerified) {
    throw new SignupError("Google email must be verified");
  }
  await assertSignupAllowed(email, inviteCode);
}

export function inviteCodeFromRequest(input: {
  header?: string | null;
  additionalData?: unknown;
}): string | null {
  const fromHeader = input.header?.trim();
  if (fromHeader) return fromHeader;

  if (
    input.additionalData &&
    typeof input.additionalData === "object" &&
    input.additionalData !== null &&
    "inviteCode" in input.additionalData
  ) {
    const value = (input.additionalData as { inviteCode?: unknown }).inviteCode;
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}
