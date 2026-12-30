/**
 * Result submission lands in a later phase.
 * Raw scores and normalized scores are stored separately, and a correction
 * supersedes the previous active row instead of overwriting history.
 */
export const RESULT_STATUSES = ["active", "superseded", "void"] as const;

export type ResultStatus = (typeof RESULT_STATUSES)[number];

export { GAME_TIME_ZONE, leagueGameDate } from "./game-date";
