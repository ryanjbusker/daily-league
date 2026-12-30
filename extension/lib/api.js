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

/** Pure helper for unit tests: decide toast copy from an ingest response. */
export function summarizeIngestResponse(data) {
  if (!data) return { kind: "error", message: "No response" };
  if (data.alreadySubmitted) {
    return { kind: "duplicate", message: "Already submitted" };
  }
  const item = (data.items || []).find((row) => row.status === "ready") ||
    (data.items || [])[0];
  if (!item) {
    return {
      kind: "needs_review",
      message: data.errorMessage || "Could not parse share text",
    };
  }
  const normalized =
    item.normalizedScore == null
      ? ""
      : Number(item.normalizedScore).toFixed(2);
  return {
    kind: data.createdResultIds?.length ? "submitted" : "preview",
    gameName: item.gameName,
    rawScore: item.parsed?.rawScore,
    normalizedScore: normalized,
    resultIds: data.createdResultIds || [],
    message: `${item.gameName}: raw ${item.parsed?.rawScore}${
      normalized ? ` → ${normalized}` : ""
    }`,
  };
}
