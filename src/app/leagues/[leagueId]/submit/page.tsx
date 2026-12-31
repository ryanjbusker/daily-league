import { QuickSubmit } from "@/components/quick-submit";
import { SubmitScoreForm } from "@/components/submit-score-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isVisionConfigured } from "@/lib/ingest/vision";
import { listLeagueGames, listLeagues } from "@/lib/leagues/service";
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
  const memberships = await listLeagues(user.id);
  const leagueOptions = memberships.map((league) => ({
    id: league.id,
    name: league.name,
  }));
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
            Paste a share from Krillion, Noillirk, Fermi, MapTap, or a custom
            game with a parser. By default the score is saved in{" "}
            <strong>every league</strong> you belong to where that game is
            enabled — use Choose leagues to narrow it. Preview shows per-league
            results (saved / already submitted / game not in league).
            {fromShareTarget
              ? " Shared from another app — preview is ready below."
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {games.length === 0 && memberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Join a league before submitting scores.
            </p>
          ) : (
            <QuickSubmit
              leagueId={leagueId}
              leagues={leagueOptions}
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
            Fallback when a share will not parse. Saves to every selected
            league where the game is enabled. Game dates use Central Time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {games.length === 0 ? null : (
            <SubmitScoreForm
              leagueId={leagueId}
              leagues={leagueOptions}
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
