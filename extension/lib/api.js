const DEFAULT_BASE = "https://daily-league.onrender.com";

export async function getSettings() {
  const stored = await chrome.storage.local.get([
    "token",
    "apiBase",
    "leagueId",
    "autoSubmit",
  ]);
  return {
    token: stored.token ?? null,
    apiBase: (stored.apiBase || DEFAULT_BASE).replace(/\/$/, ""),
    leagueId: stored.leagueId ?? null,
    autoSubmit: stored.autoSubmit !== false,
  };
}

export async function setToken(token) {
  await chrome.storage.local.set({ token: String(token || "").trim() });
}

export async function clearToken() {
  await chrome.storage.local.remove(["token"]);
}

async function request(path, { method = "GET", body } = {}) {
  const { token, apiBase } = await getSettings();
  if (!token) {
    const error = new Error("Not connected — open the popup and paste a token");
    error.code = "NO_TOKEN";
    throw error;
  }
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `HTTP ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export function submitShare(text, options = {}) {
  return request("/api/ingest/extension", {
    method: "POST",
    body: {
      text,
      leagueId: options.leagueId ?? undefined,
      autoSubmit: options.autoSubmit !== false,
      previewOnly: options.autoSubmit === false,
      externalId: options.externalId,
      channel: "extension",
    },
  });
}

export function undoResult(resultId) {
  return request("/api/ingest/extension/undo", {
    method: "POST",
    body: { resultId },
  });
}

export function fetchGames() {
  return request("/api/extension/games");
}

export function fetchStatus(leagueId) {
  const query = leagueId ? `?leagueId=${encodeURIComponent(leagueId)}` : "";
  return request(`/api/extension/status${query}`);
}

function joinNames(names) {
  const list = [...new Set((names || []).filter(Boolean))];
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")}, and ${list[list.length - 1]}`;
}

/** Pure helper for unit tests: decide toast copy from an ingest response. */
export function summarizeIngestResponse(data) {
  if (!data) return { kind: "error", message: "No response" };
  const created = data.createdResultIds || [];
  const savedLeagues = data.savedLeagueNames || [];
  const duplicateLeagues = data.duplicateLeagueNames || [];

  if (data.alreadySubmitted && created.length === 0) {
    const leagueLabel = joinNames(duplicateLeagues);
    return {
      kind: "duplicate",
      message: leagueLabel
        ? `Already submitted in ${leagueLabel}`
        : data.errorMessage || "Already submitted",
    };
  }

  const item = (data.items || []).find((row) => row.status === "ready") ||
    (data.items || [])[0];
  if (!item && created.length === 0) {
    return {
      kind: "needs_review",
      message: data.errorMessage || "Could not parse share text",
    };
  }
  const normalized =
    item?.normalizedScore == null
      ? ""
      : Number(item.normalizedScore).toFixed(2);
  const gameBit = item
    ? `${item.gameName}: raw ${item.parsed?.rawScore}${
        normalized ? ` → ${normalized}` : ""
      }`
    : "Submitted";
  const leagueBit =
    created.length > 0 && savedLeagues.length > 0
      ? ` · Saved to ${joinNames(savedLeagues)}`
      : "";
  const dupBit =
    duplicateLeagues.length > 0
      ? ` · Already submitted in ${joinNames(duplicateLeagues)}`
      : "";
  return {
    kind: created.length ? "submitted" : "preview",
    gameName: item?.gameName,
    rawScore: item?.parsed?.rawScore,
    normalizedScore: normalized,
    resultIds: created,
    message: `${gameBit}${leagueBit}${dupBit}`,
  };
}
