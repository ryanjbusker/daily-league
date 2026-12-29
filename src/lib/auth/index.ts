import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { authSchema, profiles } from "@/lib/db/schema";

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

function usernameFromUser(name: string, email: string, id: string): string {
  const source = name.trim() || email.split("@")[0] || "player";
  const slug = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `${slug || "player"}-${id.slice(0, 6)}`;
}

function createAuth() {
  const db = getDb();
  return betterAuth({
    baseURL: authBaseUrl(),
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await db.insert(profiles).values({
              userId: user.id,
              username: usernameFromUser(user.name, user.email, user.id),
              displayName: user.name || user.email,
            });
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
