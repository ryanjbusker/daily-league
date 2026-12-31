import "server-only";

import { cookies } from "next/headers";

import { pickSelectedLeagueId } from "@/lib/selected-league-client";

export { pickSelectedLeagueId };
export const SELECTED_LEAGUE_COOKIE = "dl_selected_league";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export async function readSelectedLeagueCookie(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(SELECTED_LEAGUE_COOKIE)?.value?.trim();
  return value || null;
}

export async function writeSelectedLeagueCookie(leagueId: string): Promise<void> {
  const store = await cookies();
  store.set(SELECTED_LEAGUE_COOKIE, leagueId, {
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    httpOnly: false,
  });
}
