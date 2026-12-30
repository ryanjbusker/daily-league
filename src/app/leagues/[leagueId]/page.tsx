import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { leagueLeaderboard } from "@/lib/leaderboard/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function LeaderboardPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const rows = await leagueLeaderboard(user.id, leagueId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leaderboard</CardTitle>
        <CardDescription>
          Score is the weighted average of submitted normalized scores. Missing
          games are left out. A player is eligible at 50% participation.
        </CardDescription>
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
