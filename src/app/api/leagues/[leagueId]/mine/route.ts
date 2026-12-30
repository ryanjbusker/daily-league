import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { LeagueError } from "@/lib/leagues/service";
import { listMySubmissions } from "@/lib/results/service";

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
    const rows = await listMySubmissions(auth.userId, leagueId);
    return jsonWithCors(request, {
      leagueId,
      submissions: rows.map((row) => ({
        resultId: row.id,
        gameName: row.gameName,
        gameSlug: row.gameSlug,
        gameDate: row.gameDate,
        rawScore: Number(row.rawScore),
        normalizedScore:
          row.normalizedScore == null ? null : Number(row.normalizedScore),
        formulaVersion: row.formulaVersion,
        status: row.status,
      })),
    });
  } catch (error) {
    if (error instanceof LeagueError) {
      return jsonWithCors(request, { error: error.message }, { status: 403 });
    }
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Failed to load scores" },
      { status: 500 },
    );
  }
}
