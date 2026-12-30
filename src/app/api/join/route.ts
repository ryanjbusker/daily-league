import { joinLeagueByInvite, LeagueError } from "@/lib/leagues/service";
import { getOptionalUser } from "@/lib/session";

export async function POST(request: Request): Promise<Response> {
  const user = await getOptionalUser();
  if (!user) {
    return Response.json({ error: "Sign in first" }, { status: 401 });
  }
  const body = (await request.json()) as { inviteCode?: string };
  try {
    const leagueId = await joinLeagueByInvite(user.id, body.inviteCode ?? "");
    return Response.json({ leagueId });
  } catch (error) {
    const message = error instanceof LeagueError ? error.message : "Could not join";
    return Response.json({ error: message }, { status: 400 });
  }
}
