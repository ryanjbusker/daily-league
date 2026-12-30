/** League game dates use US Central Time, including daylight saving. */
export const GAME_TIME_ZONE = "America/Chicago";

/**
 * Calendar date for a league submission, as YYYY-MM-DD in Central Time.
 * The four games do not all reset at the same moment. The league still
 * records one date, the Central Time date of the submission.
 */
export function leagueGameDate(instant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: GAME_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
