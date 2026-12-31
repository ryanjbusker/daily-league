import { ingestMessage } from "@/lib/ingest/service";
import { summarizeMultiLeagueIngest } from "@/lib/ingest/outcome-summary";
import type { IngestChannel, IngestResult } from "@/lib/ingest/types";

const UNDO_WINDOW_MS = 2 * 60 * 1000;

export type PersonalTokenIngestBody = {
  text?: string | null;
  images?: string[];
  /** Optional subset of leagues; omit / empty = all active leagues. */
  leagueIds?: string[] | null;
  /** @deprecated Ignored for targeting; use leagueIds to restrict. */
  leagueId?: string | null;
  externalId?: string | null;
  previewOnly?: boolean;
};

function normalizeLeagueIds(body: PersonalTokenIngestBody): string[] | null {
  if (Array.isArray(body.leagueIds)) {
    const ids = body.leagueIds.map((id) => String(id || "").trim()).filter(Boolean);
    return ids.length ? ids : null;
  }
  return null;
}

export type PersonalTokenIngestResponse = IngestResult & {
  alreadySubmitted: boolean;
  undoUntil: string | null;
  savedLeagueNames?: string[];
  duplicateLeagueNames?: string[];
};

/**
 * Shared submit path for personal-API-token clients (extension, iOS, etc.).
 * Auth is handled by the caller; this only runs ingestMessage and enriches
 * the response with duplicate / undo-window fields.
 */
export async function submitWithPersonalToken(input: {
  userId: string;
  channel: IngestChannel;
  body: PersonalTokenIngestBody;
  /** When true, require non-empty text (Chrome extension contract). */
  requireText?: boolean;
}): Promise<
  | { ok: true; result: PersonalTokenIngestResponse }
  | { ok: false; status: number; error: string }
> {
  const text =
    typeof input.body.text === "string" ? input.body.text : "";
  const images = Array.isArray(input.body.images)
    ? input.body.images.map(String)
    : [];

  if (input.requireText !== false && !text.trim()) {
    return { ok: false, status: 400, error: "text is required" };
  }
  if (!text.trim() && images.length === 0) {
    return { ok: false, status: 400, error: "text or images is required" };
  }

  const result = await ingestMessage({
    channel: input.channel,
    userId: input.userId,
    text: text.trim() ? text : null,
    images: images.length ? images : undefined,
    // Default: every league. leagueIds (when set) filters the subset.
    leagueIds: normalizeLeagueIds(input.body),
    leagueId: null,
    previewOnly: input.body.previewOnly === true,
    externalId: input.body.externalId ?? undefined,
  });

  const summary = summarizeMultiLeagueIngest({
    items: result.items,
    failures: result.failures,
    createdResultIds: result.createdResultIds,
  });

  return {
    ok: true,
    result: {
      ...result,
      status: summary.status,
      errorMessage: summary.errorMessage ?? result.errorMessage,
      alreadySubmitted: summary.alreadySubmitted,
      savedLeagueNames: summary.savedLeagueNames,
      duplicateLeagueNames: summary.duplicateLeagueNames,
      undoUntil: result.createdResultIds.length
        ? new Date(Date.now() + UNDO_WINDOW_MS).toISOString()
        : null,
    },
  };
}

export { UNDO_WINDOW_MS };
