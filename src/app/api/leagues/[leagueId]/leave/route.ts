import {
  authenticateApiToken,
  READ_OR_INGEST_SCOPES,
} from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { leaveLeague, LeagueError } from "@/lib/leagues/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

export async function POST(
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
    await leaveLeague(auth.userId, leagueId);
    return jsonWithCors(request, { ok: true, leagueId });
  } catch (error) {
    if (error instanceof LeagueError) {
      const status = error.message.startsWith("You are not") ? 403 : 400;
      return jsonWithCors(request, { error: error.message }, { status });
    }
    return jsonWithCors(
      request,
      {
        error: error instanceof Error ? error.message : "Failed to leave league",
      },
      { status: 500 },
    );
  }
}
