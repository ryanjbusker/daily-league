import { LeagueError } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";

export type LeaderboardRange = "day" | "week" | "all";

function chicagoDate(value: Date): string {
  return leagueGameDate(value);
}

function addChicagoDays(yyyyMmDd: string, deltaDays: number): string {
  const base = new Date(`${yyyyMmDd}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return chicagoDate(base);
}

export function resolveLeaderboardWindow(input: {
  range: LeaderboardRange;
  leagueCreatedAt: Date;
  today?: string;
}): { startDate: string; endDate: string } {
  const today = input.today ?? leagueGameDate();
  const leagueStart = chicagoDate(new Date(input.leagueCreatedAt));
  if (input.range === "day") {
    return { startDate: today, endDate: today };
  }
  if (input.range === "week") {
    const weekStart = addChicagoDays(today, -6);
    return {
      startDate: weekStart < leagueStart ? leagueStart : weekStart,
      endDate: today,
    };
  }
  return { startDate: leagueStart, endDate: today };
}

export function parseLeaderboardRange(
  raw: string | null | undefined,
): LeaderboardRange {
  if (raw === "day" || raw === "week" || raw === "all") return raw;
  if (raw == null || raw === "") return "all";
  throw new LeagueError("Invalid range (use day, week, or all)");
}

export function daysInclusive(start: string, end: string): number {
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  return Math.floor((endMs - startMs) / 86_400_000) + 1;
}
