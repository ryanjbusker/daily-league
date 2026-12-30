import {
  exchangeDeviceConnectCode,
} from "@/lib/connect/codes";
import { jsonWithCors, extensionCorsHeaders } from "@/lib/extension/cors";
import { LeagueError } from "@/lib/leagues/service";

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: extensionCorsHeaders(request),
  });
}

/**
 * Exchange a short-lived one-time connect code for a personal API token.
 * Used by the iPhone app after Sign in with Google (ASWebAuthenticationSession).
 */
export async function POST(request: Request): Promise<Response> {
  let body: { code?: unknown };
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    return jsonWithCors(request, { error: "Invalid JSON" }, { status: 400 });
  }

  const code = typeof body.code === "string" ? body.code : "";
  try {
    const result = await exchangeDeviceConnectCode(code);
    return jsonWithCors(request, {
      token: result.token,
      tokenId: result.tokenId,
      tokenPrefix: result.tokenPrefix,
      client: result.client,
    });
  } catch (error) {
    if (error instanceof LeagueError) {
      const status =
        error.message.includes("already used") ||
        error.message.includes("expired") ||
        error.message.includes("Invalid")
          ? 400
          : 400;
      return jsonWithCors(request, { error: error.message }, { status });
    }
    return jsonWithCors(
      request,
      { error: error instanceof Error ? error.message : "Exchange failed" },
      { status: 500 },
    );
  }
}
