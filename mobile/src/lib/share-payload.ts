import type { IngestResult, ShareOutcome, SharePayload } from "./types";

/**
 * Normalize content from the iOS share sheet (or Quick paste) into an ingest body.
 */
export function buildIngestBody(payload: SharePayload): {
  text: string | null;
  images: string[];
} {
  const images = (payload.images ?? []).filter(Boolean);
  const chunks: string[] = [];

  if (payload.text?.trim()) {
    chunks.push(payload.text.trim());
  }
  if (payload.url?.trim() && !chunks.some((c) => c.includes(payload.url!.trim()))) {
    chunks.push(payload.url.trim());
  }

  const text = chunks.length > 0 ? chunks.join("\n") : null;
  return { text, images };
}

export function isEmptySharePayload(payload: SharePayload): boolean {
  const { text, images } = buildIngestBody(payload);
  return !text && images.length === 0;
}

function joinNames(names: string[]): string {
  if (names.length === 1) return names[0]!;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/**
 * Map an IngestResult into a compact share-extension result sheet model.
 * Partial multi-league success is shown as submitted with league names.
 */
export function outcomeFromIngestResult(result: IngestResult): ShareOutcome {
  const created = result.createdResultIds ?? [];
  const duplicates = result.items.filter((i) => i.status === "duplicate");
  const ready = result.items.filter((i) => i.status === "ready");
  const savedLeagueNames =
    result.savedLeagueNames?.filter(Boolean) ??
    ready
      .map((i) => i.leagueName || i.leagueId)
      .filter((name): name is string => Boolean(name));
  const duplicateLeagueNames =
    result.duplicateLeagueNames?.filter(Boolean) ??
    duplicates
      .map((i) => i.leagueName || i.leagueId)
      .filter((name): name is string => Boolean(name));

  const primary =
    ready[0] ?? duplicates[0] ?? result.items[0];

  if (result.status === "error" && result.items.length === 0 && result.failures.length > 0) {
    return {
      kind: "couldnt_read",
      title: "Couldn't read this",
      detail: result.failures[0]?.reason ?? result.errorMessage,
      createdResultIds: created,
      ingestMessageId: result.ingestMessageId,
    };
  }

  // Any saved results win over needs_review / duplicate noise.
  if (created.length > 0 || result.status === "submitted") {
    const savedLabel =
      savedLeagueNames.length > 0
        ? `Saved to ${joinNames([...new Set(savedLeagueNames)])}`
        : "Submitted";
    const notes: string[] = [savedLabel];
    if (duplicateLeagueNames.length > 0) {
      notes.push(
        `Already submitted in ${joinNames([...new Set(duplicateLeagueNames)])}`,
      );
    }
    if (result.errorMessage && !notes.some((n) => result.errorMessage!.includes(n))) {
      // Keep server summary when it adds parse/failure context.
      const extra = result.errorMessage
        .split(". ")
        .filter(
          (part) =>
            !part.startsWith("Saved to ") &&
            !part.startsWith("Already submitted in "),
        );
      notes.push(...extra);
    }
    return {
      kind: "submitted",
      title: primary?.gameName ?? "Submitted",
      detail: notes.filter(Boolean).join(". "),
      gameName: primary?.gameName,
      rawScore: primary?.parsed.rawScore,
      normalizedScore: primary?.normalizedScore ?? null,
      createdResultIds: created,
      ingestMessageId: result.ingestMessageId,
    };
  }

  if (
    result.alreadySubmitted === true ||
    (duplicates.length > 0 && created.length === 0 && ready.length === 0)
  ) {
    const leagueLabel =
      duplicateLeagueNames.length > 0
        ? joinNames([...new Set(duplicateLeagueNames)])
        : null;
    return {
      kind: "already_submitted",
      title: "Already submitted",
      detail: leagueLabel
        ? `Already submitted in ${leagueLabel}`
        : primary?.error ?? result.errorMessage ?? "This score is already on the board.",
      gameName: primary?.gameName,
      rawScore: primary?.parsed.rawScore,
      normalizedScore: primary?.normalizedScore ?? null,
      createdResultIds: created,
      ingestMessageId: result.ingestMessageId,
    };
  }

  if (result.status === "needs_review") {
    return {
      kind: "needs_review",
      title: "Needs review",
      detail: result.errorMessage ?? "We couldn't auto-submit this share.",
      gameName: primary?.gameName,
      rawScore: primary?.parsed.rawScore,
      normalizedScore: primary?.normalizedScore ?? null,
      createdResultIds: created,
      ingestMessageId: result.ingestMessageId,
    };
  }

  if (result.failures.length > 0 && result.items.length === 0) {
    return {
      kind: "couldnt_read",
      title: "Couldn't read this",
      detail: result.failures[0]?.reason,
      createdResultIds: created,
      ingestMessageId: result.ingestMessageId,
    };
  }

  return {
    kind: "error",
    title: "Something went wrong",
    detail: result.errorMessage ?? "Ingest did not complete.",
    createdResultIds: created,
    ingestMessageId: result.ingestMessageId,
  };
}

/**
 * Extract a personal API token from a paste or deep-link URL.
 * Accepts raw tokens or `dailyleague://connect?token=…` / https profile links with `?token=`.
 */
export function extractTokenFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed) || /^dailyleague:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const fromQuery =
        url.searchParams.get("token") ?? url.searchParams.get("api_token");
      if (fromQuery?.trim()) return fromQuery.trim();
      const hash = url.hash.replace(/^#/, "");
      if (hash.startsWith("token=")) {
        return decodeURIComponent(hash.slice("token=".length)).trim() || null;
      }
    } catch {
      // fall through to raw token
    }
  }

  // Bare token: no whitespace, reasonable length
  if (!/\s/.test(trimmed) && trimmed.length >= 16) {
    return trimmed;
  }

  return null;
}
