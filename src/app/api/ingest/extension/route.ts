import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { parseLeagueIdsInput } from "@/lib/ingest/league-ids";
import { summarizeMultiLeagueIngest } from "@/lib/ingest/outcome-summary";
import { ingestMessage } from "@/lib/ingest/service";
import type { IngestChannel } from "@/lib/ingest/types";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: extensionCorsHeaders(request) });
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

  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) {
    return jsonWithCors(request, { error: "text is required" }, { status: 400 });
  }

  const channel: IngestChannel =
    body.channel === "shortcut" || body.channel === "share_target"
      ? body.channel
      : "extension";

  const previewOnly = body.previewOnly === true || body.autoSubmit === false;

  try {
    const result = await ingestMessage({
      channel,
      userId: auth.userId,
      text,
      leagueIds: parseLeagueIdsInput(body.leagueIds),
      leagueId: null,
      images: Array.isArray(body.images) ? body.images.map(String) : undefined,
      previewOnly,
      externalId:
        typeof body.externalId === "string" ? body.externalId : undefined,
    });

    const summary = summarizeMultiLeagueIngest({
      items: result.items,
      failures: result.failures,
      createdResultIds: result.createdResultIds,
    });
    return jsonWithCors(request, {
      ...result,
      status: summary.status,
      errorMessage: summary.errorMessage ?? result.errorMessage,
      alreadySubmitted: summary.alreadySubmitted,
      savedLeagueNames: summary.savedLeagueNames,
      duplicateLeagueNames: summary.duplicateLeagueNames,
      undoUntil: result.createdResultIds.length
        ? new Date(Date.now() + 2 * 60 * 1000).toISOString()
        : null,
    });
  } catch (error) {
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Ingest failed" },
      { status: 500 },
    );
  }
}
