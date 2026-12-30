import { redirect } from "next/navigation";
import { listLeagues } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

/**
 * Web Share Target receiver (PWA). Accepts shared text/title/url (+ optional image)
 * and redirects into Quick submit with the payload as query/body staging.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await requireUser();
  const form = await request.formData();
  // Node/DOM FormData typings conflict under @types/node; read via a narrow view.
  const fields = form as unknown as { get(name: string): unknown };
  const title = String(fields.get("title") ?? "");
  const text = String(fields.get("text") ?? "");
  const url = String(fields.get("url") ?? "");
  const combined = [title, text, url].filter(Boolean).join("\n").trim();

  const leagues = await listLeagues(user.id);
  if (leagues.length === 0) {
    return redirect("/leagues?error=" + encodeURIComponent("Join a league first"));
  }

  const leagueId = leagues[0].id;
  const params = new URLSearchParams();
  if (combined) params.set("paste", combined);
  params.set("from", "share_target");
  // Optional auto-confirm flag from user prefs could be wired later via cookie.
  return redirect(`/leagues/${leagueId}/submit?${params.toString()}`);
}

export async function GET(): Promise<Response> {
  return redirect("/leagues");
}
