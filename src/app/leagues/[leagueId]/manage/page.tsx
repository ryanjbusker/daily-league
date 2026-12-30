import Link from "next/link";
import { notFound } from "next/navigation";
import {
  reviewCorrectionAction,
  setGameActiveAction,
  verifyIdentityAction,
} from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listManagedLeagueGames } from "@/lib/games/manage";
import { listLeagueMemberIdentities } from "@/lib/ingest/identities";
import {
  canManageLeague,
  getLeague,
} from "@/lib/leagues/service";
import { listPendingCorrections } from "@/lib/results/service";
import { requireUser } from "@/lib/session";
import { cn } from "cn";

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

  const games = await listManagedLeagueGames(user.id, leagueId);
  const corrections = await listPendingCorrections(user.id, leagueId);
  const identities = await listLeagueMemberIdentities(user.id, leagueId);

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
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Games</CardTitle>
            <CardDescription>
              Enable games, set weights, and edit scoring. Keep at least one on.
            </CardDescription>
          </div>
          <Link
            href={`/leagues/${leagueId}/manage/games/new`}
            className={cn(buttonVariants())}
          >
            Add game
          </Link>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {games.map((game) => (
            <div
              key={game.gameId}
              className="flex flex-col gap-3 border-b border-border/70 pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {game.name}
                  {game.isCatalog ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      catalog
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  {game.active ? "enabled" : "disabled"} · weight {game.weight} · v
                  {game.formulaVersion} · {game.scoringKind}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/leagues/${leagueId}/manage/games/${game.gameId}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Edit
                </Link>
                <form action={setGameActiveAction}>
                  <input type="hidden" name="leagueId" value={leagueId} />
                  <input type="hidden" name="gameId" value={game.gameId} />
                  <input
                    type="hidden"
                    name="active"
                    value={game.active ? "false" : "true"}
                  />
                  <Button type="submit" variant="outline" size="sm">
                    {game.active ? "Disable" : "Enable"}
                  </Button>
                </form>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Member identities</CardTitle>
          <CardDescription>
            Confirm phone/email/Teams ids so channel adapters can attribute
            inbound shares. Marking verified is enough until OTP email exists.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {identities.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No linked identities yet. Members add them on the leagues profile
              section.
            </p>
          ) : (
            identities.map((identity) => (
              <div
                key={identity.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 text-sm"
              >
                <div>
                  <p className="font-medium">{identity.displayName}</p>
                  <p className="text-muted-foreground">
                    {identity.kind} · <span className="font-mono">{identity.value}</span>
                    {identity.verifiedAt ? " · verified" : " · pending"}
                  </p>
                </div>
                {identity.verifiedAt ? null : (
                  <form action={verifyIdentityAction}>
                    <input type="hidden" name="leagueId" value={leagueId} />
                    <input type="hidden" name="identityId" value={identity.id} />
                    <Button type="submit" size="sm" variant="outline">
                      Confirm
                    </Button>
                  </form>
                )}
              </div>
            ))
          )}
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
