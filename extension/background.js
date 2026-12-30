import {
  clearToken,
  fetchGames,
  fetchStatus,
  getSettings,
  setToken,
  submitShare,
  summarizeIngestResponse,
  undoResult,
} from "./lib/api.js";

const DYNAMIC_SCRIPT_ID = "daily-league-dynamic-games";

async function refreshDynamicContentScripts() {
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts();
    if (existing.some((script) => script.id === DYNAMIC_SCRIPT_ID)) {
      await chrome.scripting.unregisterContentScripts({
        ids: [DYNAMIC_SCRIPT_ID],
      });
    }
    const { token } = await getSettings();
    if (!token) return;
    const { games } = await fetchGames();
    const catalog = new Set([
      "https://krillion.io/*",
      "https://noillirk.com/*",
      "https://*.noillirk.com/*",
      "https://playdaily.org/noillirk*",
      "https://fermi.gg/*",
      "https://maptap.gg/*",
      "https://www.maptap.gg/*",
    ]);
    const patterns = (games || [])
      .flatMap((game) => game.patterns || [])
      .filter((pattern) => pattern && !catalog.has(pattern));
    if (patterns.length === 0) return;

    await chrome.scripting.registerContentScripts([
      {
        id: DYNAMIC_SCRIPT_ID,
        js: ["content/capture.js"],
        matches: patterns,
        runAt: "document_start",
        persistAcrossSessions: true,
      },
    ]);
  } catch (error) {
    console.warn("Daily League: dynamic content scripts", error);
  }
}

async function handleCapture(text, { forceSubmit = false } = {}) {
  const settings = await getSettings();
  if (!settings.token) {
    return { error: "Not connected — open the popup and paste a token" };
  }
  const autoSubmit = forceSubmit || settings.autoSubmit;
  try {
    const data = await submitShare(text, {
      leagueId: settings.leagueId,
      autoSubmit,
    });
    const summary = summarizeIngestResponse(data);
    return {
      ...summary,
      needsConfirm: !autoSubmit && summary.kind === "preview",
      raw: data,
    };
  } catch (error) {
    return { error: error.message || "Submit failed" };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message?.type === "CAPTURE_SHARE") {
      sendResponse(await handleCapture(message.text));
      return;
    }
    if (message?.type === "CONFIRM_SHARE") {
      sendResponse(await handleCapture(message.text, { forceSubmit: true }));
      return;
    }
    if (message?.type === "UNDO") {
      try {
        await undoResult(message.resultId);
        sendResponse({ ok: true });
      } catch (error) {
        sendResponse({ ok: false, error: error.message });
      }
      return;
    }
    if (message?.type === "GET_STATUS") {
      try {
        const settings = await getSettings();
        if (!settings.token) {
          sendResponse({ connected: false });
          return;
        }
        const status = await fetchStatus(settings.leagueId);
        sendResponse({ ...status, autoSubmit: settings.autoSubmit });
      } catch (error) {
        sendResponse({ connected: false, error: error.message });
      }
      return;
    }
    if (message?.type === "SET_SETTINGS") {
      const patch = {};
      if ("token" in message) patch.token = message.token;
      if ("apiBase" in message) patch.apiBase = message.apiBase;
      if ("leagueId" in message) patch.leagueId = message.leagueId;
      if ("autoSubmit" in message) patch.autoSubmit = message.autoSubmit;
      await chrome.storage.local.set(patch);
      if (message.token) await refreshDynamicContentScripts();
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === "CLEAR_TOKEN") {
      await clearToken();
      sendResponse({ ok: true });
      return;
    }
    sendResponse({ error: "Unknown message" });
  })();
  return true;
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message?.type === "DAILY_LEAGUE_SET_TOKEN" && message.token) {
      await setToken(message.token);
      await refreshDynamicContentScripts();
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === "DAILY_LEAGUE_PING") {
      sendResponse({ ok: true, extensionId: chrome.runtime.id });
      return;
    }
    sendResponse({ error: "Unknown external message" });
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  refreshDynamicContentScripts();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.token || changes.apiBase)) {
    refreshDynamicContentScripts();
  }
});
