"use client";

import { useState, useTransition } from "react";
import {
  createApiTokenAction,
  revokeApiTokenAction,
} from "@/app/actions";
import { ExtensionAutoLink } from "@/components/extension-auto-link";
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
  autoLink = false,
}: {
  tokens: TokenListItem[];
  extensionIdHint?: string | null;
  downloadHref: string;
  /** When true (connect page opened from the extension), auto-link on load. */
  autoLink?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [freshToken, setFreshToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const active = tokens.filter((token) => !token.revokedAt);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Optional — only needed if you capture scores in desktop Chrome. Sign in
        on this site with Google, then Connect from the extension popup (no
        copy/paste).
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

      {autoLink && extensionIdHint ? (
        <ExtensionAutoLink extensionId={extensionIdHint} />
      ) : null}

      <div className="rounded-xl border border-border/70">
        <button
          type="button"
          className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium"
          onClick={() => setAdvancedOpen((open) => !open)}
        >
          Advanced: manual token
          <span className="text-muted-foreground">
            {advancedOpen ? "Hide" : "Show"}
          </span>
        </button>
        {advancedOpen ? (
          <div className="flex flex-col gap-3 border-t border-border/70 p-3">
            <p className="text-xs text-muted-foreground">
              Prefer Sign in with Google + Connect from the extension. Manual
              tokens remain for debugging; existing tokens keep working.
            </p>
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
              <input type="hidden" name="scopes" value="ingest,read" />
              <Button type="submit" disabled={pending} variant="outline">
                {pending ? "Creating…" : "Create token"}
              </Button>
            </form>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            {freshToken ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <p className="font-medium">
                  Copy this token now — it won’t be shown again.
                </p>
                <code className="mt-2 block break-all font-mono text-xs">
                  {freshToken}
                </code>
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
                        const runtime = (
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
                        if (!runtime) {
                          setError(
                            "Open this page from Chrome with the extension installed.",
                          );
                          return;
                        }
                        runtime.sendMessage(
                          extensionIdHint,
                          { type: "DAILY_LEAGUE_SET_TOKEN", token: freshToken },
                          () => {
                            if (runtime.lastError) {
                              setError(
                                runtime.lastError.message ??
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
        ) : null}
      </div>
    </div>
  );
}
