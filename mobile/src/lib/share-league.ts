/** Choose which league a share should submit to. */
export function chooseShareLeagueId(
  leagues: { id: string }[],
  savedId: string | null | undefined,
): string | null {
  if (savedId && leagues.some((league) => league.id === savedId)) {
    return savedId;
  }
  return leagues[0]?.id ?? null;
}
