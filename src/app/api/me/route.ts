/**
 * Token-authenticated profile + leagues + today's submissions for the iOS app.
 */
import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { getPool } from "@/lib/db/client";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { listLeagues } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { listMySubmissionsForDate } from "@/lib/results/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiToken(
    request.headers.get("authorization"),
    READ_OR_INGEST_SCOPES,
  );
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  const userResult = await getPool().query<{
    id: string;
    name: string;
    email: string;
  }>(`SELECT id, name, email FROM "user" WHERE id = $1`, [auth.userId]);
  const userRow = userResult.rows[0];
  if (!userRow) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  const leagues = await listLeagues(auth.userId);
  const url = new URL(request.url);
  const leagueId = url.searchParams.get("leagueId") ?? leagues[0]?.id ?? null;
  const gameDate = leagueGameDate();
  const submissions =
    leagueId != null
      ? await listMySubmissionsForDate(auth.userId, leagueId, gameDate)
      : [];

  return jsonWithCors(request, {
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
    },
    leagues: leagues.map((league) => ({
      id: league.id,
      name: league.name,
      role: league.role,
    })),
    today: {
      gameDate,
      leagueId,
      submissions: submissions.map((row) => ({
        resultId: row.id,
        gameName: row.gameName,
        gameSlug: row.gameSlug,
        gameDate: row.gameDate,
        rawScore: Number(row.rawScore),
        normalizedScore:
          row.normalizedScore == null ? null : Number(row.normalizedScore),
        status: row.status,
      })),
    },
  });
}
