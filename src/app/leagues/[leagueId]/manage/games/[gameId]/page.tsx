import { notFound } from "next/navigation";
import {
  previewGameRescoreAction,
  updateGameAction,
} from "@/app/actions";
import { GameForm } from "@/components/game-form";
import { RescorePastButton } from "@/components/rescore-past-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getGameEditorModel } from "@/lib/games/manage";
import { canManageLeague, getLeague, LeagueError } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function EditGamePage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string; gameId: string }>;
  searchParams: Promise<{ rescored?: string; saved?: string }>;
}) {
  const user = await requireUser();
  const { leagueId, gameId } = await params;
  const notice = await searchParams;
  const league = await getLeague(user.id, leagueId);
  if (!canManageLeague(league.role)) notFound();

  let editor;
  try {
    editor = await getGameEditorModel(user.id, leagueId, gameId);
  } catch (error) {
    if (error instanceof LeagueError) notFound();
    throw error;
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Edit {editor.name}</CardTitle>
          <CardDescription>
            Saving a scoring change creates a new formula version. Choose whether
            to re-score past results (default) or leave them on the previous
            version. Weight changes apply live to the overall leaderboard only.
          </CardDescription>
          {notice.rescored ? (
            <p className="text-sm text-foreground">
              Re-scored {notice.rescored} past result
              {notice.rescored === "1" ? "" : "s"}.
            </p>
          ) : null}
          {notice.saved === "new_only" ? (
            <p className="text-sm text-muted-foreground">
              New formula saved. Existing results kept their previous normalized
              scores.
            </p>
          ) : null}
        </CardHeader>
        <CardContent>
          <GameForm
            mode="edit"
            defaults={editor.formDefaults}
            catalogLocked={editor.isCatalog}
            versions={editor.versions.map((version) => ({
              version: version.version,
              formulaType: version.formulaType,
              effectiveFrom: version.effectiveFrom,
            }))}
            action={updateGameAction.bind(null, leagueId, gameId)}
            previewRescore={previewGameRescoreAction.bind(null, leagueId, gameId)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Re-score under current formula</CardTitle>
          <CardDescription>
            Use this if past results still sit on an older version after you
            already saved a scoring change with &quot;new scores only&quot;.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RescorePastButton leagueId={leagueId} gameId={gameId} />
        </CardContent>
      </Card>
    </div>
  );
}
