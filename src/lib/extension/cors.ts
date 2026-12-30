/** Allow the Chrome extension / Shortcut clients to call token APIs from game pages. */
export function extensionCorsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("origin");
  const allow =
    !origin ||
    origin.startsWith("chrome-extension://") ||
    origin.includes("localhost") ||
    origin.includes("127.0.0.1") ||
    origin.includes("onrender.com") ||
    origin.includes("krillion.io") ||
    origin.includes("noillirk.com") ||
    origin.includes("playdaily.org") ||
    origin.includes("fermi.gg") ||
    origin.includes("maptap.gg");

  return {
    "Access-Control-Allow-Origin": allow && origin ? origin : "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function jsonWithCors(
  request: Request,
  body: unknown,
  init: ResponseInit = {},
): Response {
  const headers = new Headers(init.headers);
  const cors = extensionCorsHeaders(request);
  for (const [key, value] of Object.entries(cors)) {
    headers.set(key, value);
  }
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { ...init, headers });
}
