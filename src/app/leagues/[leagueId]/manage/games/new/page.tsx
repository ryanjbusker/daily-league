import { notFound } from "next/navigation";
import { createGameAction } from "@/app/actions";
import { GameForm } from "@/components/game-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { GameFormValues } from "@/lib/games/game-form-schema";
import { canManageLeague, getLeague } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

const defaults: GameFormValues = {
  name: "",
  description: "",
  url: "",
  scoringKind: "points_max",
  weight: 1,
  curveExponent: 1,
  minRaw: 0,
  maxRaw: 100,
  perfect: 1,
  worst: 1000,
  bestTime: "0:30",
  worstTime: "5:00",
  parserMode: "none",
  parserPattern: "",
  parserHeader: "",
  parserPuzzleEpoch: "",
  sitePatterns: "",
};

export default async function NewGamePage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const league = await getLeague(user.id, leagueId);
  if (!canManageLeague(league.role)) notFound();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add game</CardTitle>
        <CardDescription>
          Configure a scoring formula with a live preview. New submissions use
          this version; older results keep theirs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <GameForm
          mode="create"
          defaults={defaults}
          action={createGameAction.bind(null, leagueId)}
        />
      </CardContent>
    </Card>
  );
}
