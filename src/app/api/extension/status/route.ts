import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { listLeagues } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { listMySubmissionsForDate } from "@/lib/results/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: extensionCorsHeaders(request) });
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiToken(request.headers.get("authorization"));
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  const leagues = await listLeagues(auth.userId);
  const url = new URL(request.url);
  const leagueId = url.searchParams.get("leagueId") ?? leagues[0]?.id ?? null;
  const today = leagueGameDate();
  const submissions =
    leagueId != null
      ? await listMySubmissionsForDate(auth.userId, leagueId, today)
      : [];

  return jsonWithCors(request, {
    connected: true,
    today,
    leagues: leagues.map((league) => ({
      id: league.id,
      name: league.name,
      role: league.role,
    })),
    leagueId,
    submissions,
  });
}
