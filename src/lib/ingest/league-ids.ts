/** Normalize optional leagueIds from JSON / form payloads. Empty → null (all leagues). */
export function parseLeagueIdsInput(
  value: unknown,
): string[] | null {
  if (value == null) return null;
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\s,]+/)
      : [];
  const ids = list.map((id) => String(id || "").trim()).filter(Boolean);
  return ids.length ? [...new Set(ids)] : null;
}
