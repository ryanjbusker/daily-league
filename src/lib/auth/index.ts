import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
  addOAuthServerContext,
  APIError,
  createAuthMiddleware,
  getOAuthState,
} from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";
import {
  assertSignupAllowed,
  consumeSignupInvite,
  SignupError,
} from "@/lib/auth/invite";
import {
  assertInviteReadyForOAuthSignUp,
  assertOAuthNewUserAllowed,
  inviteCodeFromRequest,
  readOAuthInviteCode,
} from "@/lib/auth/oauth-invite";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { authSchema, profiles } from "@/lib/db/schema";
import { ensureBootstrapLeague, joinLeagueByInvite } from "@/lib/leagues/service";

export function isAuthConfigured(): boolean {
  return Boolean(process.env.BETTER_AUTH_SECRET) && isDatabaseConfigured();
}

function authBaseUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    "http://localhost:3000"
  );
}

function trustedOrigins(): string[] {
  const origins = new Set<string>();
  for (const value of [authBaseUrl(), process.env.RENDER_EXTERNAL_URL]) {
    if (!value) continue;
    try {
      const url = new URL(value);
      origins.add(url.origin);
      if (url.hostname === "localhost") {
        url.hostname = "127.0.0.1";
        origins.add(url.origin);
      } else if (url.hostname === "127.0.0.1") {
        url.hostname = "localhost";
        origins.add(url.origin);
      }
    } catch {
      // Ignore a malformed URL. Auth still uses the configured base URL.
    }
  }
  return [...origins];
}

function usernameFromUser(name: string, email: string, id: string): string {
  const source = name.trim() || email.split("@")[0] || "player";
  const slug = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `${slug || "player"}-${id.slice(0, 6)}`;
}

function googleSocialProvider() {
  if (!isGoogleOAuthConfigured()) return undefined;
  return {
    clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
    // Existing users can sign in without requestSignUp. New users must come
    // from the sign-up page with requestSignUp: true (and an invite when needed).
    disableImplicitSignUp: true,
  };
}

function createAuth() {
  const db = getDb();
  const google = googleSocialProvider();
  return betterAuth({
    baseURL: authBaseUrl(),
    trustedOrigins: trustedOrigins(),
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: true,
      // No email provider yet. Password reset stays off until Resend is wired
      // through src/lib/email.
    },
    ...(google
      ? {
          socialProviders: { google },
          account: {
            accountLinking: {
              enabled: true,
              trustedProviders: ["google"],
              // Password accounts are not email-verified (no mailer yet). Allow
              // Google with a matching verified email to link onto that account.
              requireLocalEmailVerified: false,
            },
          },
        }
      : {}),
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const email = typeof ctx.body?.email === "string" ? ctx.body.email : "";
          const inviteHeader =
            ctx.headers?.get("x-daily-league-invite") ??
            ctx.request?.headers.get("x-daily-league-invite") ??
            "";
          const inviteBody =
            typeof ctx.body?.inviteCode === "string" ? ctx.body.inviteCode : "";
          try {
            await assertSignupAllowed(email, inviteHeader || inviteBody || null);
          } catch (error) {
            const message =
              error instanceof SignupError ? error.message : "Signup is invite-only";
            throw new APIError("BAD_REQUEST", { message });
          }
          return;
        }

        if (ctx.path === "/sign-in/social") {
          const inviteCode = inviteCodeFromRequest({
            header:
              ctx.headers?.get("x-daily-league-invite") ??
              ctx.request?.headers.get("x-daily-league-invite"),
            additionalData: ctx.body?.additionalData,
          });
          if (inviteCode) {
            await addOAuthServerContext({ inviteCode });
          }
          if (ctx.body?.requestSignUp === true) {
            try {
              await assertInviteReadyForOAuthSignUp(inviteCode);
            } catch (error) {
              const message =
                error instanceof SignupError
                  ? error.message
                  : "Signup is invite-only";
              throw new APIError("BAD_REQUEST", { message });
            }
          }
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // Email/password sign-up is already gated in hooks.before.
            // OAuth new-user creates run during /callback/:id with OAuth state.
            const oauthState = await getOAuthState();
            if (!oauthState) return;

            const inviteCode = readOAuthInviteCode(oauthState.serverContext);
            try {
              await assertOAuthNewUserAllowed(
                user.email,
                Boolean(user.emailVerified),
                inviteCode,
              );
            } catch (error) {
              const message =
                error instanceof SignupError
                  ? error.message
                  : "Signup is invite-only";
              throw new APIError("BAD_REQUEST", { message });
            }
          },
          after: async (user) => {
            await db.insert(profiles).values({
              userId: user.id,
              username: usernameFromUser(user.name, user.email, user.id),
              displayName: user.name || user.email,
            });
            await ensureBootstrapLeague(user.id);
            const inviteCode = await consumeSignupInvite(user.email);
            if (inviteCode) {
              await joinLeagueByInvite(user.id, inviteCode);
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;

/**
 * Server-only Better Auth instance.
 * Secrets stay in process.env and are never exposed through NEXT_PUBLIC_ variables.
 */
export function getAuth() {
  if (!isAuthConfigured()) {
    throw new Error("Auth is not configured");
  }
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}

export async function getSessionUserId(headers: Headers): Promise<string | null> {
  if (!isAuthConfigured()) return null;
  const session = await getAuth().api.getSession({ headers });
  return session?.user.id ?? null;
}
