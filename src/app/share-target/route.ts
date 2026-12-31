import { redirectResponse } from "@/lib/http/public-origin";
import { listLeagues } from "@/lib/leagues/service";
import { getOptionalUser } from "@/lib/session";

/**
 * Web Share Target receiver (PWA). Accepts shared text/title/url (+ optional image)
 * and redirects into Quick submit with the payload as query/body staging.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await getOptionalUser();
  if (!user) {
    return redirectResponse(
      `/sign-in?next=${encodeURIComponent("/share-target")}`,
      { request },
    );
  }
  const form = await request.formData();
  // Node/DOM FormData typings conflict under @types/node; read via a narrow view.
  const fields = form as unknown as { get(name: string): unknown };
  const title = String(fields.get("title") ?? "");
  const text = String(fields.get("text") ?? "");
  const url = String(fields.get("url") ?? "");
  const combined = [title, text, url].filter(Boolean).join("\n").trim();

  const leagues = await listLeagues(user.id);
  if (leagues.length === 0) {
    return redirectResponse(
      "/leagues?error=" + encodeURIComponent("Join a league first"),
      { request },
    );
  }

  const leagueId = leagues[0].id;
  const params = new URLSearchParams();
  if (combined) params.set("paste", combined);
  params.set("from", "share_target");
  // Optional auto-confirm flag from user prefs could be wired later via cookie.
  return redirectResponse(
    `/leagues/${leagueId}/submit?${params.toString()}`,
    { request },
  );
}

export async function GET(request: Request): Promise<Response> {
  return redirectResponse("/leagues", { request });
}
