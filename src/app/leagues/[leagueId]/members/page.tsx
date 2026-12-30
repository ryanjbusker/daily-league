import { setMemberRoleAction } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLeague, listMembers } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { leagueId } = await params;
  const { error } = await searchParams;
  const league = await getLeague(user.id, leagueId);
  const members = await listMembers(user.id, leagueId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>
          {league.role === "owner"
            ? "As owner, you can make a member an admin."
            : "People in this league."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FormError message={error} />
        {members.map((member) => (
          <div
            key={member.userId}
            className="flex flex-col gap-2 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium">{member.displayName}</p>
              <p className="text-sm text-muted-foreground">
                {member.username} · {member.role}
              </p>
            </div>
            {league.role === "owner" && member.role !== "owner" ? (
              <form action={setMemberRoleAction}>
                <input type="hidden" name="leagueId" value={leagueId} />
                <input type="hidden" name="userId" value={member.userId} />
                <input
                  type="hidden"
                  name="role"
                  value={member.role === "admin" ? "member" : "admin"}
                />
                <Button type="submit" variant="outline" size="sm">
                  {member.role === "admin" ? "Make member" : "Make admin"}
                </Button>
              </form>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
