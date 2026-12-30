import { ScoringError } from "./types";

/** Parse mm:ss or m:ss (or a plain seconds number) into total seconds. */
export function parseTimeToSeconds(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new ScoringError("Time is required");
  }

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new ScoringError("Time must be a non-negative number of seconds");
    }
    return seconds;
  }

  const match = /^(\d+):([0-5]?\d)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    throw new ScoringError("Time must look like mm:ss");
  }
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
  return minutes * 60 + seconds + fraction;
}

/** Format seconds as m:ss for display. */
export function formatSecondsAsTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const whole = Math.floor(totalSeconds);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
