/** Mirrors server IngestResult / mobile me / leaderboard endpoints. */

export type IngestStatus =
  | "parsed"
  | "submitted"
  | "needs_review"
  | "error"
  | "already_submitted";

export type ItemStatus = "ready" | "duplicate" | "error";

export interface ParsedShare {
  gameSlug: string;
  gameDate: string;
  rawScore: number;
  rawMetadata: Record<string, unknown>;
  sourceText: string;
  confidence: "high" | "medium" | "low";
}

export interface IngestParsedItem {
  parsed: ParsedShare;
  gameId: string;
  gameName: string;
  leagueId?: string;
  leagueName?: string;
  normalizedScore: number | null;
  formulaVersion: number | null;
  status: ItemStatus;
  error?: string;
}

export interface ParseFailure {
  sourceText: string;
  reason: string;
}

export interface IngestResult {
  ingestMessageId: string;
  status: IngestStatus;
  items: IngestParsedItem[];
  failures: ParseFailure[];
  createdResultIds: string[];
  errorMessage?: string;
  alreadySubmitted?: boolean;
  undoUntil?: string | null;
  savedLeagueNames?: string[];
  duplicateLeagueNames?: string[];
}

export interface LeagueSummary {
  id: string;
  name: string;
  role?: string;
  slug?: string | null;
}

export interface TodaySubmission {
  resultId: string;
  gameId?: string;
  gameName: string;
  gameSlug?: string;
  gameDate: string;
  rawScore: number;
  normalizedScore: number | null;
  status?: string;
}

export interface MeResponse {
  user: {
    id: string;
    name: string | null;
    email: string | null;
  };
  leagues: LeagueSummary[];
  today?: {
    gameDate: string;
    leagueId: string | null;
    submissions: TodaySubmission[];
  };
}

export type LeaderboardRange = "day" | "week" | "all";

export interface LeaderboardGameWeight {
  gameId: string;
  name: string;
  weight: number;
}

export interface LeaderboardRow {
  userId: string;
  displayName: string;
  score: number | null;
  participation: number | null;
  submitted: number;
  expected: number;
  eligible: boolean;
}

export interface LeaderboardResult {
  rows: LeaderboardRow[];
  games: LeaderboardGameWeight[];
  range: LeaderboardRange;
  startDate: string;
  endDate: string;
}

export interface MineSubmission {
  resultId: string;
  gameName: string;
  gameSlug: string;
  gameDate: string;
  rawScore: number;
  normalizedScore: number | null;
  formulaVersion: number;
  status: string;
}

export interface LeagueTodaySubmission {
  resultId: string;
  userId: string;
  displayName: string;
  gameName: string;
  gameSlug: string;
  gameDate: string;
  rawScore: number;
  normalizedScore: number | null;
}

export type LeagueMemberRole = "owner" | "admin" | "member";

export interface LeagueMember {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: LeagueMemberRole;
  joinedAt: string;
  participation: number | null;
  eligible: boolean;
  submitted: number;
  expected: number;
}

export interface LeagueMembersResponse {
  league: {
    id: string;
    name: string;
    role: LeagueMemberRole;
    inviteCode: string | null;
  };
  members: LeagueMember[];
}

export interface SharePayload {
  text?: string | null;
  images?: string[];
  url?: string | null;
}

export type ShareOutcomeKind =
  | "submitted"
  | "already_submitted"
  | "couldnt_read"
  | "needs_review"
  | "error"
  | "not_connected";

export interface ShareOutcome {
  kind: ShareOutcomeKind;
  title: string;
  detail?: string;
  gameName?: string;
  rawScore?: number;
  normalizedScore?: number | null;
  createdResultIds: string[];
  ingestMessageId?: string;
}
