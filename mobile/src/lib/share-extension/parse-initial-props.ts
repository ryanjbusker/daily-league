/**
 * Pure helpers for turning expo-share-extension InitialProps into a share payload.
 * Kept free of Expo natives so Vitest can cover Safari / URL / text cases.
 */

export type ShareExtensionInitialProps = {
  files?: string[];
  images?: string[];
  videos?: string[];
  text?: string;
  url?: string;
  preprocessingResults?: unknown;
};

export type ParsedShareExtensionProps = {
  text: string | null;
  url: string | null;
  images: string[];
  /** Host like fermi.gg when we only got a link. */
  urlHost: string | null;
  /** True when there is no score-like text, only a URL (common Safari share). */
  urlOnly: boolean;
  /** True when nothing usable was shared. */
  empty: boolean;
  preprocessingTitle: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function str(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

/**
 * Extract fields from Safari preprocessing JS results.
 * Handles both flat objects and a nested `{ preprocessingResults: {...} }` shape.
 */
export function readPreprocessingResults(raw: unknown): {
  text: string | null;
  url: string | null;
  title: string | null;
  selection: string | null;
} {
  const outer = asRecord(raw);
  if (!outer) {
    return { text: null, url: null, title: null, selection: null };
  }
  const nested = asRecord(outer.preprocessingResults) ?? outer;
  const text =
    str(nested.text) ??
    str(nested.selection) ??
    str(nested.body) ??
    str(nested.content);
  const url = str(nested.url) ?? str(nested.href) ?? str(nested.baseURI);
  const title = str(nested.title);
  const selection = str(nested.selection);
  return { text, url, title, selection };
}

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

/** Loose check: shared text looks like a game result, not just a bare URL. */
export function looksLikeScoreShareText(text: string | null): boolean {
  if (!text) return false;
  if (/^https?:\/\/\S+$/i.test(text.trim())) return false;
  return (
    /\b(Krillion|Noillirk|Fermi|MapTap)\b/i.test(text) ||
    /\d+(?:\.\d+)?\s*×\s*score/i.test(text) ||
    /#\s*\d+/.test(text) ||
    /No\.?\s*\d+/i.test(text)
  );
}

export function parseShareExtensionProps(
  props: ShareExtensionInitialProps | null | undefined,
): ParsedShareExtensionProps {
  const safe = props ?? {};
  const pre = readPreprocessingResults(safe.preprocessingResults);

  const images = (safe.images ?? []).filter(
    (uri): uri is string => typeof uri === "string" && uri.length > 0,
  );

  const url =
    str(safe.url) ??
    pre.url ??
    (str(safe.text) && /^https?:\/\//i.test(safe.text!.trim())
      ? str(safe.text)
      : null);

  const textCandidates = [str(safe.text), pre.text, pre.selection].filter(
    Boolean,
  ) as string[];

  let text: string | null = null;
  for (const candidate of textCandidates) {
    if (!url || candidate !== url) {
      text = candidate;
      break;
    }
  }
  // If the only text is the URL itself, treat as URL-only.
  if (text && url && text.trim() === url.trim()) {
    text = null;
  }

  const urlHost = hostOf(url);
  const hasScoreText = looksLikeScoreShareText(text);
  const empty = !text && !url && images.length === 0;
  const urlOnly = !hasScoreText && images.length === 0 && Boolean(url);

  return {
    text,
    url,
    images,
    urlHost,
    urlOnly,
    empty,
    preprocessingTitle: pre.title,
  };
}

export function urlOnlyHelpMessage(parsed: ParsedShareExtensionProps): string {
  const host = parsed.urlHost ?? "this site";
  if (host.includes("fermi")) {
    return (
      "Safari shared the Fermi page link, not your score text. " +
      "On the result screen, use Share / Copy for the text that includes " +
      "“Fermi · No. … × score”, then choose Daily League."
    );
  }
  return (
    `Only a link to ${host} was shared — no score text. ` +
    "Share or copy the game’s result text (not just the page URL), then try again."
  );
}
