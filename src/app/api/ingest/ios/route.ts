/**
 * iOS app / Share Extension ingest via personal API token.
 * Reuses the same ingestMessage pipeline as /api/ingest/extension.
 */
import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { parseLeagueIdsInput } from "@/lib/ingest/league-ids";
import { submitWithPersonalToken } from "@/lib/ingest/personal-token-submit";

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

  try {
    const submitted = await submitWithPersonalToken({
      userId: auth.userId,
      channel: "ios",
      requireText: false,
      body: {
        text: typeof body.text === "string" ? body.text : null,
        images: Array.isArray(body.images) ? body.images.map(String) : undefined,
        leagueIds: parseLeagueIdsInput(body.leagueIds),
        leagueId: null,
        externalId:
          typeof body.externalId === "string" ? body.externalId : null,
        previewOnly: body.previewOnly === true || body.autoSubmit === false,
      },
    });

    if (!submitted.ok) {
      return jsonWithCors(
        request,
        { error: submitted.error },
        { status: submitted.status },
      );
    }

    return jsonWithCors(request, submitted.result, {
      status: submitted.result.status === "error" ? 500 : 200,
    });
  } catch (error) {
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Ingest failed" },
      { status: 500 },
    );
  }
}
