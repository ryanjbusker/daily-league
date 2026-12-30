(() => {
  if (window.__dailyLeagueClipboardHooked) return;
  window.__dailyLeagueClipboardHooked = true;

  const post = (text) => {
    if (!text || typeof text !== "string") return;
    window.postMessage(
      { source: "daily-league-extension", type: "SHARE_COPIED", text },
      "*",
    );
  };

  const originalWriteText = navigator.clipboard?.writeText?.bind(
    navigator.clipboard,
  );
  if (originalWriteText) {
    navigator.clipboard.writeText = async (text) => {
      post(String(text ?? ""));
      return originalWriteText(text);
    };
  }

  document.addEventListener(
    "copy",
    () => {
      try {
        const selection = window.getSelection()?.toString();
        if (selection && selection.trim()) post(selection);
      } catch {
        /* ignore */
      }
    },
    true,
  );
})();
