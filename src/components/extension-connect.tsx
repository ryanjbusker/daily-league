"use client";

import { useState, useTransition } from "react";
import {
  createApiTokenAction,
  revokeApiTokenAction,
} from "@/app/actions";
import { Button } from "@/components/ui/button";

export type TokenListItem = {
  id: string;
  name: string;
  tokenPrefix: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
};

export function ExtensionConnect({
  tokens,
  extensionIdHint,
  downloadHref,
}: {
  tokens: TokenListItem[];
  extensionIdHint?: string | null;
  downloadHref: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [freshToken, setFreshToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const active = tokens.filter((token) => !token.revokedAt);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Install the Chrome extension, then create a personal token (shown once)
        or use <span className="font-medium">Connect Chrome extension</span>{" "}
        on the connect page. Tokens are hashed at rest and scoped to ingest.
      </p>

      <div className="flex flex-wrap gap-2">
        <a
          href={downloadHref}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-background px-3 text-sm font-medium"
        >
          Download extension (.zip)
        </a>
        <a
          href="/extension/connect"
          className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
        >
          Open connect page
        </a>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          startTransition(async () => {
            setError(null);
            setCopied(false);
            const result = await createApiTokenAction(form);
            if (result.error) {
              setError(result.error);
              return;
            }
            setFreshToken(result.token ?? null);
          });
        }}
      >
        <input
          name="name"
          defaultValue="Chrome extension"
          className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          placeholder="Token name"
        />
        <Button type="submit" disabled={pending} variant="outline">
          {pending ? "Creating…" : "Create token"}
        </Button>
      </form>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {freshToken ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p className="font-medium">Copy this token now — it won’t be shown again.</p>
          <code className="mt-2 block break-all font-mono text-xs">{freshToken}</code>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(freshToken);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy token"}
            </Button>
            {extensionIdHint ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  const chromeRuntime = (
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
                  if (!chromeRuntime) {
                    setError("Open this page from Chrome with the extension installed.");
                    return;
                  }
                  chromeRuntime.sendMessage(
                    extensionIdHint,
                    { type: "DAILY_LEAGUE_SET_TOKEN", token: freshToken },
                    () => {
                      if (chromeRuntime.lastError) {
                        setError(
                          chromeRuntime.lastError.message ??
                            "Could not reach the extension",
                        );
                      }
                    },
                  );
                }}
              >
                Send to extension
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {active.length === 0 ? (
        <p className="text-sm text-muted-foreground">No active tokens.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {active.map((token) => (
            <li
              key={token.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 text-sm"
            >
              <span>
                <span className="font-medium">{token.name}</span>{" "}
                <span className="font-mono text-muted-foreground">
                  {token.tokenPrefix}…
                </span>
                {token.lastUsedAt ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    used {new Date(token.lastUsedAt).toLocaleString()}
                  </span>
                ) : null}
              </span>
              <form action={revokeApiTokenAction}>
                <input type="hidden" name="tokenId" value={token.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Revoke
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
