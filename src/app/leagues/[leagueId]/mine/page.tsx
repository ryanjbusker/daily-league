import { requestCorrectionAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listMySubmissions } from "@/lib/results/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function MyScoresPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { error, notice } = await searchParams;
  const rows = await listMySubmissions(user.id, leagueId);

  return (
    <div className="flex flex-col gap-4">
      <FormError message={error} />
      {notice ? (
        <p className="rounded-xl border border-border/80 bg-muted/40 px-3 py-2 text-sm">
          {notice}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No scores yet</CardTitle>
            <CardDescription>Submit a daily score to see it here.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        rows.map((row) => (
          <Card key={row.id}>
            <CardHeader>
              <CardTitle>
                {row.gameName} · {row.gameDate}
              </CardTitle>
              <CardDescription>
                Raw {row.rawScore} · normalized {Number(row.normalizedScore).toFixed(2)} ·
                formula v{row.formulaVersion}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={requestCorrectionAction} className="flex flex-col gap-3 sm:flex-row">
                <input type="hidden" name="leagueId" value={leagueId} />
                <input type="hidden" name="resultId" value={row.id} />
                <input
                  name="rawScore"
                  type="number"
                  step="any"
                  required
                  placeholder="Corrected raw score"
                  className="h-10 flex-1 rounded-lg border border-input bg-background px-3"
                />
                <Button type="submit" variant="outline">
                  Request correction
                </Button>
              </form>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
