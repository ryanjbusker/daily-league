import { notFound } from "next/navigation";
import { LeagueNav } from "@/components/league-nav";
import { canManageLeague, getLeague, LeagueError } from "@/lib/leagues/service";
import {
  readSelectedLeagueCookie,
  writeSelectedLeagueCookie,
} from "@/lib/selected-league";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function LeagueLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ leagueId: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;

  let league;
  try {
    league = await getLeague(user.id, leagueId);
  } catch (error) {
    if (error instanceof LeagueError) notFound();
    throw error;
  }

  const preferred = await readSelectedLeagueCookie();
  if (preferred !== league.id) {
    await writeSelectedLeagueCookie(league.id);
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">{league.name}</h1>
        <LeagueNav leagueId={league.id} canManage={canManageLeague(league.role)} />
      </div>
      {children}
    </main>
  );
}
