import { createLeagueAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function NewLeaguePage({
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
          <CardTitle>Create a league</CardTitle>
          <CardDescription>All four games start enabled. You become the owner.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createLeagueAction} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              League name
              <input
                name="name"
                required
                minLength={2}
                className="h-10 rounded-lg border border-input bg-background px-3"
              />
            </label>
            <FormError message={error} />
            <Button type="submit">Create league</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
