import { QuickSubmit } from "@/components/quick-submit";
import { SubmitScoreForm } from "@/components/submit-score-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isVisionConfigured } from "@/lib/ingest/vision";
import { listLeagueGames } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function SubmitPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{
    error?: string;
    paste?: string;
    from?: string;
    auto?: string;
  }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { error, paste, from, auto } = await searchParams;
  const games = (await listLeagueGames(user.id, leagueId))
    .filter((game) => game.active)
    .map((game) => ({
      gameId: game.gameId,
      name: game.name,
      inputKind: game.inputKind,
      scoringKind: game.scoringKind,
    }));
  const today = leagueGameDate();
  const visionEnabled = isVisionConfigured();
  const fromShareTarget = from === "share_target";

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Quick submit</CardTitle>
          <CardDescription>
            Paste one or more share texts from Krillion, Noillirk, Fermi, MapTap,
            or a custom game with a parser. Preview normalized scores, then
            confirm all. Mobile-first — this is the main way to enter scores.
            {fromShareTarget
              ? " Shared from another app — preview is ready below."
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {games.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No games are enabled in this league yet.
            </p>
          ) : (
            <QuickSubmit
              leagueId={leagueId}
              visionEnabled={visionEnabled}
              initialText={paste ?? ""}
              autoConfirm={auto === "1"}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manual entry</CardTitle>
          <CardDescription>
            Fallback when a share will not parse. Game dates use Central Time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {games.length === 0 ? null : (
            <SubmitScoreForm
              leagueId={leagueId}
              games={games}
              today={today}
              error={error}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
