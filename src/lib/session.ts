import "server-only";

import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAuth, isAuthConfigured } from "@/lib/auth";

export async function getOptionalUser() {
  // Session cookies are request-time. Without this, Cache Components can
  // prerender a signed-out redirect and reuse it for signed-in visitors.
  await connection();
  if (!isAuthConfigured()) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

export async function requireUser(options?: { next?: string }) {
  const user = await getOptionalUser();
  if (!user) {
    const next = options?.next;
    redirect(
      next && next.startsWith("/") && !next.startsWith("//")
        ? `/sign-in?next=${encodeURIComponent(next)}`
        : "/sign-in",
    );
  }
  return user;
}
