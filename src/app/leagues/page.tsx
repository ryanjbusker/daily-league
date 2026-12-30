import Link from "next/link";
import { updateAvatarAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listLeagues } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function LeaguesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;
  const leagues = await listLeagues(user.id);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Your leagues</h1>
          <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/join" className={buttonVariants({ variant: "outline" })}>
            Join with a code
          </Link>
          <Link href="/leagues/new" className={buttonVariants()}>
            Create league
          </Link>
        </div>
      </div>

      <FormError message={error} />

      {leagues.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No leagues yet</CardTitle>
            <CardDescription>Create a league or join one with an invite code.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {leagues.map((league) => (
            <Card key={league.id}>
              <CardHeader>
                <CardTitle>{league.name}</CardTitle>
                <CardDescription>Your role: {league.role}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={`/leagues/${league.id}`} className={buttonVariants({ variant: "outline" })}>
                  Open leaderboard
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Avatar</CardTitle>
          <CardDescription>Optional. Paste an https image URL.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateAvatarAction} className="flex flex-col gap-3 sm:flex-row">
            <input
              name="avatarUrl"
              type="url"
              placeholder="https://"
              className="h-10 flex-1 rounded-lg border border-input bg-background px-3"
            />
            <Button type="submit" variant="outline">
              Save avatar
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
