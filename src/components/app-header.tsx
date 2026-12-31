import Link from "next/link";
import { LeagueSwitcher } from "@/components/league-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { listLeagues } from "@/lib/leagues/service";
import {
  pickSelectedLeagueId,
  readSelectedLeagueCookie,
} from "@/lib/selected-league";
import { getOptionalUser } from "@/lib/session";

export async function AppHeader() {
  const user = await getOptionalUser();
  const leagues = user ? await listLeagues(user.id) : [];
  const preferred = user ? await readSelectedLeagueCookie() : null;
  const selectedId = pickSelectedLeagueId(leagues, preferred);

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={
              user
                ? selectedId
                  ? `/leagues/${selectedId}`
                  : "/leagues"
                : "/"
            }
            className="shrink-0 font-heading text-lg font-semibold"
          >
            Daily League
          </Link>
          {user ? (
            <LeagueSwitcher
              leagues={leagues.map((league) => ({
                id: league.id,
                name: league.name,
              }))}
              selectedId={selectedId}
            />
          ) : null}
        </div>
        <nav className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link
                href="/leagues"
                className="text-muted-foreground hover:text-foreground"
              >
                My leagues
              </Link>
              {selectedId ? (
                <Link
                  href={`/leagues/${selectedId}/submit`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Submit
                </Link>
              ) : null}
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="text-muted-foreground hover:text-foreground"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="text-muted-foreground hover:text-foreground"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
