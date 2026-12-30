/**
 * Undo a result just submitted from the iOS app (same 2-minute window as
 * /api/ingest/extension/undo).
 */
import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { LeagueError } from "@/lib/leagues/service";
import { undoOwnResult } from "@/lib/results/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateApiToken(request.headers.get("authorization"));
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonWithCors(request, { error: "Invalid JSON" }, { status: 400 });
  }

  const resultId = typeof body.resultId === "string" ? body.resultId : "";
  if (!resultId) {
    return jsonWithCors(
      request,
      { error: "resultId is required" },
      { status: 400 },
    );
  }

  try {
    const undone = await undoOwnResult({ userId: auth.userId, resultId });
    return jsonWithCors(request, undone);
  } catch (error) {
    if (error instanceof LeagueError) {
      return jsonWithCors(request, { error: error.message }, { status: 400 });
    }
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Undo failed" },
      { status: 500 },
    );
  }
}
