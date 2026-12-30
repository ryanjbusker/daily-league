"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { mintDeviceTokenAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

function chromeRuntime() {
  return (
    window as unknown as {
      chrome?: {
        runtime?: {
          sendMessage: (
            id: string,
            msg: unknown,
            cb?: (response: unknown) => void,
          ) => void;
          lastError?: { message?: string };
        };
      };
    }
  ).chrome?.runtime;
}

export function ExtensionAutoLink({
  extensionId,
}: {
  extensionId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "linked" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const ran = useRef(false);

  function link() {
    startTransition(async () => {
      setMessage(null);
      const form = new FormData();
      form.set("client", "extension");
      form.set("name", "Chrome extension");
      const result = await mintDeviceTokenAction(form);
      if (result.error || !result.token) {
        setStatus("error");
        setMessage(result.error ?? "Could not create token");
        return;
      }

      const runtime = chromeRuntime();
      if (!runtime) {
        setStatus("error");
        setMessage(
          "Open this page from Chrome with the Daily League extension installed.",
        );
        return;
      }

      await new Promise<void>((resolve) => {
        runtime.sendMessage(
          extensionId,
          { type: "DAILY_LEAGUE_SET_TOKEN", token: result.token },
          () => {
            if (runtime.lastError) {
              setStatus("error");
              setMessage(
                runtime.lastError.message ?? "Could not reach the extension",
              );
            } else {
              setStatus("linked");
              setMessage(
                "Extension connected. You can close this tab and return to the popup.",
              );
            }
            resolve();
          },
        );
      });
    });
  }

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    link();
    // Auto-link once when opened from the extension popup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extensionId]);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
      <p className="text-sm font-medium">
        {status === "linked"
          ? "Connected"
          : pending
            ? "Connecting extension…"
            : "Connect Chrome extension"}
      </p>
      <p className="text-sm text-muted-foreground">
        {message ??
          "You’re signed in. We’ll create a personal token and send it to the extension automatically."}
      </p>
      {status !== "linked" ? (
        <Button
          type="button"
          disabled={pending}
          onClick={() => link()}
          className="self-start"
        >
          {pending ? "Connecting…" : "Connect now"}
        </Button>
      ) : null}
    </div>
  );
}
