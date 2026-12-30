import { getSettings } from "../lib/api.js";

const statusEl = document.getElementById("status");
const tokenEl = document.getElementById("token");
const apiBaseEl = document.getElementById("apiBase");
const autoSubmitEl = document.getElementById("autoSubmit");
const todayEl = document.getElementById("today");
const advancedEl = document.getElementById("advanced");

async function refresh() {
  const settings = await getSettings();
  apiBaseEl.value = settings.apiBase;
  tokenEl.value = settings.token || "";
  autoSubmitEl.checked = settings.autoSubmit;

  if (!settings.token) {
    statusEl.textContent = "Not connected — tap Connect with Google";
    todayEl.innerHTML = "";
    return;
  }

  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (response) => {
    if (chrome.runtime.lastError || !response?.connected) {
      statusEl.textContent =
        response?.error || chrome.runtime.lastError?.message || "Token rejected";
      todayEl.innerHTML = "";
      return;
    }
    const league = (response.leagues || []).find(
      (row) => row.id === response.leagueId,
    );
    statusEl.textContent = league
      ? `Connected · ${league.name}`
      : "Connected";
    todayEl.innerHTML = "";
    for (const row of response.submissions || []) {
      const li = document.createElement("li");
      li.textContent = `${row.gameName}: ${row.rawScore} → ${Number(
        row.normalizedScore,
      ).toFixed(2)}`;
      todayEl.appendChild(li);
    }
    if (!response.submissions?.length) {
      const li = document.createElement("li");
      li.textContent = "No submissions yet today";
      todayEl.appendChild(li);
    }
  });
}

document.getElementById("save").addEventListener("click", () => {
  chrome.runtime.sendMessage(
    {
      type: "SET_SETTINGS",
      token: tokenEl.value.trim(),
      apiBase: apiBaseEl.value.trim(),
      autoSubmit: autoSubmitEl.checked,
    },
    () => {
      advancedEl.open = false;
      refresh();
    },
  );
});

autoSubmitEl.addEventListener("change", () => {
  chrome.runtime.sendMessage(
    { type: "SET_SETTINGS", autoSubmit: autoSubmitEl.checked },
    () => undefined,
  );
});

document.getElementById("clear").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "CLEAR_TOKEN" }, () => refresh());
});

document.getElementById("connect").addEventListener("click", async () => {
  const settings = await getSettings();
  const url = `${settings.apiBase}/extension/connect?ext=${encodeURIComponent(
    chrome.runtime.id,
  )}`;
  chrome.tabs.create({ url });
});

refresh();
