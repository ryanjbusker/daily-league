import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatWeightBadge,
  leagueLeaderboard,
} from "@/lib/leaderboard/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function LeaderboardPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { rows, games } = await leagueLeaderboard(user.id, leagueId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leaderboard</CardTitle>
        <CardDescription>
          Overall score is the weighted average of submitted normalized scores
          using each game&apos;s current weight. Changing a weight updates the
          overall immediately; per-game normalized scores stay as stored until
          you re-score. Missing games are left out. Eligible at 50% participation.
        </CardDescription>
        {games.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {games.map((game) => (
              <span
                key={game.gameId}
                className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground"
              >
                {game.name}
                <span className="font-mono text-foreground/80">
                  {formatWeightBadge(game.weight)}
                </span>
              </span>
            ))}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="hidden grid-cols-4 gap-2 border-b border-border pb-2 text-sm text-muted-foreground sm:grid">
          <p>Player</p>
          <p>Score</p>
          <p>Participation</p>
          <p>Status</p>
        </div>
        {rows.map((row) => (
          <div
            key={row.userId}
            className="grid grid-cols-2 gap-2 border-b border-border/70 pb-3 sm:grid-cols-4"
          >
            <div>
              <p className="text-xs text-muted-foreground sm:hidden">Player</p>
              <p>{row.displayName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground sm:hidden">Score</p>
              <p className="tabular-nums">
                {row.score === null ? "—" : row.score.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground sm:hidden">Participation</p>
              <p className="tabular-nums">
                {row.participation === null
                  ? "—"
                  : `${Math.round(row.participation * 100)}%`}
                <span className="ml-2 text-muted-foreground">
                  {row.submitted}/{row.expected}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground sm:hidden">Status</p>
              <p>{row.eligible ? "Eligible" : "Not yet eligible"}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
