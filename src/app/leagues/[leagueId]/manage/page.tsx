import { notFound } from "next/navigation";
import { reviewCorrectionAction, setGameActiveAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  canManageLeague,
  getLeague,
  listLeagueGames,
} from "@/lib/leagues/service";
import { listPendingCorrections } from "@/lib/results/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { error } = await searchParams;
  const league = await getLeague(user.id, leagueId);
  if (!canManageLeague(league.role)) notFound();

  const games = await listLeagueGames(user.id, leagueId);
  const corrections = await listPendingCorrections(user.id, leagueId);

  return (
    <div className="flex flex-col gap-4">
      <FormError message={error} />
      <Card>
        <CardHeader>
          <CardTitle>Invite code</CardTitle>
          <CardDescription>
            Share this code so friends can sign up and join this league.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-lg tracking-wide">{league.inviteCode}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Games</CardTitle>
          <CardDescription>All four games start enabled. Keep at least one on.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {games.map((game) => (
            <form
              key={game.gameId}
              action={setGameActiveAction}
              className="flex items-center justify-between gap-3"
            >
              <input type="hidden" name="leagueId" value={leagueId} />
              <input type="hidden" name="gameId" value={game.gameId} />
              <input type="hidden" name="active" value={game.active ? "false" : "true"} />
              <span>
                {game.name} · {game.active ? "enabled" : "disabled"}
              </span>
              <Button type="submit" variant="outline" size="sm">
                {game.active ? "Disable" : "Enable"}
              </Button>
            </form>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pending corrections</CardTitle>
          <CardDescription>
            Approving a correction replaces the active score. The old row stays
            in history as superseded.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {corrections.length === 0 ? (
            <p className="text-sm text-muted-foreground">No corrections waiting.</p>
          ) : (
            corrections.map((correction) => (
              <div key={correction.id} className="flex flex-col gap-2 border-b border-border/70 pb-3">
                <p>
                  {correction.playerName} · {correction.gameName} · {correction.gameDate}
                </p>
                <p className="text-sm text-muted-foreground">
                  {correction.currentRaw} → {correction.proposedRaw} (
                  {Number(correction.proposedNormalized).toFixed(2)})
                </p>
                <div className="flex gap-2">
                  <form action={reviewCorrectionAction}>
                    <input type="hidden" name="leagueId" value={leagueId} />
                    <input type="hidden" name="correctionId" value={correction.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <Button type="submit" size="sm">
                      Approve
                    </Button>
                  </form>
                  <form action={reviewCorrectionAction}>
                    <input type="hidden" name="leagueId" value={leagueId} />
                    <input type="hidden" name="correctionId" value={correction.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <Button type="submit" size="sm" variant="outline">
                      Reject
                    </Button>
                  </form>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
