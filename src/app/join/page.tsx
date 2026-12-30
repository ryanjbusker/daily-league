import { joinLeagueAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>Join a league</CardTitle>
          <CardDescription>Enter the invite code from a league owner.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={joinLeagueAction} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              Invite code
              <input
                name="inviteCode"
                required
                className="h-10 rounded-lg border border-input bg-background px-3"
              />
            </label>
            <FormError message={error} />
            <Button type="submit">Join league</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
