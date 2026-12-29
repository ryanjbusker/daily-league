import { getAuth, isAuthConfigured } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

function unavailable(): Response {
  return Response.json(
    { error: "Auth is not configured" },
    { status: 503 },
  );
}

export async function GET(request: Request): Promise<Response> {
  if (!isAuthConfigured()) return unavailable();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthConfigured()) return unavailable();
  return toNextJsHandler(getAuth()).POST(request);
}
