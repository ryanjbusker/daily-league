/** Client-safe league preference picker (no next/headers). */
export function pickSelectedLeagueId(
  leagues: { id: string }[],
  preferredId: string | null | undefined,
): string | null {
  if (preferredId && leagues.some((league) => league.id === preferredId)) {
    return preferredId;
  }
  return leagues[0]?.id ?? null;
}
