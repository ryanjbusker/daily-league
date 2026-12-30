import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { scoreGame } from "@/lib/scoring";
import { getOptionalUser } from "@/lib/session";

const examples = [
  { name: "Krillion", raw: "440 of 700", score: scoreGame("krillion", 440).normalizedScore },
  { name: "Noillirk", raw: "1,015 of 2,500", score: scoreGame("noillirk", 1015).normalizedScore },
  { name: "Fermi", raw: "1.00×", score: scoreGame("fermi", 1).normalizedScore },
  { name: "MapTap", raw: "845 of 1,000", score: scoreGame("maptap", 845).normalizedScore },
] as const;

async function RedirectIfSignedIn() {
  const user = await getOptionalUser();
  if (user) redirect("/leagues");
  return null;
}

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <HomeContent />
    </>
  );
}

function HomeContent() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Daily League</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          A private leaderboard for friends playing the same daily games. Signup
          is invite-only. Scores are normalized from 0 to 100.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/sign-up" className={buttonVariants()}>
            Sign up with an invite
          </Link>
          <Link href="/sign-in" className={buttonVariants({ variant: "outline" })}>
            Sign in
          </Link>
        </div>
      </header>
      <section className="grid gap-4 sm:grid-cols-2">
        {examples.map((example) => (
          <Card key={example.name}>
            <CardHeader>
              <CardTitle>{example.name}</CardTitle>
              <CardDescription>{example.raw}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums">{example.score.toFixed(2)}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
