"use client";

import { useEffect, useState, useTransition } from "react";
import {
  confirmQuickSubmitAction,
  previewQuickSubmitAction,
} from "@/app/actions";
import {
  ChooseLeagues,
  type ChooseLeagueOption,
} from "@/components/choose-leagues";
import { Button } from "@/components/ui/button";
import type { IngestParsedItem } from "@/lib/ingest/types";

export function QuickSubmit({
  leagueId,
  leagues,
  visionEnabled,
  initialText = "",
  autoConfirm = false,
}: {
  leagueId: string;
  leagues: ChooseLeagueOption[];
  visionEnabled: boolean;
  initialText?: string;
  autoConfirm?: boolean;
}) {
  const [text, setText] = useState(initialText);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IngestParsedItem[]>([]);
  const [failures, setFailures] = useState<
    Array<{ sourceText: string; reason: string }>
  >([]);
  const [ingestMessageId, setIngestMessageId] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [selectedLeagueIds, setSelectedLeagueIds] = useState<string[]>(() =>
    leagues.map((league) => league.id),
  );

  function leagueIdsForSubmit(): string[] | null {
    if (leagues.length <= 1) return null;
    if (
      selectedLeagueIds.length === 0 ||
      selectedLeagueIds.length === leagues.length
    ) {
      return selectedLeagueIds.length === 0 ? [] : null;
    }
    return selectedLeagueIds;
  }

  function runPreview(nextText: string, thenConfirm = false) {
    startTransition(async () => {
      setError(null);
      setDoneMessage(null);
      const chosen = leagueIdsForSubmit();
      if (Array.isArray(chosen) && chosen.length === 0) {
        setError("Select at least one league");
        return;
      }
      const result = await previewQuickSubmitAction({
        leagueId,
        leagueIds: chosen,
        text: nextText,
      });
      if (result.error && !(result.items && result.items.length > 0)) {
        setError(result.error);
        return;
      }
      setItems(result.items ?? []);
      setFailures(result.failures ?? []);
      setIngestMessageId(result.ingestMessageId ?? null);
      if (
        thenConfirm &&
        result.ingestMessageId &&
        (result.items ?? []).some((item) => item.status === "ready")
      ) {
        const confirmed = await confirmQuickSubmitAction({
          leagueId,
          leagueIds: chosen,
          ingestMessageId: result.ingestMessageId,
          text: nextText,
        });
        if (confirmed.error && !(confirmed.createdCount ?? 0)) {
          setError(confirmed.error);
          return;
        }
        setItems(confirmed.items ?? []);
        setFailures(confirmed.failures ?? []);
        setDoneMessage(
          confirmed.summary ||
            `Submitted ${confirmed.createdCount ?? 0} score${
              (confirmed.createdCount ?? 0) === 1 ? "" : "s"
            }.`,
        );
        setText("");
        setIngestMessageId(null);
      }
    });
  }

  useEffect(() => {
    if (!initialText.trim()) return;
    runPreview(initialText, autoConfirm);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount with share-target payload
  }, []);

  useEffect(() => {
    async function peekClipboard() {
      if (!navigator.clipboard?.readText) return;
      if (document.visibilityState !== "visible") return;
      try {
        const clip = (await navigator.clipboard.readText()).trim();
        if (!clip) return;
        if (
          !/\b(Krillion|Noillirk|Fermi|maptap\.gg)\b/i.test(clip) &&
          clip.length < 12
        ) {
          return;
        }
        if (clip === text.trim()) return;
        setClipboardHint(clip);
      } catch {
        /* permission denied — Paste button still works after user gesture */
      }
    }
    void peekClipboard();
    window.addEventListener("focus", peekClipboard);
    document.addEventListener("visibilitychange", peekClipboard);
    return () => {
      window.removeEventListener("focus", peekClipboard);
      document.removeEventListener("visibilitychange", peekClipboard);
    };
  }, [text]);

  return (
    <div className="flex flex-col gap-4">
      <ChooseLeagues
        leagues={leagues}
        selectedIds={selectedLeagueIds}
        onChange={setSelectedLeagueIds}
        idPrefix="quick-league"
      />

      {clipboardHint ? (
        <div className="rounded-xl border border-border/80 bg-muted/40 p-3 text-sm">
          <p className="font-medium">Clipboard looks like a share</p>
          <p className="mt-1 line-clamp-3 font-mono text-xs text-muted-foreground">
            {clipboardHint}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setText(clipboardHint);
                setClipboardHint(null);
                runPreview(clipboardHint);
              }}
            >
              Preview from clipboard
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setClipboardHint(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <label className="flex flex-col gap-2 text-sm">
        <span className="font-medium">Paste share text</span>
        <textarea
          className="min-h-40 w-full rounded-xl border border-input bg-background px-3 py-3 text-base leading-relaxed sm:text-sm"
          placeholder={
            "Krillion #146 🦐 375 …\n\nwww.maptap.gg June 18\n…\nFinal score: 828"
          }
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setDoneMessage(null);
          }}
        />
      </label>

      {visionEnabled ? (
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-medium">Or add a screenshot</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="text-sm"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                const dataUrl = String(reader.result ?? "");
                startTransition(async () => {
                  setError(null);
                  const chosen = leagueIdsForSubmit();
                  if (Array.isArray(chosen) && chosen.length === 0) {
                    setError("Select at least one league");
                    return;
                  }
                  const result = await previewQuickSubmitAction({
                    leagueId,
                    leagueIds: chosen,
                    text,
                    images: [dataUrl],
                  });
                  if (result.error) {
                    setError(result.error);
                    return;
                  }
                  setItems(result.items ?? []);
                  setFailures(result.failures ?? []);
                  setIngestMessageId(result.ingestMessageId ?? null);
                });
              };
              reader.readAsDataURL(file);
            }}
          />
          <span className="text-xs text-muted-foreground">
            Uses the configured vision provider to read share text from the
            image.
          </span>
        </label>
      ) : (
        <p className="text-xs text-muted-foreground">
          Screenshot upload is off until a vision provider is configured
          (`INGEST_VISION_PROVIDER` + API key). See docs/CHANNELS.md.
        </p>
      )}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {doneMessage ? (
        <p className="text-sm text-foreground">{doneMessage}</p>
      ) : null}

      {items.length > 0 || failures.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 p-3">
          <h3 className="text-sm font-medium">Per-league preview</h3>
          {items.map((item, index) => (
            <div
              key={`${item.leagueId ?? "x"}-${item.gameId}-${index}`}
              className="grid gap-1 border-b border-border/50 pb-2 text-sm last:border-0"
            >
              <p className="font-medium">
                {item.gameName}
                {item.leagueName ? (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {item.leagueName}
                  </span>
                ) : null}{" "}
                <span className="font-mono text-muted-foreground">
                  {item.parsed.gameDate}
                </span>
              </p>
              <p className="tabular-nums text-muted-foreground">
                Raw {item.parsed.rawScore}
                {item.normalizedScore !== null
                  ? ` → ${item.normalizedScore.toFixed(2)}`
                  : ""}
                {item.status !== "ready" ? ` · ${item.status}` : " · ready"}
              </p>
              {item.error ? (
                <p className="text-xs text-destructive">{item.error}</p>
              ) : null}
            </div>
          ))}
          {failures.map((failure, index) => (
            <p
              key={index}
              className="text-xs text-amber-700 dark:text-amber-300"
            >
              {failure.reason}
            </p>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              try {
                const clip = (await navigator.clipboard.readText()).trim();
                if (!clip) {
                  setError("Clipboard is empty");
                  return;
                }
                setText(clip);
                setClipboardHint(null);
                runPreview(clip);
              } catch {
                setError("Clipboard access denied — paste manually instead");
              }
            });
          }}
        >
          Paste from clipboard
        </Button>
        <Button
          type="button"
          disabled={pending || !text.trim()}
          onClick={() => runPreview(text)}
        >
          {pending ? "Parsing…" : "Preview"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={
            pending ||
            !ingestMessageId ||
            !items.some((item) => item.status === "ready")
          }
          onClick={() => {
            if (!ingestMessageId) return;
            startTransition(async () => {
              setError(null);
              const chosen = leagueIdsForSubmit();
              if (Array.isArray(chosen) && chosen.length === 0) {
                setError("Select at least one league");
                return;
              }
              const result = await confirmQuickSubmitAction({
                leagueId,
                leagueIds: chosen,
                ingestMessageId,
                text,
              });
              if (result.error && !(result.createdCount ?? 0)) {
                setError(result.error);
                return;
              }
              setItems(result.items ?? []);
              setFailures(result.failures ?? []);
              setDoneMessage(
                result.summary ||
                  `Submitted ${result.createdCount ?? 0} score${
                    (result.createdCount ?? 0) === 1 ? "" : "s"
                  }.`,
              );
              setText("");
              setIngestMessageId(null);
            });
          }}
        >
          Confirm all
        </Button>
      </div>
    </div>
  );
}
