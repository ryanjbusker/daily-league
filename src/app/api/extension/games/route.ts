import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { listExtensionGamePatterns } from "@/lib/extension/games";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: extensionCorsHeaders(request) });
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiToken(request.headers.get("authorization"));
  if (!auth) {
    return jsonWithCors(request, { error: "Unauthorized" }, { status: 401 });
  }
  const games = await listExtensionGamePatterns(auth.userId);
  return jsonWithCors(request, { games });
}
