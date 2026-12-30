import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import {
  leagueLeaderboard,
  parseLeaderboardRange,
} from "@/lib/leaderboard/service";
import { LeagueError } from "@/lib/leagues/service";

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
  const url = new URL(request.url);

  try {
    const range = parseLeaderboardRange(url.searchParams.get("range"));
    const gameId = url.searchParams.get("gameId");
    const board = await leagueLeaderboard(auth.userId, leagueId, {
      range,
      gameId,
    });
    return jsonWithCors(request, board);
  } catch (error) {
    if (error instanceof LeagueError) {
      const status = error.message.startsWith("Invalid") ? 400 : 403;
      return jsonWithCors(request, { error: error.message }, { status });
    }
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Leaderboard failed" },
      { status: 500 },
    );
  }
}
