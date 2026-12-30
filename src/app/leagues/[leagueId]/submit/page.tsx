import { submitResultAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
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
  const games = (await listLeagueGames(user.id, leagueId)).filter((game) => game.active);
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
        <form action={submitResultAction} className="flex max-w-md flex-col gap-4">
          <input type="hidden" name="leagueId" value={leagueId} />
          <label className="flex flex-col gap-1 text-sm">
            Game
            <select
              name="gameId"
              required
              className="h-10 rounded-lg border border-input bg-background px-3"
            >
              {games.map((game) => (
                <option key={game.gameId} value={game.gameId}>
                  {game.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Game date
            <input
              name="gameDate"
              type="date"
              required
              defaultValue={today}
              max={today}
              className="h-10 rounded-lg border border-input bg-background px-3"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Raw score
            <input
              name="rawScore"
              type="number"
              step="any"
              required
              className="h-10 rounded-lg border border-input bg-background px-3"
            />
          </label>
          <FormError message={error} />
          <Button type="submit">Submit score</Button>
        </form>
      </CardContent>
    </Card>
  );
}
