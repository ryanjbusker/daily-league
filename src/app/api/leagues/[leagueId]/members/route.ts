import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { leagueMembersWithParticipation } from "@/lib/leaderboard/service";
import {
  canManageLeague,
  getLeague,
  LeagueError,
} from "@/lib/leagues/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ leagueId: string }> },
): Promise<Response> {
  const auth = await authenticateApiToken(
    request.headers.get("authorization"),
    READ_OR_INGEST_SCOPES,
  );
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  const { leagueId } = await context.params;

  try {
    const [league, members] = await Promise.all([
      getLeague(auth.userId, leagueId),
      leagueMembersWithParticipation(auth.userId, leagueId),
    ]);
    const manage = canManageLeague(league.role);
    return jsonWithCors(request, {
      league: {
        id: league.id,
        name: league.name,
        role: league.role,
        inviteCode: manage ? league.inviteCode : null,
      },
      members: members.map((member) => ({
        userId: member.userId,
        displayName: member.displayName,
        username: member.username,
        avatarUrl: member.avatarUrl,
        role: member.role,
        joinedAt: member.joinedAt,
        participation: member.participation,
        eligible: member.eligible,
        submitted: member.submitted,
        expected: member.expected,
      })),
    });
  } catch (error) {
    if (error instanceof LeagueError) {
      return jsonWithCors(request, { error: error.message }, { status: 403 });
    }
    return jsonWithCors(
      request,
      {
        error:
          error instanceof Error ? error.message : "Failed to load members",
      },
      { status: 500 },
    );
  }
}
