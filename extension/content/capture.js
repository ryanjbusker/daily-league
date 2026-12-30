(() => {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("content/inject.js");
  script.async = false;
  (document.documentElement || document.head).appendChild(script);
  script.remove();

  let lastText = "";
  let lastAt = 0;

  function showToast(payload) {
    const existing = document.getElementById("daily-league-toast");
    if (existing) existing.remove();

    const root = document.createElement("div");
    root.id = "daily-league-toast";
    root.style.cssText = [
      "position:fixed",
      "z-index:2147483647",
      "right:16px",
      "bottom:16px",
      "max-width:320px",
      "font:14px/1.4 system-ui,sans-serif",
      "background:#111",
      "color:#f5f5f5",
      "border-radius:12px",
      "padding:12px 14px",
      "box-shadow:0 8px 28px rgba(0,0,0,.35)",
    ].join(";");

    const title = document.createElement("div");
    title.style.fontWeight = "600";
    title.textContent = "Daily League";
    root.appendChild(title);

    const body = document.createElement("div");
    body.style.marginTop = "4px";
    body.textContent = payload.message || "";
    root.appendChild(body);

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;margin-top:10px;flex-wrap:wrap";

    if (payload.kind === "preview" && payload.onSubmit) {
      const submit = document.createElement("button");
      submit.textContent = "Submit";
      submit.style.cssText =
        "border:0;border-radius:8px;padding:6px 10px;background:#3b82f6;color:#fff;cursor:pointer";
      submit.onclick = () => payload.onSubmit();
      actions.appendChild(submit);
    }

    if (payload.kind === "submitted" && payload.onUndo) {
      const undo = document.createElement("button");
      undo.textContent = "Undo";
      undo.style.cssText =
        "border:0;border-radius:8px;padding:6px 10px;background:#374151;color:#fff;cursor:pointer";
      undo.onclick = () => payload.onUndo();
      actions.appendChild(undo);
    }

    const dismiss = document.createElement("button");
    dismiss.textContent = "Dismiss";
    dismiss.style.cssText =
      "border:0;border-radius:8px;padding:6px 10px;background:transparent;color:#d1d5db;cursor:pointer";
    dismiss.onclick = () => root.remove();
    actions.appendChild(dismiss);

    root.appendChild(actions);
    document.documentElement.appendChild(root);
    setTimeout(() => {
      if (root.isConnected && payload.kind !== "preview") root.remove();
    }, 12000);
  }

  async function handleShareText(text) {
    const trimmed = String(text || "").trim();
    if (!trimmed) return;
    if (trimmed === lastText && Date.now() - lastAt < 1500) return;
    lastText = trimmed;
    lastAt = Date.now();

    chrome.runtime.sendMessage(
      { type: "CAPTURE_SHARE", text: trimmed, pageUrl: location.href },
      (response) => {
        if (chrome.runtime.lastError) {
          showToast({
            kind: "error",
            message: chrome.runtime.lastError.message || "Extension error",
          });
          return;
        }
        if (!response) return;
        if (response.error) {
          showToast({ kind: "error", message: response.error });
          return;
        }
        showToast({
          kind: response.kind,
          message: response.message,
          onSubmit: response.needsConfirm
            ? () => {
                chrome.runtime.sendMessage(
                  {
                    type: "CONFIRM_SHARE",
                    text: trimmed,
                    pageUrl: location.href,
                  },
                  (confirmed) => {
                    showToast({
                      kind: confirmed?.kind || "error",
                      message: confirmed?.message || confirmed?.error || "Done",
                      onUndo:
                        confirmed?.kind === "submitted" && confirmed.resultIds?.[0]
                          ? () =>
                              chrome.runtime.sendMessage({
                                type: "UNDO",
                                resultId: confirmed.resultIds[0],
                              })
                          : undefined,
                    });
                  },
                );
              }
            : undefined,
          onUndo:
            response.kind === "submitted" && response.resultIds?.[0]
              ? () => {
                  chrome.runtime.sendMessage(
                    { type: "UNDO", resultId: response.resultIds[0] },
                    (undone) => {
                      showToast({
                        kind: undone?.ok ? "undone" : "error",
                        message: undone?.ok
                          ? "Submission undone"
                          : undone?.error || "Undo failed",
                      });
                    },
                  );
                }
              : undefined,
        });
      },
    );
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "daily-league-extension") return;
    if (data.type === "SHARE_COPIED" && data.text) {
      handleShareText(data.text);
    }
  });
})();
