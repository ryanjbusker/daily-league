export type IngestChannel =
  | "web"
  | "extension"
  | "shortcut"
  | "share_target"
  | "ios"
  | "imessage"
  | "teams"
  | "discord"
  | "groupme"
  | "telegram"
  | "whatsapp"
  | "email"
  | "sms"
  | "other";

export type IdentityKind =
  | "phone"
  | "email"
  | "teams"
  | "discord"
  | "groupme"
  | "telegram"
  | "whatsapp"
  | "other";

export interface SenderIdentity {
  kind: IdentityKind;
  value: string;
}

export interface ParsedShare {
  gameSlug: string;
  gameDate: string;
  rawScore: number;
  rawMetadata: Record<string, unknown>;
  /** Original chunk of text this parse came from */
  sourceText: string;
  confidence: "high" | "medium" | "low";
}

export interface ParseFailure {
  sourceText: string;
  reason: string;
}

export type ParserConfig =
  | { mode?: "none" }
  | {
      mode: "regex";
      pattern: string;
      header?: string;
      scoreGroup?: string;
      puzzleGroup?: string;
      dateGroup?: string;
      /**
       * Deprecated: puzzle-number epochs are not used for dating.
       * Kept so older saved configs still load; ignored by the parser.
       */
      puzzleEpoch?: string;
    };

export interface LeagueGameParseTarget {
  gameId: string;
  slug: string;
  name: string;
  active: boolean;
  parserConfig: ParserConfig;
}

export interface IngestInput {
  channel: IngestChannel;
  sender?: SenderIdentity | null;
  /** When the caller already knows the signed-in user */
  userId?: string | null;
  text?: string | null;
  images?: string[];
  receivedAt?: Date | string;
  /**
   * Optional filter: only these leagues (must be active memberships).
   * When omitted, the share is recorded in every league the player belongs to.
   * A lone `leagueId` is treated the same as omitting — submit defaults to all
   * leagues; use `leagueIds: [id]` to target one league intentionally.
   */
  leagueIds?: string[] | null;
  /** @deprecated Prefer `leagueIds`. Kept for older clients; does not restrict targets. */
  leagueId?: string | null;
  externalId?: string | null;
  /** When true, parse and score but do not insert results */
  previewOnly?: boolean;
}

export interface IngestParsedItem {
  parsed: ParsedShare;
  gameId: string;
  gameName: string;
  leagueId?: string;
  leagueName?: string;
  normalizedScore: number | null;
  formulaVersion: number | null;
  status: "ready" | "duplicate" | "error";
  error?: string;
}

export interface IngestResult {
  ingestMessageId: string;
  status: "parsed" | "submitted" | "needs_review" | "error";
  items: IngestParsedItem[];
  failures: ParseFailure[];
  createdResultIds: string[];
  errorMessage?: string;
}
