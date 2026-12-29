import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { scoreGame, scoreWithConfig, closenessExampleScoring } from "@/lib/scoring";

const examples = [
  {
    slug: "krillion",
    name: "Krillion",
    rawLabel: "440 of 700",
    detail: "Linear proposal. Higher displayed totals are better.",
    score: scoreGame("krillion", 440).normalizedScore,
  },
  {
    slug: "noillirk",
    name: "Noillirk",
    rawLabel: "1,015 of 2,500",
    detail: "Linear proposal using the official Daily point total.",
    score: scoreGame("noillirk", 1015).normalizedScore,
  },
  {
    slug: "fermi",
    name: "Fermi",
    rawLabel: "1.00× perfect day",
    detail: "Proposed log map of the displayed multiplier. Lower is better.",
    score: scoreGame("fermi", 1).normalizedScore,
  },
  {
    slug: "maptap",
    name: "MapTap",
    rawLabel: "845 of 1,000",
    detail: "Linear proposal using the displayed Daily total.",
    score: scoreGame("maptap", 845).normalizedScore,
  },
] as const;

export default function Home() {
  const closeness = scoreWithConfig(0.92, closenessExampleScoring).normalizedScore;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Phase 1
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Daily League
        </h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          A permanent leaderboard for friends playing the same daily games.
          This phase sets the scoring rules, the database shape, and the
          Render hosting plan. Accounts, leagues, and submissions come next.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        {examples.map((example) => (
          <Card key={example.slug}>
            <CardHeader>
              <CardTitle>{example.name}</CardTitle>
              <CardDescription>{example.detail}</CardDescription>
            </CardHeader>
            <CardContent className="flex items-end justify-between gap-4">
              <p className="text-muted-foreground">{example.rawLabel}</p>
              <p className="text-3xl font-semibold tabular-nums">
                {example.score.toFixed(2)}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>What these numbers are</CardTitle>
          <CardDescription>
            League scores run from 0 to 100 and reward the raw result, not
            finishing place. The curves above are proposals for Gray to confirm.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
          <p>
            The product brief also shows 0.92 of a perfect 1.00 mapping to{" "}
            {closeness.toFixed(2)}. That closeness example is not Fermi.
            Fermi reports a multiplier of 1.00 or higher, and a perfect day is
            1.00.
          </p>
          <p>
            Missing submissions stay missing. They are not entered as zero.
            Hosting is a Render web service and Render Postgres.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
