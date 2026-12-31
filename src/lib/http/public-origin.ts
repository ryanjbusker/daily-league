/**
 * Public site origin for absolute redirects and auth base URL.
 *
 * On Render (and similar hosts) `request.url` is the internal bind address
 * (e.g. http://0.0.0.0:10000). Never build Location headers from that.
 */

function configuredPublicOrigin(): string | null {
  for (const value of [
    process.env.BETTER_AUTH_URL,
    process.env.RENDER_EXTERNAL_URL,
  ]) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    try {
      return new URL(trimmed).origin;
    } catch {
      // Ignore malformed env values and keep looking.
    }
  }
  return null;
}

function isUnusableHost(host: string): boolean {
  const hostname = host.split(":")[0]?.trim().toLowerCase() ?? "";
  return (
    !hostname ||
    hostname === "0.0.0.0" ||
    hostname === "::" ||
    hostname === "[::]"
  );
}

function originFromForwardedHeaders(request: Request): string | null {
  const proto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (!proto || !host || isUnusableHost(host)) return null;
  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return null;
  }
}

/** Public https origin for this deployment (no path, no trailing slash). */
export function publicOrigin(request?: Request): string {
  return (
    configuredPublicOrigin() ??
    (request ? originFromForwardedHeaders(request) : null) ??
    "http://localhost:3000"
  );
}

/**
 * Build an absolute URL on the public origin.
 * `pathWithQuery` should start with `/` (e.g. `/sign-in?next=%2F`).
 */
export function publicAbsoluteUrl(
  pathWithQuery: string,
  request?: Request,
): URL {
  const path = pathWithQuery.startsWith("/")
    ? pathWithQuery
    : `/${pathWithQuery}`;
  return new URL(path, `${publicOrigin(request)}/`);
}

function isAbsoluteLocation(location: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(location);
}

/**
 * HTTP redirect that never uses the internal bind host from request.url.
 * - Absolute locations (https://…, dailyleague://…) are passed through.
 * - Relative paths (/sign-in?…) are resolved against {@link publicOrigin}.
 */
export function redirectResponse(
  location: string,
  init?: { status?: 301 | 302 | 303 | 307 | 308; request?: Request },
): Response {
  const status = init?.status ?? 302;
  if (isAbsoluteLocation(location)) {
    return Response.redirect(location, status);
  }
  return Response.redirect(publicAbsoluteUrl(location, init?.request), status);
}
