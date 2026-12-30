import { SubmitScoreForm } from "@/components/submit-score-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listLeagueGames } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function SubmitPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { error } = await searchParams;
  const games = (await listLeagueGames(user.id, leagueId))
    .filter((game) => game.active)
    .map((game) => ({
      gameId: game.gameId,
      name: game.name,
      inputKind: game.inputKind,
      scoringKind: game.scoringKind,
    }));
  const today = leagueGameDate();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Submit a score</CardTitle>
        <CardDescription>
          Enter the raw daily score. The league stores the normalized 0–100
          score and the formula version used. Game dates use Central Time.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {games.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No games are enabled in this league yet.
          </p>
        ) : (
          <SubmitScoreForm
            leagueId={leagueId}
            games={games}
            today={today}
            error={error}
          />
        )}
      </CardContent>
    </Card>
  );
}
