/** Mirrors server IngestResult / mobile me endpoints. */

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
