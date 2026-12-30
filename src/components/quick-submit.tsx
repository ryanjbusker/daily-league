"use client";

import { useState, useTransition } from "react";
import {
  confirmQuickSubmitAction,
  previewQuickSubmitAction,
} from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { IngestParsedItem } from "@/lib/ingest/types";

export function QuickSubmit({
  leagueId,
  visionEnabled,
}: {
  leagueId: string;
  visionEnabled: boolean;
}) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IngestParsedItem[]>([]);
  const [failures, setFailures] = useState<Array<{ sourceText: string; reason: string }>>(
    [],
  );
  const [ingestMessageId, setIngestMessageId] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm">
        <span className="font-medium">Paste share text</span>
        <textarea
          className="min-h-40 w-full rounded-xl border border-input bg-background px-3 py-3 text-base leading-relaxed sm:text-sm"
          placeholder={"Krillion #146 🦐 375 …\n\nwww.maptap.gg June 18\n…\nFinal score: 828"}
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
                  const result = await previewQuickSubmitAction({
                    leagueId,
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
            Uses the configured vision provider to read share text from the image.
          </span>
        </label>
      ) : (
        <p className="text-xs text-muted-foreground">
          Screenshot upload is off until a vision provider is configured
          (`INGEST_VISION_PROVIDER` + API key). See docs/CHANNELS.md.
        </p>
      )}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {doneMessage ? <p className="text-sm text-foreground">{doneMessage}</p> : null}

      {items.length > 0 || failures.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 p-3">
          <h3 className="text-sm font-medium">Preview</h3>
          {items.map((item, index) => (
            <div
              key={`${item.gameId}-${index}`}
              className="grid gap-1 border-b border-border/50 pb-2 text-sm last:border-0"
            >
              <p className="font-medium">
                {item.gameName}{" "}
                <span className="font-mono text-muted-foreground">
                  {item.parsed.gameDate}
                </span>
              </p>
              <p className="tabular-nums text-muted-foreground">
                Raw {item.parsed.rawScore}
                {item.normalizedScore !== null
                  ? ` → ${item.normalizedScore.toFixed(2)}`
                  : ""}
                {item.status !== "ready" ? ` · ${item.status}` : ""}
              </p>
              {item.error ? (
                <p className="text-xs text-destructive">{item.error}</p>
              ) : null}
            </div>
          ))}
          {failures.map((failure, index) => (
            <p key={index} className="text-xs text-amber-700 dark:text-amber-300">
              Needs review: {failure.reason}
            </p>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={pending || !text.trim()}
          onClick={() => {
            startTransition(async () => {
              setError(null);
              setDoneMessage(null);
              const result = await previewQuickSubmitAction({
                leagueId,
                text,
              });
              if (result.error) {
                setError(result.error);
                return;
              }
              setItems(result.items ?? []);
              setFailures(result.failures ?? []);
              setIngestMessageId(result.ingestMessageId ?? null);
            });
          }}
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
              const result = await confirmQuickSubmitAction({
                leagueId,
                ingestMessageId,
                text,
              });
              if (result.error) {
                setError(result.error);
                return;
              }
              setItems(result.items ?? []);
              setFailures(result.failures ?? []);
              setDoneMessage(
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
