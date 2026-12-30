import { getPool } from "@/lib/db/client";

export class SignupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SignupError";
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function configuredOwnerEmail(): string | null {
  const value = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return value ? value : null;
}

/**
 * Invite-only signup.
 *
 * Bootstrap, the simplest safe rule:
 * - If OWNER_EMAIL is set, only that email may register before any league exists.
 * - If OWNER_EMAIL is unset, the first registered account may do that.
 * - After the first league exists, every new account needs a league invite code.
 *
 * The first league is created for that bootstrap account, which becomes its owner.
 */
export async function assertSignupAllowed(
  email: string,
  inviteCode: string | null,
): Promise<{ bootstrap: boolean; leagueId: string | null }> {
  const pool = getPool();
  const leagues = await pool.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM leagues",
  );
  const leagueCount = Number(leagues.rows[0]?.count ?? "0");

  if (leagueCount === 0) {
    const ownerEmail = configuredOwnerEmail();
    if (ownerEmail && normalizeEmail(email) !== ownerEmail) {
      throw new SignupError(
        "The first account must use the configured owner email",
      );
    }
    return { bootstrap: true, leagueId: null };
  }

  const code = inviteCode?.trim();
  if (!code) {
    throw new SignupError("An invite code is required to create an account");
  }

  const league = await pool.query<{ id: string }>(
    "SELECT id FROM leagues WHERE invite_code = $1",
    [code],
  );
  const leagueId = league.rows[0]?.id;
  if (!leagueId) {
    throw new SignupError("That invite code is not valid");
  }

  await pool.query(
    `INSERT INTO signup_invites (email, invite_code)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE
       SET invite_code = EXCLUDED.invite_code, created_at = now()`,
    [normalizeEmail(email), code],
  );
  return { bootstrap: false, leagueId };
}

export async function consumeSignupInvite(email: string): Promise<string | null> {
  const result = await getPool().query<{ invite_code: string }>(
    `DELETE FROM signup_invites
     WHERE email = $1
     RETURNING invite_code`,
    [normalizeEmail(email)],
  );
  return result.rows[0]?.invite_code ?? null;
}
