import { notFound } from "next/navigation";
import { updateGameAction } from "@/app/actions";
import { GameForm } from "@/components/game-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getGameEditorModel } from "@/lib/games/manage";
import { canManageLeague, getLeague, LeagueError } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function EditGamePage({
  params,
}: {
  params: Promise<{ leagueId: string; gameId: string }>;
}) {
  const user = await requireUser();
  const { leagueId, gameId } = await params;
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
    <Card>
      <CardHeader>
        <CardTitle>Edit {editor.name}</CardTitle>
        <CardDescription>
          Saving a scoring change creates version {editor.currentConfig.formulaVersion + 1}.
          Existing results keep their stored normalized scores.
        </CardDescription>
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
        />
      </CardContent>
    </Card>
  );
}
