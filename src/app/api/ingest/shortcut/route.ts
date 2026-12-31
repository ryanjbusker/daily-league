/**
 * iOS Shortcuts / personal-token ingest.
 * Same contract as /api/ingest/extension with channel forced to "shortcut".
 */
import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { ingestMessage } from "@/lib/ingest/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: extensionCorsHeaders(request) });
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateApiToken(request.headers.get("authorization"));
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  let text = "";

  if (contentType.includes("application/json")) {
    const body = (await request.json()) as Record<string, unknown>;
    text = typeof body.text === "string" ? body.text : "";
  } else if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    // Node/DOM FormData typings conflict under @types/node; read via a narrow view.
    const fields = form as unknown as { get(name: string): unknown };
    text = String(fields.get("text") ?? fields.get("share_text") ?? "");
  } else {
    text = await request.text();
  }

  if (!text.trim()) {
    return jsonWithCors(request, { error: "text is required" }, { status: 400 });
  }

  try {
    const result = await ingestMessage({
      channel: "shortcut",
      userId: auth.userId,
      text,
      // One shortcut send is recorded in every league the player belongs to.
      leagueId: null,
    });
    return jsonWithCors(request, result);
  } catch (error) {
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Ingest failed" },
      { status: 500 },
    );
  }
}
