import {
  createDeviceConnectCode,
  isAllowedAppRedirect,
  safeInternalNext,
} from "@/lib/connect/codes";
import { redirectResponse } from "@/lib/http/public-origin";
import { getOptionalUser } from "@/lib/session";

/**
 * iPhone auth bridge: reuse the website's Better Auth Google session, mint a
 * one-time code, and redirect back to the app scheme (never put the long-lived
 * token in the URL).
 *
 * Example: /connect/app?redirect=dailyleague%3A%2F%2Fauth
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const redirectUri = url.searchParams.get("redirect");

  if (!isAllowedAppRedirect(redirectUri)) {
    return new Response(
      "Invalid redirect. Use dailyleague://auth as the redirect target.",
      { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const returnPath = `/connect/app?redirect=${encodeURIComponent(redirectUri!)}`;
  const user = await getOptionalUser();
  if (!user) {
    const next = safeInternalNext(returnPath) ?? returnPath;
    const signInPath = `/sign-in?next=${encodeURIComponent(next)}`;
    return redirectResponse(signInPath, { request });
  }

  const { code } = await createDeviceConnectCode({
    userId: user.id,
    client: "iphone",
    tokenName: "iPhone",
    redirectUri: redirectUri!,
  });

  const target = new URL(redirectUri!);
  target.searchParams.set("code", code);
  return redirectResponse(target.toString(), { request });
}
