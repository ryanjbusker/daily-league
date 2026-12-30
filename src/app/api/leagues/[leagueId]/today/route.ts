import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { getPool } from "@/lib/db/client";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { LeagueError, requireMembership } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

/**
 * Today's submissions across the league (all members), for the mobile "today" view.
 */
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
  const gameDate = leagueGameDate();

  try {
    await requireMembership(auth.userId, leagueId);
    const result = await getPool().query<{
      resultId: string;
      userId: string;
      displayName: string;
      gameName: string;
      gameSlug: string;
      gameDate: string;
      rawScore: string;
      normalizedScore: string | null;
    }>(
      `SELECT
         game_results.id AS "resultId",
         game_results.user_id AS "userId",
         profiles.display_name AS "displayName",
         games.name AS "gameName",
         games.slug AS "gameSlug",
         game_results.game_date::text AS "gameDate",
         game_results.raw_score::text AS "rawScore",
         game_results.normalized_score::text AS "normalizedScore"
       FROM game_results
       JOIN games ON games.id = game_results.game_id
       JOIN profiles ON profiles.user_id = game_results.user_id
       WHERE game_results.league_id = $1
         AND game_results.game_date = $2
         AND game_results.status = 'active'
       ORDER BY games.name, profiles.display_name`,
      [leagueId, gameDate],
    );

    return jsonWithCors(request, {
      leagueId,
      gameDate,
      submissions: result.rows.map((row) => ({
        resultId: row.resultId,
        userId: row.userId,
        displayName: row.displayName,
        gameName: row.gameName,
        gameSlug: row.gameSlug,
        gameDate: row.gameDate,
        rawScore: Number(row.rawScore),
        normalizedScore:
          row.normalizedScore == null ? null : Number(row.normalizedScore),
      })),
    });
  } catch (error) {
    if (error instanceof LeagueError) {
      return jsonWithCors(request, { error: error.message }, { status: 403 });
    }
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Failed to load today" },
      { status: 500 },
    );
  }
}
